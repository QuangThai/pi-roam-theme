import { Composer, Message } from "@earendil-works/elanor-react";
import { useKeyMatch, useMessageText } from "@earendil-works/pi-roam/v1/web";
import { useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";

// Pi owns submission, uploads and recovery. Bridge only the interval between the
// start composer clearing its draft and Pi mounting the session's handed row.
export function FirstSend() {
	const mark = useRef<HTMLSpanElement>(null);
	const actions = Composer.useActions();
	const { empty } = Composer.useStatus();
	const send = useKeyMatch({ id: "pi.transcript.send", title: messages.message("sendPictureDraft") });
	const queue = useKeyMatch({ id: "pi.transcript.queue", title: messages.message("queuePictureDraft") });
	const matches = useEffectEvent((event: KeyboardEvent) => send(event) || queue(event));
	const candidate = useRef<string | undefined>(undefined);
	const [pending, setPending] = useState<{ head: Element; words: string }>();
	const preview = useRef<HTMLDivElement>(null);
	const text = useMessageText();
	const label = (key: string) => text({ namespace: "pi.transcript", key, params: [] });

	useLayoutEffect(() => {
		const panel = mark.current?.closest<HTMLElement>("[data-composer]");
		if (!panel?.closest("[data-coding-start-composer]")) return;
		let expiry: number | undefined;
		const capture = (event: KeyboardEvent | MouseEvent) => {
			if (event.defaultPrevented || !(event.target instanceof Element)) return;
			if (event instanceof KeyboardEvent) {
				const field = event.target.closest("[data-message]");
				if (!field || field.hasAttribute("data-popup-open") || event.isComposing || !matches(event)) return;
			} else if (!event.target.closest("[data-composer-send]")) return;
			candidate.current = actions
				.getValue()
				.map((part) => (typeof part === "string" ? part : `@${part.label}`))
				.join("");
			// A cancelled submission must not turn a later manual clear into a send.
			if (expiry !== undefined) cancelAnimationFrame(expiry);
			expiry = requestAnimationFrame(() => {
				candidate.current = undefined;
			});
		};
		panel.addEventListener("keydown", capture, true);
		panel.addEventListener("click", capture, true);
		return () => {
			if (expiry !== undefined) cancelAnimationFrame(expiry);
			panel.removeEventListener("keydown", capture, true);
			panel.removeEventListener("click", capture, true);
		};
	}, [actions]);
	useLayoutEffect(() => {
		const words = candidate.current;
		candidate.current = undefined;
		const head = mark.current
			?.closest("[data-coding-start-composer]")
			?.querySelector("[data-coding-start-places]")?.parentElement;
		setPending(empty && words?.trim() && head ? { head, words } : undefined);
	}, [empty]);
	useLayoutEffect(() => {
		const row = preview.current;
		if (!pending || !row) return;
		const start = pending.head.closest("[data-coding-start-composer]");
		if (!start) return;
		const existing = new Set(
			Array.from(document.querySelectorAll("[data-coding-row]"), (item) => item.getAttribute("data-coding-row")),
		);
		// Only bridge an automatic transition. A click, shortcut or Back may instead open another chat.
		let cancelled = false;
		const cancel = () => {
			cancelled = true;
		};
		const events = ["pointerdown", "keydown", "popstate", "click"];
		for (const event of events) window.addEventListener(event, cancel, true);
		return () => {
			for (const event of events) window.removeEventListener(event, cancel, true);
			if (cancelled) return;
			const copy = row.cloneNode(true) as HTMLElement;
			queueMicrotask(() => {
				if (start.isConnected) return;
				const loaders = document.querySelectorAll(
					'[data-coding-session] :is([data-pane="transcript"], [data-coding-strip-body="transcript"]) [data-transcript-loading]',
				);
				const loader = loaders[0];
				const session = loader?.closest("[data-coding-session]")?.getAttribute("data-coding-session");
				if (loaders.length !== 1 || !loader || !session || existing.has(session)) return;
				// Keep the visual copy local to this loading node. Pi removes both in the same
				// commit on success, error or navigation. Never register another message or send.
				copy.inert = true;
				copy.setAttribute("aria-hidden", "true");
				copy.removeAttribute("data-first-send");
				copy.setAttribute("data-quangthai-handoff", "");
				for (const child of copy.querySelectorAll("[id]")) child.removeAttribute("id");
				loader.append(copy);
				window.setTimeout(() => copy.remove(), 1200);
			});
		};
	}, [pending]);
	return (
		<>
			<span hidden ref={mark} />
			{pending
				? createPortal(
						<div ref={preview} data-first-send="" data-transcript-handed-row="">
							<Message.Root
								align="end"
								aria-label={label("you")}
								aria-roledescription={label("messageRole")}
								pending
								data-transcript-user="own"
							>
								<Message.Bubble>
									<Message.Text showMoreLabel={label("showMore")} showLessLabel={label("showLess")}>
										{pending.words}
									</Message.Text>
								</Message.Bubble>
								<Message.Footer aria-live="polite">{label("handedSending")}</Message.Footer>
							</Message.Root>
						</div>,
						pending.head,
					)
				: null}
		</>
	);
}
