// What the dot on a + is about, said in its menu: a word over the session's things that aren't open. Without it they read
// as kinds of things to make, being often called "Document" or "Board". The menu of a row of tabs is Pi's own, so the word
// is put in all three alike: there, in the top bar's (session-add.tsx) and in a phone's sheet (session-strip.tsx).

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";

const THING = "[data-coding-add-thing]";

export function NotOpenWord() {
	const { t } = useMessages(messages);
	const says = t("notOpen");
	useLayoutEffect(() => {
		const words = new Map<Element, HTMLElement>();
		const place = () => {
			const menus = new Set(document.querySelectorAll("[data-coding-add-menu]"));
			for (const [menu, word] of words)
				if (!menus.has(menu)) {
					word.remove();
					words.delete(menu);
				}
			for (const menu of menus) {
				const thing = menu.querySelector(THING);
				const first = thing?.closest("li") ?? thing;
				if (!first) {
					words.get(menu)?.remove();
					continue;
				}
				const word = words.get(menu) ?? document.createElement(first.tagName === "LI" ? "li" : "div");
				if (first.previousElementSibling === word) continue;
				word.setAttribute("data-quangthai-not-open", "");
				word.textContent = says;
				words.set(menu, word);
				first.before(word);
			}
		};
		place();
		const stop = watchFor(`[data-coding-add-menu], ${THING}`, place);
		return () => {
			stop();
			for (const word of words.values()) word.remove();
		};
	}, [says]);
	return null;
}
