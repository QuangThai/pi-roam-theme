// Pi owns the multi-pane +, Inkwell owns the title bar and phone ones. Enhance the
// same menu hook on all three, keeping each original action in its own parent.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { unopened } from "../messages.ts";
import { watchFor } from "../page/watch.ts";

const MENU = "[data-coding-add-menu]";
const THING = "[data-coding-add-thing]";
const LIMIT = 5;

function choices(menu: HTMLElement, heading: string, label: (n: number) => string) {
	const phone = !!menu.querySelector(THING)?.closest("li");
	const word = document.createElement(phone ? "li" : "div");
	word.setAttribute("data-quangthai-not-open", "");
	const more = document.createElement("button");
	more.type = "button";
	more.setAttribute("data-quangthai-more-things", "");
	const action = phone ? document.createElement("li") : more;
	if (phone) action.append(more);
	else {
		more.setAttribute("role", "menuitem");
		more.tabIndex = -1;
	}
	let expanded = false;
	let rows: HTMLElement[] = [];
	const render = () => {
		const extra = rows.length - LIMIT;
		if (extra <= 0) expanded = false;
		for (const [i, row] of rows.entries()) row.toggleAttribute("data-quangthai-older-thing", !expanded && i >= LIMIT);
		if (extra <= 0) {
			action.remove();
			return;
		}
		more.textContent = label(expanded ? 0 : extra);
		more.setAttribute("aria-expanded", String(expanded));
		const last = rows.at(-1);
		if (last && last.nextElementSibling !== action) last.after(action);
	};
	more.onclick = () => {
		expanded = !expanded;
		render();
		// Keep the first revealed choice within reach even in a short sheet.
		const target = expanded ? rows[LIMIT] : more;
		if (expanded && !phone && more.matches(":focus-visible")) target?.focus();
		target?.scrollIntoView?.({ block: "nearest" });
	};
	// The menu library's item registry knows neither the extra action nor the
	// visual order. Walk only visible items; keep selection and Escape native.
	const arrows = (event: KeyboardEvent) => {
		if (
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)
		)
			return;
		const items = [
			...menu.querySelectorAll<HTMLElement>(
				'[role="menuitem"]:not([data-quangthai-older-thing]):not([aria-disabled="true"])',
			),
		];
		if (!items.length) return;
		const index = document.activeElement instanceof HTMLElement ? items.indexOf(document.activeElement) : -1;
		let next = index + 1;
		if (event.key === "Home") next = 0;
		if (event.key === "End") next = items.length - 1;
		if (event.key === "ArrowUp") next = Math.max(index, 0) - 1;
		event.preventDefault();
		event.stopPropagation();
		items.at(next % items.length)?.focus();
	};
	if (!phone) menu.addEventListener("keydown", arrows, true);
	return {
		update() {
			const entries = [...menu.querySelectorAll<HTMLElement>(THING)];
			// Pi creates things with UUIDv7. These sort by creation time, even after
			// a rename or a move. Preserve source order for unrecognised id formats.
			const first = entries[0];
			if (!first) return;
			const start = first.closest("li") ?? first;
			if (start.previousElementSibling !== word) start.before(word);
			const id = (row: HTMLElement) => row.dataset.codingAddThing ?? "";
			if (entries.every((row) => /^[0-9a-f]{8}-[0-9a-f]{4}-7/i.test(id(row))))
				entries.sort((a, b) => id(b).localeCompare(id(a)));
			rows = entries.map((e) => e.closest("li") ?? e);
			let cursor: HTMLElement = word;
			for (const row of rows) {
				if (cursor.nextElementSibling !== row) cursor.after(row);
				cursor = row;
			}
			word.textContent = rows.length > LIMIT ? `${heading} · ${rows.length}` : heading;
			render();
		},
		dispose() {
			menu.removeEventListener("keydown", arrows, true);
			word.remove();
			action.remove();
			for (const row of rows) row.removeAttribute("data-quangthai-older-thing");
		},
	};
}

export function NotOpenWord() {
	const { t } = useMessages(unopened);
	useLayoutEffect(() => {
		const active = new Map<HTMLElement, ReturnType<typeof choices>>();
		const place = () => {
			const menus = new Set(
				[...document.querySelectorAll<HTMLElement>(MENU)].filter((menu) => menu.querySelector(THING)),
			);
			for (const [menu, group] of active)
				if (!menus.has(menu)) {
					group.dispose();
					active.delete(menu);
				}
			for (const menu of menus) {
				const group = active.get(menu) ?? choices(menu, t("heading"), (n) => (n ? t("more", n) : t("less")));
				active.set(menu, group);
				group.update();
			}
		};
		place();
		const stop = watchFor(`${MENU}, ${THING}`, place);
		return () => {
			stop();
			for (const group of active.values()) group.dispose();
		};
	}, [t]);
	return null;
}
