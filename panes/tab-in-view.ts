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
		const watched = new Map<HTMLElement, { bar: HTMLElement; dispose: () => void }>();
		const find = () => {
			for (const [list, { bar, dispose }] of watched) {
				if (list.isConnected && list.parentElement === bar && list.matches(LIST)) continue;
				dispose();
				resized.unobserve(bar);
				watched.delete(list);
			}
			for (const list of document.querySelectorAll<HTMLElement>(LIST)) {
				const bar = list.parentElement;
				if (!bar || watched.has(list)) continue;
				// Watch only this list, and reveal once when selection and order change together.
				const changes = new MutationObserver((records) => {
					if (
						records.some(({ target, type }) =>
							type === "childList" ? target === list : target instanceof Element && target.matches(OPEN),
						)
					)
						show(list);
				});
				changes.observe(list, { childList: true, subtree: true, attributeFilter: ["data-active", "data-current"] });
				const stop = list.matches("[role=tablist]") ? scrollTabs(bar, list) : wheelAcross(list);
				watched.set(list, {
					bar,
					dispose: () => {
						changes.disconnect();
						stop();
					},
				});
				resized.observe(bar);
			}
		};
		find();
		const stop = watchFor('[role="tablist"], [data-terminals-list], [role="tree"]', find);
		return () => {
			stop();
			resized.disconnect();
			for (const { dispose } of watched.values()) dispose();
		};
	}, []);
	return null;
}

/** Vertical wheels move horizontal strips. Keep native trackpad, zoom and vertical tree scrolling. */
export function wheelAcross(bar: HTMLElement) {
	const wheel = (event: WheelEvent) => {
		if (
			event.defaultPrevented ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey ||
			event.altKey ||
			event.deltaX ||
			!event.deltaY
		)
			return;
		if (bar.scrollWidth <= bar.clientWidth || bar.scrollHeight > bar.clientHeight + 1) return;
		const before = bar.scrollLeft;
		const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? bar.clientWidth : 1;
		bar.scrollLeft = before + event.deltaY * unit * (bar.matches(":dir(rtl)") ? -1 : 1);
		if (bar.scrollLeft !== before) event.preventDefault();
	};
	bar.addEventListener("wheel", wheel, { passive: false });
	return () => bar.removeEventListener("wheel", wheel);
}

function scrollTabs(bar: HTMLElement, list: Element) {
	const stop = wheelAcross(bar);
	const edges = () => {
		const rtl = bar.matches(":dir(rtl)");
		const offset = Math.abs(bar.scrollLeft);
		const start = offset > 1;
		const end = bar.scrollWidth - bar.clientWidth - offset > 1;
		bar.toggleAttribute("data-quangthai-before", rtl ? end : start);
		bar.toggleAttribute("data-quangthai-after", rtl ? start : end);
	};
	const sizes = new ResizeObserver(edges);
	sizes.observe(bar);
	sizes.observe(list);

	bar.addEventListener("scroll", edges);
	return () => {
		sizes.disconnect();
		stop();
		bar.removeEventListener("scroll", edges);
		bar.removeAttribute("data-quangthai-before");
		bar.removeAttribute("data-quangthai-after");
	};
}
