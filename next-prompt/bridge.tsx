import { Composer } from "@earendil-works/elanor-react";
import { AssistantEntry, type SessionId, withAbortSignal } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation, ConversationChoice } from "@earendil-works/pi-roam/v1/sessions";
import {
	type ConversationView,
	type LiveState,
	useAction,
	useHeld,
	useMe,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { usePaneShown } from "@earendil-works/pi-roam/v1/web/layout";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffectEvent, useLayoutEffect, useRef } from "react";
import { type Prediction, Predictions } from "./contract.ts";
import { mount } from "./ghost/index.ts";
import { ghostMessages } from "./ghost/messages.ts";
import { setUnavailable } from "./status.ts";

export default function Bridge(props: ComposerButtonProps) {
	const { session, conversation } = props.where;
	const shown = usePaneShown();
	if (!shown || session === undefined || conversation === undefined) return null;
	return (
		<Connected
			key={JSON.stringify([session, conversation])}
			session={session}
			conversation={conversation}
			button={props}
		/>
	);
}

const NOTHING = [] as const;
const WATCHING = ["watching"] as const;
const CHOICE = ["model", "archived"] as const;

function Connected({
	session,
	conversation,
	button,
}: {
	session: SessionId;
	conversation: ConversationKey;
	button: ComposerButtonProps;
}) {
	const anchor = useRef<HTMLSpanElement>(null);
	const me = useMe();
	const person = me?.kind === "person" ? me.person : undefined;
	const params = { session, conversation };
	const feed = useHeld(AgentConversation, params, NOTHING);
	const reader = feed.kind === "ready" && feed.held.can.send ? feed.held.can.read : undefined;
	const choice = useHeld(ConversationChoice, params, CHOICE);
	const model =
		choice.kind === "ready" && !choice.held.data.archived && choice.held.data.model
			? JSON.stringify(choice.held.data.model)
			: undefined;
	const remote = useHeld(Predictions, params, WATCHING);
	const sender = remote.kind === "ready" && remote.held.data.watching ? remote.held.can.send : undefined;
	const { overlap: watch } = useAction(reader);
	const { overlap: call } = useAction(sender);
	const { empty, disabled, readOnly } = Composer.useStatus();
	const writable = empty && !disabled && !readOnly;
	const { t } = useMessages(ghostMessages);
	const attach = useEffectEvent((mark: HTMLElement, cancel: () => void) =>
		mount(mark, button, cancel, {
			accept: (text) => t("acceptPrompt", text),
			hint: (text) => t("promptHint", text),
		}),
	);

	useLayoutEffect(() => {
		if (!anchor.current || !person || !reader || !sender || !model || !writable) return;
		const life = new AbortController();
		const ghost = attach(anchor.current, () => turns.cancel());
		const turns = followTurns(ghost, async (answer, signal) => {
			const result = await call((ctx) => sender.predict({ answer }, withAbortSignal(signal, ctx)));
			return result.kind === "done" ? result.value : undefined;
		});
		// Same held feed as the transcript. Follow committed revisions without rendering on each token.
		let stop: (() => void) | undefined;
		void watch((ctx) => reader.view.watch(withAbortSignal(life.signal, ctx))).then((result) => {
			if (result.kind !== "done") return;
			const handle = result.value;
			stop = () => void handle.stop();
			if (life.signal.aborted) return stop();
			turns.update(handle.value);
			handle.start(async (change) => {
				if (!life.signal.aborted) turns.update(change.kind === "value" ? change.value : null);
			});
		});
		return () => {
			life.abort();
			stop?.();
			turns.cancel();
			ghost.destroy();
		};
	}, [person, reader, sender, model, writable, watch, call]);
	return <span hidden ref={anchor} />;
}

// A visit must see a busy run, not just its old answer. The worker separately authenticates
// this answer against onRunEnd and owns deduplication across pages and devices.
export function followTurns(
	ghost: Pick<ReturnType<typeof mount>, "eligible" | "clear" | "show">,
	predict: (answer: number, signal: AbortSignal) => Promise<Prediction | undefined>,
) {
	let busy = false;
	let last = 0;
	let current: AbortController | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	function cancel() {
		if (!current) return;
		clearTimeout(timer);
		current.abort();
		current = undefined;
		ghost.clear();
	}
	async function request(answer: number, signal: AbortSignal) {
		if (!ghost.eligible()) return cancel();
		timer = setTimeout(cancel, 15_000);
		let result: Prediction | undefined;
		try {
			result = await predict(answer, signal);
		} catch {
			// A disconnected worker must not leak an RPC exception into the page.
			result = undefined;
		}
		if (signal.aborted) return;
		clearTimeout(timer);
		setUnavailable(!result || result.status === "unavailable");
		if (result?.status !== "ready" || !result.text || !ghost.eligible()) return cancel();
		ghost.show(result.text);
	}
	function update(value: unknown) {
		const view = value as ConversationView | null;
		const live = view?.docs["pi.live"] as LiveState | undefined;
		if (live?.run) {
			busy = true;
			return cancel();
		}
		const completed = busy;
		busy = false;
		const entry = view?.entries.at(-1);
		const queued = view?.docs["pi.inbox"]?.items;
		if (!live || live.runFailure || live.compactions?.length || (Array.isArray(queued) && queued.length) || !entry)
			return cancel();
		if (entry.id === last) return;
		cancel();
		last = entry.id;
		if (!completed || entry.kind !== AssistantEntry.kind) return;
		const message = entry.model?.[0];
		if (
			message?.role !== "assistant" ||
			message.stopReason !== "stop" ||
			message.content.some((part) => part.type === "toolCall") ||
			!message.content.some((part) => part.type === "text" && part.text.trim())
		)
			return;
		current = new AbortController();
		const { signal } = current;
		// Let the native composer replace Stop with Send before testing the field.
		timer = setTimeout(() => void request(entry.id, signal), 100);
	}
	return { cancel, update };
}
