import {
	BACKGROUND_CONTEXT,
	constant,
	contribute,
	defineFacet,
	SessionRequests,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { type ConversationKey, conversationKey, type ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import {
	AgentDoc,
	type AgentState,
	type AssistantMessage,
	admitBySessionAccess,
	type ConversationView,
	defineExtension,
	type EntryId,
	GenerationTask,
	type Harness,
	hook,
	InboxDoc,
	type InboxState,
	LiveDoc,
	type LiveState,
	type RunEndApi,
	recordUsage,
	WorkerRuntime,
} from "@earendil-works/pi-roam/v1/worker";
import { HarnessPlugins, SessionHarness, SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { dialogue, empty, generate, outcome, unavailable } from "./backend/prediction.ts";
import { Turn, Turns, timeoutMs } from "./backend/turns.ts";
import { Predictions } from "./contract.ts";
import { nextPromptPlugin } from "./plugin.ts";

function selected(state: SessionSettings | null | undefined, key: ConversationKey) {
	if (!state?.known || state.ended) return;
	const row = state.conversations.get(key);
	if (row?.archived) return;
	return row?.model ?? (state.main === key ? state.model : undefined);
}

function sameModel(a: ModelChoice | null | undefined, b: ModelChoice) {
	return a?.provider === b.provider && a.model === b.model && a.thinking === b.thinking;
}

type Completed = { api: RunEndApi; first: EntryId; last: EntryId; model: ModelChoice };

function idle(view: ConversationView, answer: number, choice: ModelChoice) {
	const live = view.docs[LiveDoc.definition.kind] as LiveState | undefined;
	const inbox = view.docs[InboxDoc.definition.kind] as InboxState | undefined;
	const agent = view.docs[AgentDoc.definition.kind] as AgentState | undefined;
	return (
		view.entries.at(-1)?.id === answer &&
		!live?.run &&
		!live?.runFailure &&
		!live?.generation &&
		!live?.compactions?.length &&
		!inbox?.items.length &&
		agent?.model?.provider === choice.provider &&
		agent.model.modelId === choice.model
	);
}

// Spend reported by the provider belongs in pi.usage, not the transcript. Like Pi's cache warming,
// a closed session or failed accounting commit does not retry a model request.
function account(harness: Harness, { api }: Completed, response: AssistantMessage) {
	void harness
		.commit(
			(tx) =>
				recordUsage(tx, api.conversationId, "models", `${response.provider}/${response.model}`, response.usage),
			BACKGROUND_CONTEXT,
		)
		.catch(() => {});
}

export default defineFacet((host) => {
	// A worker serves one session. Only onRunEnd can issue a ticket; an RPC cannot reconstruct one from history.
	const turns = new Turns<Completed>();
	const followers = new Map<string, number>();
	const dispatched = new Map<string, { task: number; model: ModelChoice }>();
	contribute(host, nextPromptPlugin.id("observer"), (self) => {
		const settings = self.registry(SessionSettings);
		self.open(
			async () => turns,
			() => turns.clear(),
		);
		self.contribute(HarnessPlugins, [
			defineExtension({
				name: nextPromptPlugin.id("outcomes"),
				hooks: [
					hook(GenerationTask, {
						// A provider adapter may report its own name, not the provider thing id. Verify the
						// generation task's resolved selection, not the final message's provider string.
						beforeRequest(_request, api, context) {
							const key = conversationKey(api.conversationId);
							dispatched.delete(key);
							if (!followers.has(key)) return;
							turns.end(key);
							const model = selected(settings.value, key);
							if (!model) return;
							return api.agent(context).then(
								(agent) => {
									if (
										followers.has(key) &&
										agent.model?.provider === model.provider &&
										agent.model.modelId === model.model
									) {
										dispatched.set(key, { task: api.taskId, model });
									}
									return undefined;
								},
								() => undefined,
							);
						},
						// A new session may send its first request before the composer can hold Predictions.
						// Keep only the resolved selection and task until run end, never the payload or API.
						beforeProviderRequest({ model: resolved }, api) {
							const key = conversationKey(api.conversationId);
							const model = selected(settings.value, key);
							if (model && resolved.provider === model.provider && resolved.id === model.model) {
								dispatched.set(key, { task: api.taskId, model });
							} else {
								dispatched.delete(key);
							}
							return undefined;
						},
						onRunEnd(end, api) {
							const key = conversationKey(api.conversationId);
							const sent = dispatched.get(key);
							dispatched.delete(key);
							if (!followers.has(key)) return;
							const model = selected(settings.value, key);
							const ok =
								sent?.task === end.taskId &&
								sameModel(model, sent.model) &&
								end.kind === "answered" &&
								end.reason === "answer" &&
								!end.cut &&
								end.answer === end.last;
							turns.end(
								key,
								ok && model
									? new Turn(end.answer, {
											api,
											first: end.first,
											last: end.last,
											model,
										})
									: undefined,
							);
						},
					}),
				],
			}),
		]);
	});
	host.serve(
		Predictions,
		({ session, conversation }, _principal, _admitted, self) => {
			const settings = self.registry(SessionSettings);
			const harness = self.registry(SessionHarness);
			const runtime = self.registry(WorkerRuntime);
			// The page only holds Predictions while opted in. No retained outcomes for conversations nobody follows.
			self.open(
				async () => {
					followers.set(conversation, (followers.get(conversation) ?? 0) + 1);
					return null;
				},
				() => {
					const count = (followers.get(conversation) ?? 1) - 1;
					if (count) followers.set(conversation, count);
					else {
						followers.delete(conversation);
						// A remount can still follow the in-flight run, never a completed one.
						turns.end(conversation);
					}
				},
			);
			return {
				watching: () => constant(true),
				predict: async ({ answer }, ctx) => {
					const turn = turns.get(conversation, answer);
					const open = harness.value;
					if (ctx.principal?.kind !== "person" || runtime.value.session !== session) return outcome("denied");
					if (!turn || !open) return outcome("ticket");
					const { api, first, last, model } = turn.value;
					const current = () => {
						return (
							open === harness.value &&
							!open.closing &&
							sameModel(selected(settings.value, conversation), model) &&
							turns.get(conversation, answer) === turn
						);
					};
					if (!current()) return empty;
					const stopped = new AbortController();
					const timeout = AbortSignal.timeout(timeoutMs);
					const deadline = withAbortSignal(AbortSignal.any([stopped.signal, timeout]), ctx);
					try {
						const requests = await ctx.get(SessionRequests, { session });
						const pending = async () =>
							(await requests.page({ closed: false, limit: 1 }, deadline)).rows.length > 0;
						if (await pending()) return outcome("pending");
						const pair = dialogue(
							await api.entry(first, deadline),
							await api.entry(last, deadline),
							ctx.principal.person,
						);
						if (!pair || pair.model !== model.model) return outcome("context");
						const observed = await open.durable.observeConversation(
							api.conversationId,
							{
								advance(call) {
									if (call.kind !== "value" || !idle(call.value, answer, model)) stopped.abort();
								},
								end: () => stopped.abort(),
							},
							deadline,
							{ min: 1, max: 1 },
						);
						try {
							if (!idle(observed.value, answer, model) || !current()) return empty;
							const result = await turn.join(deadline.abortSignal, (signal) =>
								generate(api.models, { ...pair, provider: model.provider }, signal, (response) => {
									if (!open.closing) account(open.durable, turn.value, response);
								}),
							);
							if (result.status === "ready" && (await pending())) return empty;
							if (timeout.aborted) return outcome("timeout");
							return current() && !deadline.abortSignal?.aborted ? result : outcome("cancelled");
						} finally {
							observed.detach();
						}
					} catch {
						// No provider payloads, credentials or transcript excerpts in errors sent to the page or logs.
						if (timeout.aborted) return outcome("timeout");
						return deadline.abortSignal?.aborted ? outcome("cancelled") : unavailable;
					}
				},
			};
		},
		{ admit: admitBySessionAccess(Predictions) },
	);
});
