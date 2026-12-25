// Paper is white: a page read in the dark is printed in the light palette. A browser leaves the page's ground out, and the
// dark one's near-white words would be printed on nothing. What is printed: styles/print.css.

import { useEffect } from "react";

const SCHEME = "data-color-scheme";

export function PaperIsLight() {
	useEffect(() => {
		const root = document.documentElement;
		let before: string | null | undefined;
		const print = () => {
			if (before !== undefined) return;
			before = root.getAttribute(SCHEME);
			root.setAttribute(SCHEME, "light");
		};
		const printed = () => {
			if (before === undefined) return;
			if (before === null) root.removeAttribute(SCHEME);
			else root.setAttribute(SCHEME, before);
			before = undefined;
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
