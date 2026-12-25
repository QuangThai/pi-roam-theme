// A reload in the middle of a conversation comes back to the line it was left at. Pi puts it there at once, but questions,
// replies and files named in an answer are still taking their height then, and each moved the line a little. The row that
// was read is held where it was until the page has come to rest, or its reader touches it. So too after a print, for which
// Pi draws its page anew (page/on-paper.ts).

import { useEffect } from "react";

const LIST = "[data-transcript-scroller]";
const KEY = "quangthai.theme/reading";
/** How long after the list is there its rows may still change. */
const SETTLING_MS = 3000;
const INPUTS = ["touchstart", "pointerdown", "wheel", "keydown"] as const;

type Place = { readonly at: string; readonly row: string; readonly offset: number };

export function ReadingPlace() {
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
		let stop = hold(taken());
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
	let until = performance.now() + 5 * SETTLING_MS;
	let found = false;
	const stop = () => {
		cancelAnimationFrame(frame);
		for (const type of INPUTS) window.removeEventListener(type, stop, { capture: true });
	};
	const step = () => {
		if (performance.now() > until || location.href !== place.at) return stop();
		frame = requestAnimationFrame(step);
		const list = shownList();
		// Pi is still putting it back: a scroll of another's would end that.
		if (list === undefined || list.dataset.restoring !== undefined) return;
		const row = list.querySelector(`[data-scroll-anchor="${CSS.escape(place.row)}"]`);
		if (row === null) return;
		if (!found) {
			found = true;
			until = performance.now() + SETTLING_MS;
		}
		const off = offsetOf(row, list) - place.offset;
		if (Math.abs(off) >= 1) list.scrollTop += off;
	};
	for (const type of INPUTS) window.addEventListener(type, stop, { capture: true, passive: true });
	frame = requestAnimationFrame(step);
	return stop;
}

/** The main conversation's list, where it is on the page and shown. */
function shownList(): HTMLElement | undefined {
	for (const list of document.querySelectorAll<HTMLElement>(LIST))
		if (list.clientHeight > 0 && list.closest('[data-pane^="side:"]') === null) return list;
	return undefined;
}

/** The first row in view; none at the end, which the list follows by itself. */
function placeOf(list: HTMLElement): Place | undefined {
	const fromEnd =
		list.dataset.reversed === undefined ? list.scrollHeight - list.clientHeight - list.scrollTop : -list.scrollTop;
	if (fromEnd <= 4) return undefined;
	for (const row of list.querySelectorAll<HTMLElement>("[data-scroll-anchor]")) {
		const offset = offsetOf(row, list);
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
