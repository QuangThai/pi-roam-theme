// The sessions with a request the reader can answer, for the sidebar's group of them (needs-you.tsx), its rows
// (waiting.tsx) and folded projects; and which of them that group draws, so the tree leaves them out.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useSyncExternalStore } from "react";

const NONE: ReadonlySet<string> = new Set();
let waiting = NONE;
const readers = new Set<() => void>();

function subscribe(read: () => void) {
	readers.add(read);
	return () => {
		readers.delete(read);
	};
}

export function setWaiting(sessions: Iterable<SessionId>) {
	const next = new Set<string>(sessions);
	if (next.size === waiting.size && [...next].every((session) => waiting.has(session))) return;
	waiting = next;
	for (const read of readers) read();
}

let listed = NONE;

/** The group draws `session`, until what this returns is called. */
export function list(session: string): () => void {
	setListed([...listed, session]);
	return () => setListed([...listed].filter((one) => one !== session));
}

function setListed(sessions: readonly string[]) {
	listed = new Set(sessions);
	for (const read of readers) read();
}

export const useListed = (): ReadonlySet<string> =>
	useSyncExternalStore(
		subscribe,
		() => listed,
		() => NONE,
	);

export const useWaiting = (): ReadonlySet<string> =>
	useSyncExternalStore(
		subscribe,
		() => waiting,
		() => NONE,
	);
