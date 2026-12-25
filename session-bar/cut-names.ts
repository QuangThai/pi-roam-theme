// The "…" of a session's name Pi cut (cut-name.ts), in Search, where there is room for all 100 characters: Pi's text stays
// as it is, the dots are drawn after it (styles/touches.css). The sidebar's rows are narrower and end in dots anyway.

import { useEffect } from "react";
import { watchFor } from "../page/watch.ts";
import { cutName } from "./cut-name.ts";

const MENU = "[data-command-menu]";
const LABEL = "[data-command-row] [data-command-label]";
const CUT = "data-quangthai-cut";

export function CutNames() {
	useEffect(() => {
		const mark = () => {
			for (const label of document.querySelectorAll(`${MENU} ${LABEL}`)) {
				const name = label.textContent;
				label.toggleAttribute(CUT, cutName(name) !== name);
			}
		};
		// A row keeps its place while what it names changes with each letter typed.
		const typed = new MutationObserver(mark);
		const find = () => {
			typed.disconnect();
			for (const menu of document.querySelectorAll(MENU))
				typed.observe(menu, { characterData: true, childList: true, subtree: true });
			mark();
		};
		find();
		const stop = watchFor(MENU, find);
		return () => {
			stop();
			typed.disconnect();
			for (const label of document.querySelectorAll(`[${CUT}]`)) label.removeAttribute(CUT);
		};
	}, []);
	return null;
}
