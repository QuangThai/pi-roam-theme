import type { KeyboardEvent, MouseEvent } from "react";

// Keep keyboard navigation in the same strip when Pi moves focus to the editor.
function closeAndFocus(button: HTMLElement, close: () => void) {
	const strip = button.closest("[data-pane-tabs], [data-coding-strip]");
	close();
	if (strip)
		requestAnimationFrame(() => {
			if (!strip.isConnected || button.isConnected) return;
			strip.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
		});
}

export function closeFromKey(event: KeyboardEvent<HTMLElement>, close: () => void) {
	if (
		event.key !== "Delete" ||
		event.defaultPrevented ||
		event.nativeEvent.isComposing ||
		event.altKey ||
		event.metaKey ||
		event.ctrlKey ||
		event.shiftKey
	)
		return;
	event.preventDefault();
	event.stopPropagation();
	if (!event.repeat) closeAndFocus(event.currentTarget, close);
}

export function closeFromButton(event: MouseEvent<HTMLElement>, close: () => void) {
	if (event.detail === 0) closeAndFocus(event.currentTarget, close);
	else close();
}
