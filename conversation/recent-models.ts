// The models last used, first in the picker's list: Pi lists every one a provider offers by name, some forty, and those
// one goes back to are far apart. Its own rows stay as they are, all of them; those here are copies, and a press on one
// is a press on Pi's. Where one provider offers them all, its name is over the list and not on each row too
// (styles/chat.css).

import { arr, str } from "@earendil-works/pi-roam/v1";
import { plugin, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent } from "react";
import { messages } from "../messages.ts";
import { watchWithin } from "../page/watch.ts";
import { usedLast } from "./used-last.ts";

const Used = plugin("quangthai.theme").pageSlot<readonly string[]>("recent-models", {
	initial: [],
	stored: { version: 1, schema: arr(str()) },
});

const SEARCH = "input[data-providers-search]";
const TOOLS = "[data-quangthai-model-search]";
const positions = new WeakMap<Element, number>();
const LIST = "[data-providers-models]";
const RECENT = "data-quangthai-recent";
const ONE = "data-quangthai-one-provider";
/** A model of Pi's own, not a copy. */
const ROW = `[data-providers-model]:not([${RECENT}] *)`;
/** A list one sees whole needs none first. */
const MANY = 10;

/** Which model `row` is: two providers may offer one, and a row found by a search says its provider by name alone. */
function keyOf(row: HTMLElement): string {
	// Pi puts the provider first, before the selection indicator.
	const first = row.firstElementChild;
	const provider = first?.tagName === "SPAN" ? first : row.querySelector(":scope > span");
	return `${provider?.textContent ?? ""}\n${row.getAttribute("data-providers-model")}`;
}

/** The model in use as a list opened: a search leaves its row out. */
const inUse = new WeakMap<Element, string>();

export function RecentModels() {
	const { t } = useMessages(messages);
	const [used, setUsed] = usePageSlot(Used);
	const fill = useEffectEvent((lists: NodeListOf<Element>) => {
		for (const list of lists) {
			fillList(list, used, t("recentModels"));
			searchTools(list, t("clearSearch"));
		}
	});
	const picked = useEffectEvent((key: string, before: string | undefined) =>
		setUsed((last) => usedLast(last, key, before)),
	);
	useEffect(() => {
		const stop = watchWithin(LIST, (lists) => fill(lists));
		const clearSearch = (event: KeyboardEvent) => {
			if (
				event.defaultPrevented ||
				event.isComposing ||
				event.key !== "Escape" ||
				event.ctrlKey ||
				event.metaKey ||
				event.altKey ||
				event.shiftKey
			)
				return;
			const target = event.target;
			if (!(target instanceof Element) || !target.closest(`${SEARCH},${TOOLS}`)) return;
			const field = target.closest(LIST)?.querySelector<HTMLInputElement>(SEARCH);
			if (!field?.value) return;
			event.preventDefault();
			event.stopPropagation();
			clear(field);
		};
		window.addEventListener("keydown", clearSearch, true);
		const press = ({ target }: Event) => {
			const row = target instanceof Element ? target.closest<HTMLElement>(ROW) : null;
			const list = row?.closest(LIST);
			if (!row || !list) return;
			picked(keyOf(row), inUse.get(list));
		};
		// Enter on a row is a press on it too.
		document.addEventListener("click", press, true);
		return () => {
			stop();
			window.removeEventListener("keydown", clearSearch, true);
			for (const field of document.querySelectorAll(`${LIST} ${SEARCH}`)) {
				field.removeEventListener("input", remember, true);
			}
			for (const tools of document.querySelectorAll(TOOLS)) tools.remove();
			document.removeEventListener("click", press, true);
			for (const recent of document.querySelectorAll(`[${RECENT}]`)) recent.remove();
			for (const list of document.querySelectorAll(`[${ONE}]`)) list.removeAttribute(ONE);
		};
	}, []);
	return null;
}

function fillList(list: Element, used: readonly string[], title: string): void {
	const box = list.querySelector('[role="listbox"]');
	const groups = list.querySelectorAll("[data-providers-group]");
	const shown = list.querySelector<HTMLElement>(`[${RECENT}]`);
	// While searching there are no groups: what was typed says what is looked for.
	if (box === null || groups.length === 0) {
		if (shown) shown.hidden = true;
		return;
	}
	list.toggleAttribute(ONE, groups.length === 1);
	if (shown) {
		if (shown.hidden) {
			shown.hidden = false;
			restore(box, positions.get(list) ?? 0);
		}
		return;
	}
	const rows = new Map<string, HTMLElement>();
	// No recent group exists yet, so every model here is an original.
	const models = list.querySelectorAll<HTMLElement>("[data-providers-model]");
	for (let i = 0; i < models.length; i++) {
		const row = models[i];
		rows.set(keyOf(row), row);
	}
	let now: string | undefined;
	for (const [key, row] of rows) {
		if (row.getAttribute("aria-selected") === "true") {
			now = key;
			break;
		}
	}
	if (now !== undefined) inUse.set(list, now);
	const recent = usedLast(used, now).filter((key) => rows.has(key));
	if (rows.size < MANY || recent.length === 0) return;
	const first = document.createElement("div");
	first.setAttribute(RECENT, "");
	// Pointer shortcuts are mirrors, not additional choices in Pi's keyboard list.
	first.setAttribute("aria-hidden", "true");
	first.setAttribute("role", "group");
	first.setAttribute("aria-label", title);
	first.className = groups[0]?.className ?? "";
	const label = groups[0]?.querySelector(":scope > :not([role])")?.cloneNode() as HTMLElement | undefined;
	if (label) {
		label.removeAttribute("id");
		label.textContent = title;
		first.append(label);
	}
	for (const key of recent) {
		const row = rows.get(key);
		if (row === undefined) continue;
		const copy = row.cloneNode(true) as HTMLElement;
		for (const name of ["id", "data-highlighted", "aria-selected", "role", "tabindex"]) copy.removeAttribute(name);
		copy.addEventListener("click", () => own(list, key)?.click());
		first.append(copy);
	}
	box.prepend(first);
	// Pi scrolls to the model in use, which is the first here.
	restore(box, positions.get(list) ?? 0);
}

function restore(box: Element, top: number) {
	box.scrollTop = top;
	// Pi may scroll the active option into view a frame after an empty result set.

	requestAnimationFrame(() =>
		requestAnimationFrame(() => {
			if (box.isConnected && box.querySelector("[data-providers-group]")) box.scrollTop = top;
		}),
	);
}

// React tracks input.value. Use the native setter and tell Pi about the edit.
function clear(field: HTMLInputElement) {
	field.focus({ preventScroll: true });
	Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, "");
	field.dispatchEvent(new window.InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
}

// Capture the first edit before Pi replaces its rows, including paste and IME input.
function remember({ target }: Event) {
	if (!(target instanceof HTMLInputElement)) return;
	const tools = target.parentElement?.querySelector<HTMLElement>(TOOLS);
	if (!tools) return;
	if (tools.hidden && target.value) {
		const list = target.closest(LIST);
		if (list) positions.set(list, list.querySelector('[role="listbox"]')?.scrollTop ?? 0);
	}
	tools.hidden = !target.value;
}

function searchTools(list: Element, label: string) {
	const field = list.querySelector<HTMLInputElement>(SEARCH);
	if (!field?.parentElement) return;
	let tools = field.parentElement.querySelector<HTMLElement>(TOOLS);
	if (!tools) {
		tools = document.createElement("span");
		tools.dataset.quangthaiModelSearch = "";
		const count = document.createElement("output");
		const button = document.createElement("button");
		button.type = "button";
		button.setAttribute("aria-label", label);
		button.title = label;
		button.addEventListener("mousedown", (event) => event.preventDefault());
		button.addEventListener("click", () => clear(field));
		tools.append(count, button);
		field.after(tools);
		field.addEventListener("input", remember, true);
	}
	tools.hidden = !field.value;
	const count = tools.querySelector("output");
	if (count) {
		const text = field.value.trim() ? String(list.querySelectorAll(ROW).length) : "";
		if (count.textContent !== text) count.textContent = text;
	}
}

/** Pi's row of model `key`, as it is now. */
function own(list: Element, key: string): HTMLElement | undefined {
	// Search the live list because clearing the filter replaces Pi's original rows.
	// A composite key with extra line breaks cannot be split unambiguously.
	const parts = key.split("\n");
	const selector =
		parts.length === 2 && !parts[1].includes("\0")
			? `[data-providers-model="${CSS.escape(parts[1])}"]:not([${RECENT}] *)`
			: ROW;
	const models = list.querySelectorAll<HTMLElement>(selector);
	for (let i = 0; i < models.length; i++) {
		const row = models[i];
		if (keyOf(row) === key) return row;
	}
	return undefined;
}
