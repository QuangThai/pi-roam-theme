// What a session's composer and Share know, told to its controls in the top bar (session-bar.tsx). Both come and go as a
// conversation loads; the controls stand from its first moment, so going from session to session moves nothing up there.

import type { SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useSyncExternalStore } from "react";
import type { Lines } from "../conversation/turn-files.ts";

/** A repository as the bar tells it: its branch (`""`: none) and the lines not committed yet. */
export type Repository = { readonly branch: string; readonly lines: Lines };

type Told = {
	readonly repository?: Repository | undefined;
	/** Whether Share draws itself, so no stand-in for it is needed. */
	readonly share?: boolean;
	/** Where Share is declared, among the bar's other controls: the bar shows them, and Tab walks them, in tree order. */
	readonly sharePlace?: Element | null;
};

/** By the area of the session they are of. */
const told = new WeakMap<SessionTabs["area"], Told>();
const listeners = new Set<() => void>();
const NOTHING: Told = {};

export function tell(area: SessionTabs["area"], news: Told): void {
	told.set(area, { ...told.get(area), ...news });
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

/** Whether the last session shown had Share in the bar: the next one most likely has it too, and the first one. */
export const lastShare = { shown: true };
