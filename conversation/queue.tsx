// Pi keeps the queue label in Message.Info and its controls in Message.Footer.
// Mirror only the localized label. The real buttons keep Pi's withdrawal and draft handling.
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { watchFor, watchWithin } from "../page/watch.ts";

const NOTE = "[data-transcript-note]";
const ACTIONS = "[data-transcript-actions]";
type Item = { host: Element; label: string };

export function QueueStatus() {
	const [items, setItems] = useState<Item[]>([]);
	useLayoutEffect(() => {
		const titles = new Map<Element, string>();
		const update = (notes = document.querySelectorAll(NOTE)) => {
			const next: Item[] = [];
			// Pi omits the note until the end of a run from the same author and mode.
			// Only follow contiguous queue rows inside one transcript, never a handed send.
			for (const note of notes) {
				const label = note.textContent;
				let row = note.closest("[data-transcript-user][data-pending]");
				if (!row || !label) continue;
				const own = row.matches('[data-transcript-user="own"]');
				while (row) {
					const footer = row.querySelector(ACTIONS)?.parentElement;
					next.push({ host: footer ?? row, label });
					if (!own) break;
					const previous: Element | null | undefined = row.closest('[data-row-key^="q:"]')?.previousElementSibling;
					if (!previous?.matches('[data-row-key^="q:"]') || previous.querySelector(NOTE)) break;
					row = previous.querySelector('[data-transcript-user="own"][data-pending]');
				}
			}
			setItems((old) =>
				old.length === next.length &&
				old.every((item, i) => item.host === next[i]?.host && item.label === next[i]?.label)
					? old
					: next,
			);
			for (const button of titles.keys()) if (!button.isConnected) titles.delete(button);
			for (const button of document.querySelectorAll("[data-transcript-action][aria-label]")) {
				const label = button.getAttribute("aria-label");
				if (!label || (button.hasAttribute("title") && !titles.has(button))) continue;
				if (button.getAttribute("title") !== label) button.setAttribute("title", label);
				titles.set(button, label);
			}
		};
		const stopNotes = watchWithin(NOTE, update);
		const stopActions = watchFor(`${ACTIONS}, [data-row-key^="q:"]`, update);
		return () => {
			stopNotes();
			stopActions();
			for (const [button, label] of titles)
				if (button.getAttribute("title") === label) button.removeAttribute("title");
		};
	}, []);
	return items.map(({ host, label }) =>
		createPortal(
			<span data-quangthai-queue="">
				<svg
					aria-hidden="true"
					width="12"
					height="12"
					viewBox="0 0 16 16"
					fill="none"
					stroke="currentColor"
					strokeWidth="1.5"
					strokeLinecap="round"
				>
					<circle cx="8" cy="8" r="6.5" />
					<path d="M8 4v4l2.5 1.5" />
				</svg>
				{label}
			</span>,
			host,
		),
	);
}
