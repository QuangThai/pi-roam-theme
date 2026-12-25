// In the list "@" opens, a thing still called after its kind had its name twice, "Board" at both ends of its row: the
// second is left out (styles/touches.css). Its icon says the kind too.

import { useEffect } from "react";
import { watchWithin } from "../page/watch.ts";

const TWICE = "data-quangthai-twice";

export function SaidTwice() {
	useEffect(() => {
		const stop = watchWithin("[data-suggestions]", (lists) => {
			for (const list of lists)
				for (const row of list.querySelectorAll<HTMLElement>("[data-suggestion]"))
					for (const hint of row.querySelectorAll(":scope > span ~ span"))
						hint.toggleAttribute(TWICE, hint.textContent === row.dataset.suggestion);
		});
		return () => {
			stop();
			for (const hint of document.querySelectorAll(`[${TWICE}]`)) hint.removeAttribute(TWICE);
		};
	}, []);
	return null;
}
