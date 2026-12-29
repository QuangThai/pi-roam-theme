// A pane that opens beside a conversation, or closes, leaves its reader where they were. As the page goes from one pane to
// two or back, Pi puts each pane's element somewhere else in the document, and a browser takes what scrolls in it back to
// its start: a press on a file far down an answer threw the conversation to its top. The place is put back in the same
// step, before the page is drawn; in a conversation, whose lines are folded anew at the new width, by the thing pressed
// or else the first line in view.

import { useEffect } from "react";
import { watchFor } from "../page/watch.ts";

const PANE = "[data-pane-element]";
const LIST = "[data-transcript-scroller]";
const LINES = "p, li, pre, tr, h1, h2, h3, h4, h5, h6";
/** Pi follows the end by itself within this many pixels of it. */
const AT_END = 4;
const SETTLING_MS = 600;
const INPUTS = ["touchstart", "pointerdown", "wheel", "keydown"] as const;

/** Something in a conversation, and where on the page it stood when the list was scrolled to `at`. */
type Place = {
	readonly at: number;
	readonly find: () => Element | undefined;
	readonly top: number;
	readonly ended: boolean;
};

export function PanePlace() {
	useEffect(() => {
		const scrolled = new Map<Element, readonly [top: number, left: number]>();
		const places = new WeakMap<Element, Place>();
		const scroll = ({ target }: Event) => {
			if (!(target instanceof Element)) return;
			const { scrollTop, scrollLeft } = target;
			if (scrollTop || scrollLeft) scrolled.set(target, [scrollTop, scrollLeft]);
			else scrolled.delete(target);
		};
		// Before the press does anything: a pane it opens comes some frames later.
		const press = ({ target }: Event) => {
			for (const list of document.querySelectorAll<HTMLElement>(LIST)) {
				if (!list.clientHeight || !list.scrollTop) continue;
				const place = placeIn(list, target instanceof Element && list.contains(target) ? target : undefined);
				if (place) places.set(list, place);
			}
		};
		const moved = () => {
			for (const [element, [top, left]] of scrolled) {
				if (!element.isConnected) {
					scrolled.delete(element);
					continue;
				}
				if (element.scrollTop || element.scrollLeft || !element.clientHeight) continue;
				element.scrollTo({ top, left, behavior: "instant" });
				const place = places.get(element);
				if (!place || Math.abs(place.at - top) >= 1) continue;
				if (place.ended) leaveEnd(element);
				hold(element, place);
			}
		};
		const early = { capture: true, passive: true } as const;
		window.addEventListener("scroll", scroll, early);
		window.addEventListener("click", press, early);
		window.addEventListener("keydown", press, early);
		// The rows get their heights at the new width over the next frames; until then the list can be too short to stand
		// where it should. The reader's own next move ends it.
		let release = () => {};
		const hold = (list: Element, place: Place) => {
			release();
			const keep = () => {
				const by = (place.find()?.getBoundingClientRect().top ?? place.top) - place.top;
				if (Math.abs(by) >= 1) list.scrollTop += by;
			};
			const sizes = new ResizeObserver(keep);
			for (const element of [list, list.firstElementChild]) if (element) sizes.observe(element);
			const timer = setTimeout(() => release(), SETTLING_MS);
			release = () => {
				release = () => {};
				clearTimeout(timer);
				sizes.disconnect();
				for (const type of INPUTS) window.removeEventListener(type, end, early);
			};
			const end = () => release();
			for (const type of INPUTS) window.addEventListener(type, end, early);
			keep();
		};
		const stop = watchFor(PANE, moved);
		return () => {
			stop();
			release();
			window.removeEventListener("scroll", scroll, early);
			window.removeEventListener("click", press, early);
			window.removeEventListener("keydown", press, early);
		};
	}, []);
	return null;
}

function placeIn(list: HTMLElement, pressed: Element | undefined): Place | undefined {
	const at = list.scrollTop;
	const ended = fromEnd(list) <= AT_END;
	// Its reader follows the end, unless they pressed something in an answer that is done.
	if (ended && (!pressed || list.closest(PANE)?.querySelector("[data-composer-stop]"))) return undefined;
	const thing = pressed?.closest("button, a") ?? pressed ?? firstLine(list);
	const around = thing?.parentElement;
	if (!thing || !around) return undefined;
	// Pi draws a file's chip anew as a pane opens: the one in its place then.
	const index = [...around.children].indexOf(thing);
	const find = () => (thing.isConnected ? thing : around.isConnected ? (around.children[index] ?? around) : undefined);
	return { at, find, top: thing.getBoundingClientRect().top, ended };
}

/** The first line that starts in view, or the last before it where one fills the view. */
function firstLine(list: HTMLElement): Element | undefined {
	const { top, bottom } = list.getBoundingClientRect();
	for (const row of list.querySelectorAll("[data-scroll-anchor]")) {
		if (row.getBoundingClientRect().bottom <= top) continue;
		let last: Element = row;
		for (const line of row.querySelectorAll(LINES)) {
			const start = line.getBoundingClientRect().top;
			if (start >= bottom) break;
			last = line;
			if (start >= top) break;
		}
		return last;
	}
	return undefined;
}

const fromEnd = (list: Element) => list.scrollHeight - list.clientHeight - list.scrollTop;

/** Pi follows the end until the list scrolls up from it: it hears of one, before any size of the list changes. */
function leaveEnd(list: Element): void {
	list.scrollTop -= 2 * AT_END;
	list.dispatchEvent(new Event("scroll"));
}
