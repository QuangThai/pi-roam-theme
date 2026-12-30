import assert from "node:assert/strict";
import { it } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { Composer } from "@earendil-works/elanor-react";
import {
	allow,
	constant,
	BACKGROUND_CONTEXT as context,
	type JsonValue,
	type SessionId,
} from "@earendil-works/pi-roam/v1";
import type { ConversationKey, ModelChoice } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation, ConversationChoice } from "@earendil-works/pi-roam/v1/sessions";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { useRegistry } from "@earendil-works/pi-roam/v1/web";
import { PaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import { PreferenceViews } from "@earendil-works/pi-roam/v1/web/preferences";
import { ComposerParts } from "@earendil-works/pi-roam/v1/web/transcript";
import { waitFor } from "@testing-library/dom";
import { followTurns } from "../bridge.tsx";
import { type Prediction, Predictions } from "../contract.ts";
import { nextPromptPlugin } from "../plugin.ts";
import { Enabled } from "../preference.ts";
import { status } from "../status.ts";
import web from "../web.tsx";

const ready: Prediction = { status: "ready", text: "Show me the results." };
const busy = { docs: { "pi.live": { run: { turns: 0 } } }, entries: [] };
function idle(id: number, live: JsonValue = {}, queued = false, part = "text") {
	return {
		docs: { "pi.live": live, "pi.inbox": { items: queued ? [{ id: 1 }] : [] } },
		entries: [
			{
				id,
				kind: "pi.assistant",
				model: [{ role: "assistant", content: [{ type: part, text: "Done" }], stopReason: "stop" }],
			},
		],
	};
}

it("only starts on a new, successful, final answer with an empty inbox and eligible composer", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const requests: number[] = [];
	const shown: string[] = [];
	let eligible = true;
	const turns = followTurns({ eligible: () => eligible, show: (text) => shown.push(text), clear() {} }, async (id) => {
		requests.push(id);
		return ready;
	});
	turns.update(idle(1));
	for (const end of [
		idle(2, { runFailure: { reason: "aborted" } }),
		idle(3, { runFailure: { reason: "error" } }),
		idle(4, {}, true),
		idle(5, {}, false, "toolCall"),
		idle(6, { compactions: [{}] }),
		null,
	]) {
		turns.update(busy);
		turns.update(end);
		t.mock.timers.tick(500);
	}
	turns.update(busy);
	turns.update(idle(7));
	eligible = false;
	t.mock.timers.tick(500);
	assert.deepEqual(requests, []);
	eligible = true;
	turns.update(idle(7));
	turns.update(busy);
	turns.update(busy);
	turns.update(idle(8));
	turns.update(idle(8));
	t.mock.timers.tick(500);
	await Promise.resolve();
	turns.cancel();
	turns.update(idle(8));
	t.mock.timers.tick(500);
	assert.deepEqual(requests, [8]);
	assert.deepEqual(shown, [ready.text]);
});

it("aborts on timeout, invalidation or a new run; ignores late results and excludes unavailable responses", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const shown: string[] = [];
	const pending = new Map<number, { signal: AbortSignal; resolve(result: Prediction): void }>();
	const turns = followTurns(
		{ eligible: () => true, show: (text) => shown.push(text), clear() {} },
		(id, signal) => new Promise((resolve) => pending.set(id, { signal, resolve })),
	);
	function start(id: number) {
		turns.update(busy);
		turns.update(idle(id));
		t.mock.timers.tick(200);
		return pending.get(id)!;
	}
	const first = start(1);
	t.mock.timers.tick(20_000);
	assert.ok(first.signal.aborted);
	assert.equal(status(), "timeout");
	const second = start(2);
	turns.cancel();
	assert.ok(second.signal.aborted);
	assert.equal(status(), "cancelled");
	const third = start(3);
	const latest = start(4);
	assert.ok(third.signal.aborted);
	latest.resolve({ status: "unavailable", text: "" });
	for (const request of [first, second, third]) request.resolve(ready);
	await Promise.resolve();
	assert.equal(status(), "unavailable");
	assert.deepEqual(shown, []);
	start(5).resolve(ready);
	await Promise.resolve();
	assert.deepEqual(shown, [ready.text]);
	assert.equal(status(), "ready");
	turns.cancel();
});

it("StrictMode: native preference survives remount, model changes clear the ghost, disabling aborts the worker RPC", async (t) => {
	const session = ids.workspace("lesson") as SessionId;
	const conversation = "1" as ConversationKey;
	const feed = standInValue<JsonValue>(idle(1));
	const choice = standInValue({ provider: "mock", model: "one", thinking: "off" } as ModelChoice);
	const requests: number[] = [];
	const absent = () => {
		throw new Error("unexpected call");
	};
	let watching = false;
	let pending: AbortSignal | undefined;
	const slow = Promise.withResolvers<Prediction>();
	const page = await pageStandIns(
		{
			builtIns: ["things", "preferences", "transcript"],
			facets: [{ name: "quangthai.next-prompt", facet: web }],
			serve: [
				{
					serve(host) {
						host.serve(
							ConversationChoice,
							(_params, _principal, _admitted, self) => ({
								model: choice.watch(self),
								name: constant(null),
								archived: constant(false),
							}),
							{ admit: () => constant(allow({})) },
						);
					},
				},
				{
					session,
					serve(host) {
						host.serve(
							AgentConversation,
							(_params, _principal, _admitted, self) => ({
								view: () => {
									watching = true;
									return feed.watch(self);
								},
								returned: () => constant([]),
								entries: absent,
								image: absent,
								submit: absent,
								withdraw: absent,
								take: absent,
								abort: absent,
								compact: absent,
								cancelCompaction: absent,
							}),
							{ admit: () => constant(allow({ granted: ["read", "send"] })) },
						);
						host.serve(
							Predictions,
							() => ({
								watching: () => constant(true),
								predict: async ({ answer }, ctx) => {
									requests.push(answer);
									if (answer === 3) {
										pending = ctx.abortSignal;
										return slow.promise;
									}
									return ready;
								},
							}),
							{ admit: () => constant(allow({ granted: ["send"] })) },
						);
					},
				},
			],
		},
		context,
	);
	t.after(() => {
		slow.resolve(ready);
		return page.close(context);
	});
	function Visit() {
		const Toggle = useRegistry(PreferenceViews)?.find(
			({ preference }) => preference.name === Enabled.name,
		)?.component;
		const part = useRegistry(ComposerParts)?.get(nextPromptPlugin.id("prediction"))?.value;
		if (!Toggle || part?.slot !== "footer") return null;
		const Footer = part.component;
		return (
			<>
				<ul>
					<Toggle label="Suggest next prompt" description="Extra cost" />
				</ul>
				<Composer.Root toText={(parts) => parts.join("")}>
					<Composer.Panel data-composer="">
						<Composer.InputGroup data-composer-field="">
							<Composer.Prompt data-message="" aria-label="Draft" />
							<Footer where={{ session, workspace: session, conversation }} insert={absent} focus={absent} />
						</Composer.InputGroup>
					</Composer.Panel>
				</Composer.Root>
			</>
		);
	}
	page.render(
		<PaneShown value={false}>
			<Visit />
		</PaneShown>,
	);
	const toggle = await page.screen.findByRole("switch");
	assert.equal(toggle.getAttribute("aria-checked"), "false");
	assert.equal(watching, false);
	await page.user.click(toggle);
	await waitFor(() => assert.equal(toggle.getAttribute("aria-checked"), "true"));
	await sleep(100);
	assert.equal(watching, false);
	page.render(<Visit key="reopen" />);
	await waitFor(() => assert.equal(page.screen.getByRole("switch").getAttribute("aria-checked"), "true"));
	const draft = await page.screen.findByLabelText("Draft");
	await waitFor(() => assert.ok(watching));
	await sleep(200);
	assert.deepEqual(requests, []);
	feed.set(busy);
	await sleep(60);
	feed.set(idle(2));
	await page.screen.findByText(ready.text);
	assert.equal(draft.textContent, "");
	assert.deepEqual(requests, [2]);
	assert.equal(status(), "ready");
	await page.screen.findByText(/Last prediction: Ready/);
	choice.set({ ...choice.value, model: "two" as ModelChoice["model"] });
	await waitFor(() => assert.ok(!page.screen.queryByText(ready.text)));
	feed.set(busy);
	await sleep(60);
	feed.set(idle(3));
	await waitFor(() => assert.ok(pending));
	await page.user.click(page.screen.getByRole("switch"));
	await waitFor(() => assert.equal(pending?.aborted, true));
	slow.resolve(ready);
	await sleep(100);
	assert.equal(page.screen.queryByText(ready.text), null);
	assert.deepEqual(
		page.log.calls
			.filter((call) => call.method === "set" && call.params.key === Enabled.name)
			.map((call) => call.args),
		[
			{ version: 1, value: true },
			{ version: 1, value: false },
		],
	);
	page.render(<p>Closed</p>);
	await page.screen.findByText("Closed");
	assert.deepEqual(page.errors, []);
});

it("defer only the first attempt for an inactive chat, expire without spending and discard stale callbacks", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const requests: number[] = [];
	let resume = () => {};
	let blocked = true;
	const turns = followTurns(
		{
			eligible: () => !blocked,
			blocked: () => (blocked ? "pane" : undefined),
			whenActive(next) {
				resume = next;
			},
			clear() {},
			show() {},
		},
		async (id) => {
			requests.push(id);
			return ready;
		},
	);
	const start = (id: number) => {
		turns.update(busy);
		turns.update(idle(id));
		t.mock.timers.tick(120);
		assert.equal(status(), "waitingFocus");
	};
	start(1);
	t.mock.timers.tick(12000);
	assert.equal(status(), "pane");
	resume();
	assert.deepEqual(requests, []);
	start(2);
	const stale = resume;
	start(3);
	blocked = false;
	stale();
	resume();
	await Promise.resolve();
	assert.deepEqual(requests, [3]);
	assert.equal(status(), "ready");
	turns.cancel();
});

it("holds a completed prediction off-DOM until reactivation, never reissues or displays after expiry, edits or a newer turn", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	for (const action of ["resume", "expire", "input", "newTurn", "unmount", "worker", "queue"]) {
		let covered = false,
			requests = 0;
		const shown: string[] = [];
		let resume = () => {},
			cancel = () => {};
		const deferred = Promise.withResolvers<Prediction>();
		const turns = followTurns(
			{
				blocked: () => (covered ? "covered" : undefined),
				eligible: () => !covered,
				whenActive(next, stop) {
					resume = next;
					cancel = stop;
				},
				clear() {},
				show(text) {
					shown.push(text);
				},
			},
			() => {
				requests++;
				return deferred.promise;
			},
		);
		turns.update(busy);
		turns.update(idle(1));
		t.mock.timers.tick(101);
		assert.equal(status(), "generating");
		covered = true;
		deferred.resolve(action === "worker" ? { status: "cancelled", text: "" } : ready);
		await Promise.resolve();
		assert.equal(status(), action === "worker" ? "workerCancelled" : "waitingDisplay");
		assert.deepEqual(shown, []);
		if (action === "expire") {
			t.mock.timers.tick(12001);
			assert.equal(status(), "expired");
		}
		if (action === "input") {
			cancel();
			assert.equal(status(), "editorChanged");
		}
		if (action === "newTurn") {
			turns.update(busy);
			assert.equal(status(), "watching");
		}
		if (action === "queue") {
			turns.update(idle(1, {}, true));
			assert.equal(status(), "turnChanged");
		}
		if (action === "unmount") {
			turns.cancel("detached");
			assert.equal(status(), "detached");
		}
		covered = false;
		resume();
		t.mock.timers.tick(20000);
		assert.equal(requests, 1);
		assert.deepEqual(shown, action === "resume" ? [ready.text] : []);
		turns.cancel();
	}
});

it("only predicts the final text after multiple tool steps; no replay across compact or reconnect", async (t) => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const requests: number[] = [];
	const shown: string[] = [];
	const turns = followTurns({ eligible: () => true, show: (s) => shown.push(s), clear() {} }, async (answer) => {
		requests.push(answer);
		return ready;
	});
	const history = Array.from({ length: 400 }, (_, i) => idle(i + 1).entries[0]);
	for (let id = 401; id <= 408; id++) {
		history.push(idle(id, {}, false, "toolCall").entries[0]);
		turns.update({ ...busy, entries: history });
		t.mock.timers.tick(1500);
	}
	assert.deepEqual(requests, []);
	const answer = idle(409);
	answer.entries.unshift(...history);
	turns.update(answer);
	t.mock.timers.tick(110);
	await Promise.resolve();
	assert.deepEqual(requests, [409]);
	turns.update(idle(409, { compactions: [{}] }));
	turns.update(null);
	turns.update(idle(409));
	t.mock.timers.tick(500);
	assert.deepEqual(requests, [409]);
	turns.update(busy);
	turns.update(idle(411));
	t.mock.timers.tick(110);
	await Promise.resolve();
	assert.deepEqual(requests, [409, 411]);
	assert.deepEqual(shown, [ready.text, ready.text]);
	turns.cancel();
});
