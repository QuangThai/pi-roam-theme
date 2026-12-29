import type { Prediction } from "./contract.ts";
import type { ComposerBlock } from "./ghost/index.ts";

// Page-local snapshot only. Never retain output, exceptions or conversation identifiers here.
type Phase =
	| Prediction["status"]
	| "waiting"
	| "watching"
	| "eligible"
	| "generating"
	| ComposerBlock
	| "waitingFocus"
	| "waitingDisplay"
	| "expired"
	| "workerCancelled"
	| "editorChanged"
	| "pageHidden"
	| "detached"
	| "turnChanged"
	| "connection";
let latest: Phase = "waiting";
const listeners = new Set<() => void>();
export function report(value: Phase) {
	if (latest === value) return;
	latest = value;
	for (const fn of listeners) fn();
}
export function subscribe(fn: () => void) {
	listeners.add(fn);
	return () => {
		listeners.delete(fn);
	};
}
export function status() {
	return latest;
}
