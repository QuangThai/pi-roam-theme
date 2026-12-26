// Pi keeps the queue label in Message.Info and its controls in Message.Footer.
// Mirror only the localized label. The real buttons keep Pi's withdrawal and draft handling.
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { watchFor } from "../page/watch.ts";

const NOTE = "[data-transcript-note]";
const ACTIONS = "[data-transcript-actions]";
type Item = { host: Element; label: string };

// Skip the common prefix once. Trying every identical line by rebuilding the
// whole draft can otherwise take quadratic time for pasted logs.
function restoredLine(before: string, after: string, words: string) {
	if (!before && after === words) return true;
	if (after.length !== before.length + words.length + 1) return false;
	// The length check leaves exactly one separator. Avoid splitting a pasted
	// log when the restored line is at either end of the draft.
	if (after[words.length] === "\n" && after.startsWith(words) && after.slice(words.length + 1) === before) return true;
	if (after[before.length] === "\n" && after.endsWith(words) && after.slice(0, before.length) === before) return true;
	const prior = before.split("\n");
	const lines = after.split("\n");
	let at = 0;
	while (at < prior.length && prior[at] === lines[at]) at++;
	return lines[at] === words && lines.toSpliced(at, 1).join("\n") === before;
}

// Pi may leave the last withdrawn row in its live view after restoring the draft.
// Never infer success from a click alone or take over the withdrawal itself.
function watchCancel() {
	const pending = new Set<() => void>();
	const cancel = (event: MouseEvent) => {
		if (event.defaultPrevented || !(event.target instanceof Element)) return;
		const button = event.target.closest<HTMLButtonElement>('button[data-transcript-action="cancel"]:enabled');
		const row = button?.closest<HTMLElement>('[data-row-key^="q:"]');
		const field = row?.closest("[data-attach-drop]")?.querySelector<HTMLElement>("[data-composer] [data-message]");
		const body = row?.querySelector('[data-transcript-user="own"][data-pending] > div:first-child > div:first-child');
		if (
			!button ||
			!row ||
			!field ||
			!body ||
			body.querySelector("button, img, [data-chip-kind]") ||
			field.querySelector("[data-chip-kind]")
		)
			return;
		const words = body.textContent;
		if (!words.trim() || words.includes("\n")) return;
		const before = field.textContent;
		const key = row.dataset.rowKey;
		const stop = () => {
			observer.disconnect();
			field.removeEventListener("beforeinput", stop);
			window.clearTimeout(timeout);
			pending.delete(stop);
		};
		const observer = new MutationObserver(() => {
			if (!row.isConnected || !field.isConnected || row.dataset.rowKey !== key || body.textContent !== words)
				return stop();
			const after = field.textContent;
			if (after === before) return;
			stop();
			// A restored line can come before a new draft or after earlier withdrawals.
			if (restoredLine(before, after, words)) row.setAttribute("data-quangthai-withdrawn", "");
		});
		const timeout = window.setTimeout(stop, 5000);
		pending.add(stop);
		field.addEventListener("beforeinput", stop);
		observer.observe(field, { subtree: true, childList: true, characterData: true });
	};
	document.addEventListener("click", cancel, true);
	return () => {
		document.removeEventListener("click", cancel, true);
		for (const stop of pending) stop();
		for (const row of document.querySelectorAll("[data-quangthai-withdrawn]"))
			row.removeAttribute("data-quangthai-withdrawn");
	};
}

export function QueueStatus() {
	useLayoutEffect(watchCancel, []);
	const [items, setItems] = useState<Item[]>([]);
	useLayoutEffect(() => {
		const titles = new Map<Element, string>();
		let notes: NodeListOf<Element>;
		const update = () => {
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
		// A queue row, its note and its controls usually arrive together. Refresh
		// them once per batch. Text edits can reuse the current set of notes.
		const edits = new MutationObserver(update);
		const observe = () => {
			edits.disconnect();
			notes = document.querySelectorAll(NOTE);
			for (const note of notes) edits.observe(note, { childList: true, characterData: true, subtree: true });
			update();
		};
		observe();
		const stop = watchFor(`${NOTE}, ${ACTIONS}, [data-row-key^="q:"]`, observe);
		return () => {
			edits.disconnect();
			stop();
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
