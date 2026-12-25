// A conversation as it goes on paper. Paper is narrower than a desktop's window, so as a print starts Pi takes it for a
// phone and draws its page anew, its cards and icons not there yet: what is printed is a still copy, made just before.
// And paper is white: a page read in the dark is printed in the light colours, as a browser leaves the page's ground out
// and the dark one's near-white words would be printed on nothing. How the copy looks: styles/print.css.

import { useEffect } from "react";

const SCHEME = "data-color-scheme";
const SCROLLER = "[data-transcript-scroller]";

export function OnPaper() {
	useEffect(() => {
		const root = document.documentElement;
		let undo: (() => void) | undefined;
		const print = () => {
			if (undo !== undefined) return;
			const kept = root.getAttribute(SCHEME);
			root.setAttribute(SCHEME, "light");
			const paper = copyOf(shown());
			if (paper !== undefined) document.body.append(paper);
			undo = () => {
				paper?.remove();
				if (kept === null) root.removeAttribute(SCHEME);
				else root.setAttribute(SCHEME, kept);
			};
		};
		const printed = () => {
			undo?.();
			undo = undefined;
		};
		window.addEventListener("beforeprint", print);
		window.addEventListener("afterprint", printed);
		return () => {
			printed();
			window.removeEventListener("beforeprint", print);
			window.removeEventListener("afterprint", printed);
		};
	}, []);
	return null;
}

/** The conversation in the pane last used, or the first in sight. */
function shown(): Element | undefined {
	const seen = [...document.querySelectorAll(SCROLLER)].filter((one) => one.getClientRects().length > 0);
	return seen.find((one) => one.closest("[data-pane-group][data-focused]") !== null) ?? seen[0];
}

/** `scroller` and what is in it, within empty copies of all it stands in: its styles look for them. */
function copyOf(scroller: Element | undefined): HTMLElement | undefined {
	if (scroller === undefined) return undefined;
	let copy = scroller.cloneNode(true);
	for (let over = scroller.parentElement; over !== null && over !== document.body; over = over.parentElement) {
		const around = over.cloneNode(false);
		around.appendChild(copy);
		copy = around;
	}
	const paper = document.createElement("div");
	paper.setAttribute("data-quangthai-paper", "");
	paper.append(copy);
	return paper;
}
