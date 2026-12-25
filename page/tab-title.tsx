// The browser's tab says which session is open and how it goes: Pi leaves "Pi Roam" on all of them, so several look alike
// and one has to be opened to see whether its agent is done. A sign stands first, where a narrow tab still shows it.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useLocate, useNames } from "@earendil-works/pi-roam/v1/web";
import { useConversationLocation, useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useLayoutEffect, useState } from "react";
import { cutName } from "../session-bar/cut-name.ts";
import { useWaiting } from "../sidebar/waiting-sessions.ts";
import { type Going, titleOf } from "./title-words.ts";
import { watchFor } from "./watch.ts";

const SESSION = "[data-coding-session]";
const CONVERSATIONS = ["conversations"] as const;

export function TabTitle() {
	const [session, setSession] = useState<SessionId>();
	useLayoutEffect(() => {
		const find = () => {
			const shown = document.querySelector<HTMLElement>(SESSION)?.dataset.codingSession;
			setSession(shown as SessionId | undefined);
		};
		find();
		// Another session may open in the place of the last, with nothing coming or going.
		const turned = new MutationObserver(find);
		turned.observe(document.body, { attributeFilter: ["data-coding-session"], subtree: true });
		const stop = watchFor(SESSION, find);
		return () => {
			stop();
			turned.disconnect();
		};
	}, []);
	return session === undefined ? null : <SessionTitle key={session} session={session} />;
}

function SessionTitle({ session }: { readonly session: SessionId }) {
	const names = useNames();
	const located = useLocate({ kind: "workspace", workspace: session });
	const row = located.kind === "ready" && located.placement === "workspace" ? located.row : undefined;
	const name = row && cutName(names.place(row.kind, row.name));
	const place = useConversationLocation(session, undefined);
	const main = place.kind === "ready" ? place.key : undefined;
	const agent = useSessionAgent(session, CONVERSATIONS);
	const run =
		agent.kind === "ready"
			? agent.held.data.conversations.rows.find(({ conversation }) => conversation === main)?.run.kind
			: undefined;
	const waiting = useWaiting().has(session);
	const ended = useEndedUnseen(run);
	const going: Going = waiting ? "waiting" : run === "busy" ? "working" : ended;
	useEffect(() => {
		if (name === undefined) return;
		const before = document.title;
		const mine = titleOf(name, going, before);
		document.title = mine;
		return () => {
			if (document.title === mine) document.title = before;
		};
	}, [name, going]);
	return null;
}

/** How a run ended while the page was out of sight, until it is looked at. */
function useEndedUnseen(run: string | undefined): "done" | "failed" | undefined {
	const [ended, setEnded] = useState<"done" | "failed">();
	const [last, setLast] = useState(run);
	if (run !== last) {
		setLast(run);
		const over = last === "busy" && run !== undefined && run !== "busy";
		setEnded(over && document.visibilityState === "hidden" ? (run === "failed" ? "failed" : "done") : undefined);
	}
	useEffect(() => {
		const seen = () => {
			if (document.visibilityState === "visible") setEnded(undefined);
		};
		document.addEventListener("visibilitychange", seen);
		return () => document.removeEventListener("visibilitychange", seen);
	}, []);
	return ended;
}
