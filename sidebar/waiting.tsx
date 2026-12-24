// A session whose agent asked for something the reader can answer says "Needs you" in the sidebar. Pi tells it only by a
// dot on the Inbox. The word goes in the row's own status box, which Pi keeps for its mark; the look is in requests.css.

import { RequestInbox } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { setWaiting, useWaiting } from "./waiting-sessions.ts";

const REVISION = ["revision"] as const;
/** The newest are enough: the Inbox itself counts them all. */
const LIMIT = 100;

export function WaitingSessions() {
	const { t } = useMessages(messages);
	const me = useMe();
	const hold = useHeld(RequestInbox, me?.kind === "person" ? {} : undefined, REVISION);
	const inbox = hold.kind === "ready" ? hold.held.plain : undefined;
	const revision = hold.kind === "ready" ? hold.held.data.revision : undefined;
	const { overlap } = useAction();
	const read = useEffectEvent(async () => {
		if (inbox === undefined) return undefined;
		const reply = await overlap((ctx) => inbox.actionablePage({ limit: LIMIT }, ctx));
		return reply.kind === "done"
			? reply.value.rows.flatMap((row) => (row.available && row.conversation ? [row.conversation.session] : []))
			: undefined;
	});
	// biome-ignore lint/correctness/useExhaustiveDependencies: each revision is a new read.
	useEffect(() => {
		let here = true;
		void read().then((sessions) => {
			if (here && sessions !== undefined) setWaiting(sessions);
		});
		return () => {
			here = false;
		};
	}, [inbox, revision]);
	useEffect(() => () => setWaiting([]), []);
	const sessions = useWaiting();
	const boxes = useStatusBoxes(sessions);
	return boxes.map(({ box, key }) => createPortal(<span data-quangthai-waiting="">{t("needsYou")}</span>, box, key));
}

type Box = { readonly box: Element; readonly key: string };

/** The status boxes of the rows of `sessions` in the sidebar now; a pinned session has two. */
function useStatusBoxes(sessions: ReadonlySet<string>): readonly Box[] {
	const [boxes, setBoxes] = useState<readonly Box[]>([]);
	useEffect(() => {
		const find = () => {
			const found: Box[] = [];
			for (const row of sessions.size === 0 ? [] : document.querySelectorAll("[data-coding-row]")) {
				const session = row.getAttribute("data-coding-row") ?? "";
				const box = sessions.has(session) ? row.parentElement?.querySelector("[data-coding-status]") : undefined;
				if (box) found.push({ box, key: `${session} ${found.length}` });
			}
			setBoxes((shown) =>
				shown.length === found.length && shown.every(({ box }, at) => box === found[at]?.box) ? shown : found,
			);
		};
		find();
		if (sessions.size === 0) return;
		const touches = (nodes: NodeList) =>
			[...nodes].some(
				(node) =>
					node instanceof Element &&
					(node.matches("[data-coding-status]") || node.querySelector("[data-coding-status]") !== null),
			);
		const watch = new MutationObserver((records) => {
			if (records.some(({ addedNodes, removedNodes }) => touches(addedNodes) || touches(removedNodes))) find();
		});
		watch.observe(document.body, { childList: true, subtree: true });
		return () => watch.disconnect();
	}, [sessions]);
	return boxes;
}
