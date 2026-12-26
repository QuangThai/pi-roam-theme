// A pane's open tab, kept where it can be seen: with more tabs than fit, one just opened stood past the bar's edge, its ×
// with it. The bar scrolls to it when it opens and when the bar's room changes; not while someone scrolls it by hand. So
// does the list of terminals, a row like it in a narrow pane (styles/panes.css).

import { useEffect } from "react";
import { watchFor, watchWithin } from "../page/watch.ts";
import { filePrefix } from "./tab-name.ts";

const LIST = '[data-pane-tabs] [role="tablist"], [data-terminals-list] > [role="tree"]';
const OPEN = "[data-pane-tab][data-active], [data-terminals-item][data-current]";

// The desktop picker is drawn by Pi. Keep its labels in step with the tab strip.
function pickerNames() {
	const attr = "data-quangthai-folder";
	const marked = new Set<Element>();
	const clear = () => {
		for (const label of marked) label.removeAttribute(attr);
		marked.clear();
	};
	const stop = watchWithin("[data-pane-menu]", (menus) => {
		clear();
		for (const menu of menus) {
			const items = Array.from(menu.querySelectorAll<HTMLElement>('[role="menuitem"][data-pane-pick]'));
			const peers = items.map((item) => item.dataset.panePick ?? "");
			for (const item of items) {
				const prefix = filePrefix(item.dataset.panePick ?? "", peers);
				if (!prefix) continue;
				const label = Array.from(item.children).find((child) => child.textContent === item.title);
				if (label) {
					label.setAttribute(attr, prefix);
					marked.add(label);
				}
			}
		}
	});
	return () => {
		stop();
		clear();
	};
}

export function TabInView() {
	useEffect(pickerNames, []);
	useEffect(() => {
		const show = (list: Element) => list.querySelector(OPEN)?.scrollIntoView({ block: "nearest", inline: "nearest" });
		const resized = new ResizeObserver((entries) => {
			for (const { target } of entries) show(target);
		});
		// A tab added or moved, or a dragged one's line gone.
		const moved = new MutationObserver((records) => {
			for (const list of new Set(records.map(({ target }) => target))) if (list instanceof Element) show(list);
		});
		const watched = new Map<Element, () => void>();
		const find = () => {
			for (const [bar, dispose] of watched)
				if (!bar.isConnected) {
					dispose();
					resized.unobserve(bar);
					watched.delete(bar);
				}
			for (const list of document.querySelectorAll(LIST)) {
				// Once each, however often it is asked.
				moved.observe(list, { childList: true });
				const bar = list.parentElement;
				if (bar === null || watched.has(bar)) continue;
				watched.set(bar, list.matches("[role=tablist]") ? scrollTabs(bar, list) : () => {});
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
			for (const dispose of watched.values()) dispose();
		};
	}, []);
	return null;
}

/** Only consume a vertical wheel step if this strip actually moved. */
function scrollTabs(bar: HTMLElement, list: Element) {
	const edges = () => {
		const left = bar.scrollLeft > 1;
		const right = bar.scrollWidth - bar.clientWidth - bar.scrollLeft > 1;
		bar.toggleAttribute("data-quangthai-before", left);
		bar.toggleAttribute("data-quangthai-after", right);
	};
	const wheel = (event: WheelEvent) => {
		if (event.ctrlKey || event.metaKey || event.shiftKey || event.deltaX || !event.deltaY || event.defaultPrevented)
			return;
		const before = bar.scrollLeft;
		bar.scrollLeft += event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bar.clientWidth : 1);
		if (bar.scrollLeft !== before) event.preventDefault();
	};
	const sizes = new ResizeObserver(edges);
	sizes.observe(bar);
	sizes.observe(list);
	bar.addEventListener("wheel", wheel, { passive: false });
	bar.addEventListener("scroll", edges);
	return () => {
		sizes.disconnect();
		bar.removeEventListener("wheel", wheel);
		bar.removeEventListener("scroll", edges);
		bar.removeAttribute("data-quangthai-before");
		bar.removeAttribute("data-quangthai-after");
	};
}
