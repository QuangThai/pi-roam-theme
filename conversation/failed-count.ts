// "1 failed" at the end of a run's line, which a narrow page cut off with the rest of the words. It is held at the line's
// end and the words before it are cut instead; how much room it takes only a measure tells. Its look is in chat.css.

import { useEffect } from "react";

const COUNT = '[data-transcript-activity] [data-semantic="neutral"] > [data-semantic="negative"]';
const HELD = "data-quangthai-failed";
const ROOM = "--quangthai-failed";

export function FailedCount() {
	useEffect(() => {
		const watched = new Set<HTMLElement>();
		const sized = new ResizeObserver((entries) => {
			for (const { target } of entries) {
				const line = target.parentElement;
				const { width } = target.getBoundingClientRect();
				if (line === null || width === 0) continue;
				line.style.setProperty(ROOM, `${Math.ceil(width)}px`);
				line.setAttribute(HELD, "");
			}
		});
		const find = () => {
			for (const count of watched)
				if (!count.isConnected) {
					sized.unobserve(count);
					watched.delete(count);
				}
			for (const count of document.querySelectorAll<HTMLElement>(COUNT)) {
				if (watched.has(count)) continue;
				watched.add(count);
				sized.observe(count);
			}
		};
		const watch = new MutationObserver(find);
		find();
		watch.observe(document.body, { childList: true, subtree: true });
		return () => {
			watch.disconnect();
			sized.disconnect();
			for (const line of document.querySelectorAll<HTMLElement>(`[${HELD}]`)) {
				line.removeAttribute(HELD);
				line.style.removeProperty(ROOM);
			}
		};
	}, []);
	return null;
}
