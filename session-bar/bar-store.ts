// What a session's composer knows, told to its controls in the top bar (session-bar.tsx). It comes and goes as a
// conversation loads; the controls stand from its first moment, so going from session to session moves nothing up there.

import type { SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useSyncExternalStore } from "react";
import type { Lines } from "../conversation/turn-files.ts";

/** A repository as the bar tells it: its branch (`""`: none) and the lines not committed yet. */
export type Repository = { readonly branch: string; readonly lines: Lines };

type Told = {
	/** `null`: the session works in no repository; left out until that is read. */
	readonly repository?: Repository | null | undefined;
};

/** By the area of the session they are of. */
const told = new WeakMap<SessionTabs["area"], Told>();
const listeners = new Set<() => void>();
const NOTHING: Told = {};

/** A fresh VCS read can describe exactly what the cached bar already shows. */
export function sameRepository(a: Told["repository"], b: Told["repository"]): boolean {
	return (
		a === b ||
		(!!a && !!b && a.branch === b.branch && a.lines.added === b.lines.added && a.lines.removed === b.lines.removed)
	);
}

export function tell(area: SessionTabs["area"], news: Told): void {
	if (sameRepository(told.get(area)?.repository, news.repository)) return;
	told.set(area, news);
	for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
};

export const useTold = (area: SessionTabs["area"] | undefined): Told =>
	useSyncExternalStore(subscribe, () => (area === undefined ? NOTHING : (told.get(area) ?? NOTHING)));
