// A conversation opens at its end. In Safari it could stop short of it: as it opens the composer is a moment shorter, the
// browser pulls the list back by as much, and Pi's list takes that scroll for the reader's and follows the end no more.
// Within the first moments, before any touch of the reader's, such a scroll is kept from the list and the end put back.

import { useEffect } from "react";

const LIST = "[data-transcript-scroller]";
/** How long after its first scroll a list is still opening. */
const OPENING_MS = 3000;
/** The most a composer's change of height pulls a list back; further is a message being shown. */
const PULLED_BACK = 240;
/** Within this many pixels Pi's list is at its end. */
const AT_END = 4;
const INPUTS = ["touchstart", "pointerdown", "wheel", "keydown"] as const;

export function OpenAtEnd() {
	useEffect(() => {
		const opened = new WeakMap<Element, number>();
		let touched = Number.NEGATIVE_INFINITY;
		const input = (event: Event) => {
			// A wheel or touch can precede the list's very first scroll event.
			const list = event.target instanceof Element ? event.target.closest(LIST) : null;
			if (list) opened.set(list, Number.NEGATIVE_INFINITY);
			touched = performance.now();
		};
		const scrolled = (event: Event) => {
			const list = event.target;
			if (!(list instanceof HTMLElement) || !list.matches(LIST)) return;
			const now = performance.now();
			const since = opened.get(list) ?? now;
			opened.set(list, since);
			if (now - since > OPENING_MS || touched >= since) return;
			// Being put back where the reader left it, standing on its end already (Safari before 27), or away from it.
			if (list.dataset.restoring !== undefined || list.dataset.reversed !== undefined) return;
			if (list.parentElement?.querySelector("[data-transcript-to-end][data-shown]") !== null) return;
			if (list.querySelector("[data-reveal-entry]") !== null) return;
			const end = list.scrollHeight - list.clientHeight;
			const short = end - list.scrollTop;
			if (short <= AT_END || short > PULLED_BACK) return;
			event.stopImmediatePropagation();
			list.scrollTop = end;
		};
		// On the window, before the list's own listener.
		const early = { capture: true, passive: true } as const;
		window.addEventListener("scroll", scrolled, early);
		for (const type of INPUTS) window.addEventListener(type, input, early);
		return () => {
			window.removeEventListener("scroll", scrolled, early);
			for (const type of INPUTS) window.removeEventListener(type, input, early);
		};
	}, []);
	return null;
}
