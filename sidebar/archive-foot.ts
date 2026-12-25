// Archive at the sidebar's end, over the foot, wherever the list above it is scrolled to. Pi draws it after the last
// project, in the list: styles/rail-groups.css lays it out at the end of the box around the list, and this tells that box
// how tall it is, so the list ends where Archive starts, open too. On a phone that box is the whole drawer, the foot in
// it: Archive then stands as far from its end as the foot is tall.

import { useLayoutEffect } from "react";
import { watchFor } from "../page/watch.ts";

const ARCHIVE = "[data-coding-level] > [data-coding-archive]";
/** The list fades out over its last lines. */
const GAP = 24;
/** On what holds a list with Archive in it, and on the sidebar around it, for the stylesheet. */
const HELD = "data-quangthai-archive";
const TALL = "--quangthai-archive";
const OPEN_ROW = ':is([aria-current="page"], [aria-current="true"])';
const END = "--quangthai-archive-end";

/** The open session's row, where Archive grew `grown` over it, scrolled up to stand above it. */
function keepInSight(archive: HTMLElement, grown: number): void {
	const list = archive.closest("[data-coding-rail-scroll]");
	const row = list?.querySelector(OPEN_ROW);
	if (grown <= 0 || !list || !row || archive.contains(row)) return;
	const over = row.getBoundingClientRect().bottom + GAP - archive.getBoundingClientRect().top;
	if (over > 0 && over <= grown + GAP) list.scrollTop += over;
}

export function ArchiveFoot() {
	useLayoutEffect(() => {
		const boxes = new Map<HTMLElement, HTMLElement>();
		const measure = () => {
			for (const [archive, box] of boxes) {
				const around = archive.offsetParent;
				// Not drawn: a drawer that is shut.
				if (around === null) continue;
				const foot = box.querySelector("[data-coding-rail-foot]");
				const end = foot === null ? 0 : around.getBoundingClientRect().bottom - foot.getBoundingClientRect().top;
				const before = Number.parseFloat(box.style.getPropertyValue(TALL)) || 0;
				box.style.setProperty(TALL, `${archive.offsetHeight}px`);
				if (before > 0) keepInSight(archive, archive.offsetHeight - before);
				box.style.setProperty(END, `${end}px`);
			}
		};
		const sized = new ResizeObserver(measure);
		const drop = (archive: HTMLElement) => {
			const box = boxes.get(archive);
			for (const held of [box, box?.closest("[data-coding-sidebar]")]) held?.removeAttribute(HELD);
			boxes.get(archive)?.style.removeProperty(TALL);
			boxes.get(archive)?.style.removeProperty(END);
			boxes.delete(archive);
			sized.unobserve(archive);
		};
		const find = () => {
			for (const archive of boxes.keys()) if (!archive.isConnected) drop(archive);
			for (const archive of document.querySelectorAll<HTMLElement>(ARCHIVE)) {
				const box = archive.closest("[data-coding-rail-scroll]")?.parentElement;
				if (!box || boxes.has(archive)) continue;
				boxes.set(archive, box);
				for (const held of [box, archive.closest("[data-coding-sidebar]")]) held?.setAttribute(HELD, "");
				sized.observe(archive);
			}
			measure();
		};
		find();
		const stop = watchFor("[data-coding-archive]", find);
		return () => {
			stop();
			sized.disconnect();
			for (const archive of [...boxes.keys()]) drop(archive);
		};
	}, []);
	return null;
}
