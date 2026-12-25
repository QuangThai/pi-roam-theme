// Archive at the sidebar's end, over the foot, wherever the list above it is scrolled to. Pi draws it after the last
// project, in the list: styles/rail-groups.css lays it out at the end of the box around the list, and this tells that box
// how tall it is, so the list ends where Archive starts, open too. On a phone that box is the whole drawer, the foot in
// it: Archive then stands as far from its end as the foot is tall.

import { useLayoutEffect } from "react";
import { watchFor } from "../page/watch.ts";

const ARCHIVE = "[data-coding-level] > [data-coding-archive]";
const TALL = "--quangthai-archive";
const END = "--quangthai-archive-end";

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
				box.style.setProperty(TALL, `${archive.offsetHeight}px`);
				box.style.setProperty(END, `${end}px`);
			}
		};
		const sized = new ResizeObserver(measure);
		const drop = (archive: HTMLElement) => {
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
