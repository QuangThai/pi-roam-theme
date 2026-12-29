// Only the last outcome on this page, never a transcript, error body or model id.
let unavailable = false;
const listeners = new Set<() => void>();
export function setUnavailable(value: boolean) {
	if (value === unavailable) return;
	unavailable = value;
	for (const fn of listeners) fn();
}
export function subscribe(fn: () => void) {
	listeners.add(fn);
	return () => {
		listeners.delete(fn);
	};
}
export function getUnavailable() {
	return unavailable;
}
