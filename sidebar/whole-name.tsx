// The whole name of a row in the sidebar whose own is cut there, said beside it: names taken from a first message often
// start alike, and what tells them apart is the part that doesn't fit. Only where words are missing, with a mouse after a
// moment's rest, or at once on a row the keyboard reaches. A screen reader has the row's text whole already.

import { Tooltip } from "@earendil-works/elanor-react";
import { useEffect, useState } from "react";
import { cutName } from "../session-bar/cut-name.ts";
import { givenName } from "../session-bar/cut-names.ts";

const NAME = "[data-coding-sidebar] :is([data-coding-row-name], [data-coding-archived-name])";
/** What is pointed at or focused for a name: its link, or an archived row's button. */
const ROW = "a, button";
const REST = 600;

type Shown = { readonly row: Element; readonly name: string; readonly open: boolean };

export function WholeName() {
	const [shown, setShown] = useState<Shown>();
	useEffect(() => {
		let over: Element | undefined;
		let open = false;
		const changes = new MutationObserver(refresh);
		const size = new ResizeObserver(refresh);
		function refresh() {
			if (!open || !over) return;
			const row = over;
			const name = row.isConnected ? cutIn(row) : undefined;
			if (name === undefined) return close();
			setShown((last) => (last?.open && last.name === name && last.row === row ? last : { row, name, open: true }));
		}
		const disconnect = () => {
			clearTimeout(timer);
			changes.disconnect();
			size.disconnect();
		};
		let timer: ReturnType<typeof setTimeout> | undefined;
		const close = () => {
			disconnect();
			if (open) setShown((last) => last && { ...last, open: false });
			open = false;
		};
		/** Says the name of `row` after `wait`; one already open goes along at once. */
		const go = (row: Element | undefined, wait: number) => {
			if (row === over) return;
			over = row;
			disconnect();
			if (!row) return close();
			const say = () => {
				const label = row.querySelector(NAME);
				if (!row.isConnected || !label) return close();
				open = true;
				changes.observe(row, { childList: true, characterData: true, subtree: true });
				size.observe(label);
				refresh();
			};
			if (open || wait === 0) say();
			else timer = setTimeout(say, wait);
		};
		const pointed = (event: PointerEvent) => {
			if (event.pointerType === "mouse") go(rowAt(event.target), REST);
		};
		const focused = ({ target }: FocusEvent) => {
			const row = rowAt(target);
			if (row?.matches(":focus-visible")) go(row, 0);
		};
		const left = () => go(undefined, 0);
		const signal = new AbortController();
		const on = { signal: signal.signal, capture: true, passive: true };
		document.addEventListener("pointerover", pointed, on);
		document.documentElement.addEventListener("pointerleave", left, { signal: signal.signal });
		document.addEventListener("focusin", focused, on);
		document.addEventListener("focusout", left, on);
		// A press, a key or the list scrolled ends it, and the row says it again only when it is come back to.
		document.addEventListener("pointerdown", close, on);
		// Tab can reach the hovered row before its delay ends. Let focus say it immediately.
		document.addEventListener("keydown", (event) => (event.key === "Tab" ? left() : close()), on);
		const scrolled = ({ target }: Event) => {
			if (over && target instanceof Node && target.contains(over)) close();
		};
		document.addEventListener("scroll", scrolled, on);
		return () => {
			signal.abort();
			disconnect();
		};
	}, []);
	if (shown === undefined) return null;
	return (
		<Tooltip.Root disableHoverablePopup onOpenChange={() => {}} open={shown.open}>
			<Tooltip.Portal>
				<Tooltip.Positioner anchor={() => besideList(shown.row)} side="right">
					<Tooltip.Popup aria-hidden data-quangthai-whole-name="">
						{shown.name}
					</Tooltip.Popup>
				</Tooltip.Positioner>
			</Tooltip.Portal>
		</Tooltip.Root>
	);
}

/** `row` as wide as the sidebar: said beside that, the name covers neither the row's time nor its menu. */
const besideList = (row: Element) => ({
	getBoundingClientRect: () => {
		const { left, top, width, height } = row.getBoundingClientRect();
		const end = row.closest("[data-coding-sidebar]")?.getBoundingClientRect().right ?? left + width;
		return new DOMRect(left, top, end - left, height);
	},
});

/** The sidebar's row `target` is in, where that has a name. */
function rowAt(target: EventTarget | null): Element | undefined {
	const row = target instanceof Element ? target.closest(ROW) : null;
	return row?.querySelector(NAME) ? row : undefined;
}

/** The name of `row`, where it is cut. */
function cutIn(row: Element): string | undefined {
	const name = row.querySelector(NAME);
	return name && name.scrollWidth > name.clientWidth ? cutName(givenName(name)) : undefined;
}
