// A pane's open tab, kept where it can be seen: with more tabs than fit, one just opened stood past the bar's edge, its ×
// with it. The bar scrolls to it when it opens and when the bar's room changes; not while someone scrolls it by hand. So
// does the list of terminals, a row like it in a narrow pane (styles/panes.css).

import { useEffect } from "react";
import { watchFor } from "../page/watch.ts";

const LIST = '[data-pane-tabs] [role="tablist"], [data-terminals-list] > [role="tree"]';
const OPEN = "[data-pane-tab][data-active], [data-terminals-item][data-current]";

export function TabInView() {
	useEffect(() => {
		const show = (list: Element) => list.querySelector(OPEN)?.scrollIntoView({ block: "nearest", inline: "nearest" });
		const resized = new ResizeObserver((entries) => {
			for (const { target } of entries) show(target);
		});
		// A tab added or moved, or a dragged one's line gone.
		const moved = new MutationObserver((records) => {
			for (const list of new Set(records.map(({ target }) => target))) if (list instanceof Element) show(list);
		});
		const watched = new Set<Element>();
		const find = () => {
			for (const bar of watched)
				if (!bar.isConnected) {
					resized.unobserve(bar);
					watched.delete(bar);
				}
			for (const list of document.querySelectorAll(LIST)) {
				// Once each, however often it is asked.
				moved.observe(list, { childList: true });
				const bar = list.parentElement;
				if (bar === null || watched.has(bar)) continue;
				watched.add(bar);
				resized.observe(bar);
			}
		};
		const opened = new MutationObserver((records) => {
			for (const { target } of records)
				if (target instanceof Element && target.matches(OPEN) && target.parentElement !== null)
					show(target.parentElement);
		});
		find();
		const stop = watchFor(LIST, find);
		opened.observe(document.body, { attributeFilter: ["data-active", "data-current"], subtree: true });
		return () => {
			stop();
			opened.disconnect();
			moved.disconnect();
			resized.disconnect();
		};
	}, []);
	return null;
}
