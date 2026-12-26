// Enter and Space on a row of a pane's list do what a press on it does: a terminal is shown, a file opened, a long folder's
// More or a failed one's Retry asked. Pi's lists move with the arrows and open folders by these keys, but leave them to
// any other row, and that row is no button that would answer them. What Pi answers itself is taken before it comes here.

import { useEffect } from "react";

/** A terminal in the list of terminals, and any row in Files. */
const ROW = '[data-terminals-item], [data-files-rows] [role="treeitem"]';

export function ListKeys() {
	useEffect(() => {
		const pressed = (event: KeyboardEvent) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			if (
				event.defaultPrevented ||
				event.isComposing ||
				event.altKey ||
				event.ctrlKey ||
				event.metaKey ||
				event.shiftKey
			)
				return;
			// The row itself: a key on the × in it is the ×'s.
			const row = event.target;
			if (!(row instanceof HTMLElement) || !row.matches(ROW)) return;
			// Space scrolls the list otherwise.
			event.preventDefault();
			if (!event.repeat) row.click();
		};
		document.addEventListener("keydown", pressed);
		return () => document.removeEventListener("keydown", pressed);
	}, []);
	return null;
}
