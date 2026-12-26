import { Composer, Message } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { useKeyMatch, useMessageText } from "@earendil-works/pi-roam/v1/web";
import { useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { messages } from "../messages.ts";

const CONVERSATIONS = ["conversations"] as const;
export function IdleSend({ session, conversation }: { session: SessionId; conversation: ConversationKey }) {
	const agent = useSessionAgent(session, CONVERSATIONS);
	const run =
		agent.kind === "ready"
			? agent.held.data.conversations.rows.find((row) => row.conversation === conversation)?.run
			: undefined;
	return <IdlePreview idle={run?.kind === "idle"} />;
}

type Draft = { list: Element; words: string; tail: Element | null };

// A visual echo only. Pi owns the submit, the queue, withdrawal and rejected drafts.
export function IdlePreview({ idle }: { idle: boolean }) {
	const mark = useRef<HTMLSpanElement>(null);
	const actions = Composer.useActions();
	const { empty } = Composer.useStatus();
	const send = useKeyMatch({ id: "pi.transcript.send", title: messages.message("sendPictureDraft") });
	const queue = useKeyMatch({ id: "pi.transcript.queue", title: messages.message("queuePictureDraft") });
	const text = useMessageText();
	const label = (key: string) => text({ namespace: "pi.transcript", key, params: [] });
	const candidate = useRef<Draft | undefined>(undefined);
	const [preview, setPreview] = useState<Draft>();
	const capture = useEffectEvent((event: KeyboardEvent | MouseEvent) => {
		candidate.current = undefined;
		if (!idle || preview || event.defaultPrevented || !(event.target instanceof Element)) return;
		if (event instanceof KeyboardEvent) {
			const field = event.target.hasAttribute("data-message")
				? event.target
				: event.target.closest("[data-message]");
			if (!field || field.hasAttribute("data-popup-open") || event.isComposing || !send(event) || queue(event))
				return;
		} else if (!event.target.closest("[data-composer-send]")) return;
		const parts = actions.getValue();
		if (!parts.every((part) => typeof part === "string")) return;
		const words = parts.join("");
		const list = mark.current
			?.closest("[data-attach-drop]")
			?.querySelector("[data-transcript-scroller][data-follows-end] > [data-selectable]");
		if (
			!words.trim() ||
			!list ||
			list.querySelector('[data-row-key^="q:"]:not([data-quangthai-withdrawn]), [data-transcript-handed-row]')
		)
			return;
		candidate.current = { list, words, tail: list.lastElementChild };
	});
	useLayoutEffect(() => {
		const panel = mark.current?.closest<HTMLElement>("[data-composer]");
		if (!panel) return;
		let frame: number | undefined;
		const read = (event: KeyboardEvent | MouseEvent) => {
			capture(event);
			if (frame !== undefined) {
				cancelAnimationFrame(frame);
				frame = undefined;
			}
			if (candidate.current)
				frame = requestAnimationFrame(() => {
					frame = undefined;
					candidate.current = undefined;
				});
		};
		panel.addEventListener("keydown", read, true);
		panel.addEventListener("click", read, true);
		return () => {
			panel.removeEventListener("keydown", read, true);
			panel.removeEventListener("click", read, true);
			if (frame !== undefined) cancelAnimationFrame(frame);
		};
	}, []);
	const steer = label("queuedSteer");
	useLayoutEffect(() => {
		const draft = candidate.current;
		candidate.current = undefined;
		if (
			!empty ||
			!draft ||
			!draft.list.isConnected ||
			mark.current?.closest("[data-composer]")?.querySelector("[data-composer-stop]")
		)
			return;
		const { list, tail, words } = draft;
		let marked: Element | undefined;
		// Remove the echo before the new row can be painted or measured twice.
		const observer = new MutationObserver(() => flushSync(check));
		const timer = window.setTimeout(clear, 1200);
		function clear() {
			observer.disconnect();
			window.clearTimeout(timer);
			marked?.removeAttribute("data-quangthai-idle-send");
			setPreview(undefined);
		}
		function check() {
			const last = list.lastElementChild;
			const row = last?.hasAttribute("data-quangthai-echo") ? last.previousElementSibling : last;
			if (row === tail) return;
			observer.disconnect();
			setPreview(undefined);
			// Only the newly appended, matching, local steer can be the idle send.
			// Leave its real controls and accessible status intact. A slow queue reverts.
			const own = row?.matches('[data-row-key^="q:"]')
				? row.querySelector('[data-transcript-user="own"][data-pending]')
				: null;
			if (
				own &&
				own.querySelector("[data-transcript-note]")?.textContent === steer &&
				own.querySelector(":scope > div:first-child > div:first-child")?.textContent === words
			) {
				marked = own;
				own.setAttribute("data-quangthai-idle-send", "");
			}
		}
		if (list.lastElementChild === tail) {
			setPreview(draft);
			observer.observe(list, { childList: true });
		} else check();
		return clear;
	}, [empty, steer]);
	return (
		<>
			<span hidden ref={mark} />
			{preview
				? createPortal(
						<div data-quangthai-echo="" aria-hidden="true" inert>
							<Message.Root align="end" data-transcript-user="own">
								<Message.Bubble>
									<Message.Text showMoreLabel={label("showMore")} showLessLabel={label("showLess")}>
										{preview.words}
									</Message.Text>
								</Message.Bubble>
							</Message.Root>
						</div>,
						preview.list,
					)
				: null}
		</>
	);
}
