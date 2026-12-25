// Enter and Space on a terminal of the pane's list show it, as a press on it does. Pi's list moves with the arrows but
// leaves these two keys to the row, and the row is no button that would answer them. Once Pi answers them itself, the key
// is taken before it comes here, and this does nothing.

import { useEffect } from "react";

export function TerminalKeys() {
	useEffect(() => {
		const pressed = (event: KeyboardEvent) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
			// The row itself: a key on the × in it is the ×'s.
			const row = event.target;
			if (!(row instanceof HTMLElement) || !row.matches("[data-terminals-item]")) return;
			// Space scrolls the list otherwise.
			event.preventDefault();
			if (!event.repeat) row.click();
		};
		document.addEventListener("keydown", pressed);
		return () => document.removeEventListener("keydown", pressed);
	}, []);
	return null;
}
