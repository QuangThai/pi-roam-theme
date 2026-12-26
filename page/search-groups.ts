// Messages found, one after another in the same session, under its name once: Pi writes the name over each. The name
// stays in the row for one who hears it (styles/touches.css).

import { useEffect } from "react";
import { watchFor } from "./watch.ts";

const HIT = "[data-search-hit]";
const AGAIN = "data-quangthai-again";

export function SearchGroups() {
	useEffect(() => {
		const group = () => {
			for (const menu of document.querySelectorAll("[data-command-menu]")) {
				let last: string | undefined;
				for (const hit of menu.querySelectorAll(HIT)) {
					// Different sessions can share a title and a project. Only collapse
					// adjacent results whose links point into the same conversation.
					const href = hit.getAttribute("href");
					const entry = href?.indexOf("/~entry/") ?? -1;
					const conversation = entry > 0 ? href?.slice(0, entry) : undefined;
					hit.toggleAttribute(AGAIN, !!conversation && conversation === last);
					last = conversation;
				}
			}
		};
		group();
		// Pi keys hits by session, conversation and entry. Moving or replacing a hit
		// changes its neighbours, but updating its excerpt or timestamp cannot.
		const stop = watchFor(HIT, group);
		return () => {
			stop();
			for (const hit of document.querySelectorAll(`[${AGAIN}]`)) hit.removeAttribute(AGAIN);
		};
	}, []);
	return null;
}
