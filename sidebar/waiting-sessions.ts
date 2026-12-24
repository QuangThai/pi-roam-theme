// The sessions with a request the reader can answer, for the sidebar's rows (waiting.tsx) and folded projects.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useSyncExternalStore } from "react";

const NONE: ReadonlySet<string> = new Set();
let waiting = NONE;
const readers = new Set<() => void>();

export function setWaiting(sessions: Iterable<SessionId>) {
	const next = new Set<string>(sessions);
	if (next.size === waiting.size && [...next].every((session) => waiting.has(session))) return;
	waiting = next;
	for (const read of readers) read();
}

export const useWaiting = (): ReadonlySet<string> =>
	useSyncExternalStore(
		(read) => {
			readers.add(read);
			return () => readers.delete(read);
		},
		() => waiting,
		() => NONE,
	);
