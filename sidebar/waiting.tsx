// A session whose agent asked for something the reader can answer says "Needs you" in the sidebar. Pi tells it only by a
// dot on the Inbox. They are a group of their own (needs-you.tsx), under that word; until that group
// lists one, its row says it itself.
// The word goes in the row's own status box, which Pi keeps for its mark; the look is in requests.css.

import { RequestInbox } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { setWaiting, useListed, useWaiting } from "./waiting-sessions.ts";

const REVISION = ["revision"] as const;
/** The newest are enough: the Inbox itself counts them all. */
const LIMIT = 100;

export function WaitingSessions() {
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
	return <WaitingLabels />;
}

export function WaitingLabels() {
	const { t } = useMessages(messages);
	const sessions = useWaiting();
	const listed = useListed();
	const boxes = useStatusBoxes(sessions);
	return boxes.map(({ box, key, session }) => (
		<WaitingLabel box={box} key={key} listed={listed.has(session)} text={t("needsYou")} />
	));
}

// This label is plain text. A portal installs React's event listeners on every status box,
// even after the session stops waiting. Leave Pi's own children and handlers alone.
function WaitingLabel({ box, listed, text }: { box: Element; listed: boolean; text: string }) {
	const [label] = useState(() => document.createElement("span"));
	useLayoutEffect(() => {
		label.setAttribute("data-quangthai-waiting", "");
		box.append(label);
		return () => label.remove();
	}, [box, label]);
	useLayoutEffect(() => {
		label.toggleAttribute("data-quangthai-listed", listed);
	}, [label, listed]);
	useLayoutEffect(() => {
		label.textContent = text;
	}, [label, text]);
	return null;
}

/** The group's own rows are under the word already. */
const ROWS = "[data-coding-row]:not([data-quangthai-needs-you] *)";

type Box = { readonly box: Element; readonly key: string; readonly session: string };

/** The status boxes of the rows of `sessions` in the sidebar now; a pinned session has two. */
function useStatusBoxes(sessions: ReadonlySet<string>): readonly Box[] {
	const [boxes, setBoxes] = useState<readonly Box[]>([]);
	useEffect(() => {
		const find = () => {
			const found: Box[] = [];
			for (const row of sessions.size === 0 ? [] : document.querySelectorAll(ROWS)) {
				const session = row.getAttribute("data-coding-row") ?? "";
				const box = sessions.has(session) ? row.parentElement?.querySelector("[data-coding-status]") : undefined;
				if (box) found.push({ box, key: `${session} ${found.length}`, session });
			}
			setBoxes((shown) =>
				shown.length === found.length && shown.every(({ box }, at) => box === found[at]?.box) ? shown : found,
			);
		};
		find();
		if (sessions.size === 0) return;
		return watchFor("[data-coding-status]", find);
	}, [sessions]);
	return boxes;
}
