// The "…" of a session's name Pi cut (cut-name.ts), in Search, where there is room for all 100 characters: Pi's text stays
// as it is, the dots are drawn after it (styles/touches.css). The sidebar's rows are narrower and end in dots anyway.

import { useEffect } from "react";
import { watchWithin } from "../page/watch.ts";
import { cutName } from "./cut-name.ts";

const LABEL = "[data-command-row] [data-command-label]";
const CUT = "data-quangthai-cut";

export function CutNames() {
	useEffect(() => {
		// A row keeps its place while what it names changes with each letter typed.
		const stop = watchWithin("[data-command-menu]", (menus) => {
			for (const menu of menus)
				for (const label of menu.querySelectorAll(LABEL)) {
					const name = label.textContent;
					label.toggleAttribute(CUT, cutName(name) !== name);
				}
		});
		return () => {
			stop();
			for (const label of document.querySelectorAll(`[${CUT}]`)) label.removeAttribute(CUT);
		};
	}, []);
	return null;
}
