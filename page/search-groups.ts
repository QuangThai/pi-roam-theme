// Messages found, one after another in the same session, under its name once: Pi writes the name over each. The name
// stays in the row for one who hears it (styles/touches.css).

import { useEffect } from "react";
import { watchWithin } from "./watch.ts";

const TITLE = "[data-search-hit] [data-search-title]";
const AGAIN = "data-quangthai-again";

export function SearchGroups() {
	useEffect(() => {
		const stop = watchWithin("[data-command-menu]", (menus) => {
			for (const menu of menus) {
				let last: string | undefined;
				for (const title of menu.querySelectorAll(TITLE)) {
					const name = title.getAttribute("title") ?? "";
					title.closest("[data-search-hit]")?.toggleAttribute(AGAIN, name === last);
					last = name;
				}
			}
		});
		return () => {
			stop();
			for (const hit of document.querySelectorAll(`[${AGAIN}]`)) hit.removeAttribute(AGAIN);
		};
	}, []);
	return null;
}
