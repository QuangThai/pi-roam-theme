// A pane's open tab, kept where it can be seen: with more tabs than fit, one just opened stood past the bar's edge, its ×
// with it. The bar scrolls to it when it opens and when the bar's room changes; not while someone scrolls it by hand.

import { useEffect } from "react";
import { watchFor } from "../page/watch.ts";

const LIST = '[data-pane-tabs] [role="tablist"]';

export function TabInView() {
	useEffect(() => {
		const show = (list: Element) =>
			list
				.querySelector(":scope > [data-pane-tab][data-active]")
				?.scrollIntoView({ block: "nearest", inline: "nearest" });
		const resized = new ResizeObserver((entries) => {
			for (const { target } of entries) if (target.firstElementChild !== null) show(target.firstElementChild);
		});
		const watched = new Set<Element>();
		const find = () => {
			for (const bar of watched)
				if (!bar.isConnected) {
					resized.unobserve(bar);
					watched.delete(bar);
				}
			for (const list of document.querySelectorAll(LIST)) {
				const bar = list.parentElement;
				if (bar === null || watched.has(bar)) continue;
				watched.add(bar);
				resized.observe(bar);
			}
		};
		const watch = new MutationObserver((records) => {
			for (const { target, type } of records)
				if (type === "attributes" && target instanceof Element && target.matches("[data-pane-tab][data-active]"))
					if (target.parentElement !== null) show(target.parentElement);
			// A tab added or moved, or a dragged one's line gone.
			for (const { target, type } of records)
				if (type === "childList" && target instanceof Element && target.matches(LIST)) show(target);
		});
		find();
		const stop = watchFor(LIST, find);
		watch.observe(document.body, {
			attributeFilter: ["data-active"],
			attributes: true,
			childList: true,
			subtree: true,
		});
		return () => {
			stop();
			watch.disconnect();
			resized.disconnect();
		};
	}, []);
	return null;
}
