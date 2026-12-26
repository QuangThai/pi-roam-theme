// A reload in the middle of a conversation comes back to the line it was left at. Pi puts it there at once, but questions,
// replies and files named in an answer are still taking their height then, and each moved the line a little. The row that
// was read is held where it was until the page has come to rest, or its reader touches it. So too after a print, for which
// Pi draws its page anew (page/on-paper.ts).

import { useEffect, useRef } from "react";
import { watchFor } from "../page/watch.ts";

const LIST = "[data-transcript-scroller]";
const KEY = "quangthai.theme/reading";
/** How long after the list is there its rows may still change. */
const SETTLING_MS = 3000;
const INPUTS = ["touchstart", "pointerdown", "wheel", "keydown"] as const;

type Place = { readonly at: string; readonly row: string; readonly offset: number };

export function ReadingPlace() {
	// React can replay the effect after the first read consumed sessionStorage.
	const initial = useRef<Place | null | undefined>(undefined);
	useEffect(() => {
		const leave = () => {
			const list = shownList();
			const place = list && placeOf(list);
			try {
				if (place === undefined) sessionStorage.removeItem(KEY);
				else sessionStorage.setItem(KEY, JSON.stringify(place));
			} catch {
				// Kept nowhere: Pi's own place stands.
			}
		};
		if (initial.current === undefined) initial.current = taken() ?? null;
		let stop = hold(initial.current ?? undefined);
		let printing: Place | undefined;
		const print = () => {
			const list = shownList();
			printing = list && placeOf(list);
		};
		const printed = () => {
			stop();
			stop = hold(printing);
		};
		window.addEventListener("pagehide", leave);
		window.addEventListener("beforeprint", print);
		window.addEventListener("afterprint", printed);
		return () => {
			window.removeEventListener("pagehide", leave);
			window.removeEventListener("beforeprint", print);
			window.removeEventListener("afterprint", printed);
			stop();
		};
	}, []);
	return null;
}

/** Holds `place` from when its row is there; what it returns ends that. */
function hold(place: Place | undefined): () => void {
	if (place === undefined) return () => {};
	let frame = 0;
	let found = false;
	let stopped = false;
	let list: HTMLElement | undefined;
	let row: Element | null = null;
	let content: Element | null = null;
	const selector = `[data-scroll-anchor="${CSS.escape(place.row)}"]`;
	const schedule = () => {
		if (!stopped && !frame) frame = requestAnimationFrame(step);
	};
	const sizes = new ResizeObserver(schedule);
	const changed = new MutationObserver(schedule);
	const unwatch = watchFor(LIST, schedule);
	let timer = window.setTimeout(stop, 5 * SETTLING_MS);
	function stop() {
		stopped = true;
		window.clearTimeout(timer);
		cancelAnimationFrame(frame);
		sizes.disconnect();
		changed.disconnect();
		unwatch();
		for (const type of INPUTS) window.removeEventListener(type, stop, { capture: true });
	}
	const step = () => {
		frame = 0;
		if (location.href !== place.at) return stop();
		if (!list?.isConnected || !list.clientHeight) {
			const next = shownList(true);
			if (next !== list) {
				sizes.disconnect();
				changed.disconnect();
				list = next;
				content = null;
				row = null;
				if (list) {
					sizes.observe(list);
					changed.observe(list, {
						subtree: true,
						childList: true,
						attributeFilter: ["data-restoring", "data-scroll-anchor"],
					});
				}
			}
		}
		if (!list?.clientHeight || list.dataset.restoring !== undefined) return;
		if (!row || !list.contains(row) || !row.matches(selector)) {
			if (row) sizes.unobserve(row);
			row = list.querySelector(selector);
			if (!row) return;
			sizes.observe(row);
		}
		if (!found) {
			found = true;
			window.clearTimeout(timer);
			timer = window.setTimeout(stop, SETTLING_MS);
		}
		// A file or picture above the anchor may finish loading without a DOM change.
		if (content !== list.firstElementChild) {
			if (content) sizes.unobserve(content);
			content = list.firstElementChild;
			if (content) sizes.observe(content);
		}
		const off = offsetOf(row, list) - place.offset;
		if (Math.abs(off) >= 1) list.scrollTop += off;
	};
	for (const type of INPUTS) window.addEventListener(type, stop, { capture: true, passive: true });
	schedule();
	return stop;
}

/** The main conversation's list, where it is on the page and shown. */
function shownList(waitForLayout = false): HTMLElement | undefined {
	let pending: HTMLElement | undefined;
	for (const list of document.querySelectorAll<HTMLElement>(LIST)) {
		if (list.closest('[data-pane^="side:"]')) continue;
		if (list.clientHeight > 0) return list;
		if (waitForLayout) pending ??= list;
	}
	return pending;
}

/** The first row in view; none at the end, which the list follows by itself. */
function placeOf(list: HTMLElement): Place | undefined {
	const fromEnd =
		list.dataset.reversed === undefined ? list.scrollHeight - list.clientHeight - list.scrollTop : -list.scrollTop;
	if (fromEnd <= 4) return undefined;
	const top = list.getBoundingClientRect().top;
	for (const row of list.querySelectorAll<HTMLElement>("[data-scroll-anchor]")) {
		const offset = row.getBoundingClientRect().top - top;
		if (offset + row.offsetHeight > 0) return { at: location.href, row: row.dataset.scrollAnchor ?? "", offset };
	}
	return undefined;
}

const offsetOf = (row: Element, list: Element) => row.getBoundingClientRect().top - list.getBoundingClientRect().top;

/** What the page before this one in the tab left, once. */
function taken(): Place | undefined {
	try {
		const place = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as Partial<Place> | null;
		sessionStorage.removeItem(KEY);
		return place?.at === location.href && typeof place.row === "string" && typeof place.offset === "number"
			? (place as Place)
			: undefined;
	} catch {
		return undefined;
	}
}
