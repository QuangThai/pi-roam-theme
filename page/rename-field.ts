// "Rename session" and "Rename project" in the command menu start with the name there is, all of it selected: Pi has an
// empty field that says "Search…" and the old name under it. The name is read from that line, Pi's own words around it.

import { useMessages, useMessageText } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent } from "react";
import { messages } from "../messages.ts";
import { watchFor } from "./watch.ts";

const MENU = "[data-command-menu]";
const PAGES = [
	{ namespace: "pi.sessions", key: "renameSession" },
	{ namespace: "pi.coding", key: "renameProject" },
] as const;
/** Stands for the name in Pi's sentence, to find what is before and after it. */
const HERE = "\uE000";

export function RenameField() {
	const text = useMessageText();
	const { t } = useMessages(messages);
	const look = useEffectEvent((filled: WeakSet<Element>) => {
		const menu = document.querySelector(MENU);
		const field = menu?.querySelector<HTMLInputElement>('input[role="combobox"]');
		const chip = menu?.querySelector('[data-command-chip="page"]')?.textContent;
		const line = menu?.querySelector("[data-command-group] > :first-child")?.textContent;
		if (!field || !chip || !line || filled.has(field)) return;
		if (!PAGES.some((page) => text({ ...page, params: [] }).replace(/…$/, "") === chip)) return;
		const [before = "", after = ""] = text({ namespace: "pi.sessions", key: "renameNamed", params: [HERE] }).split(
			HERE,
		);
		if (!line.startsWith(before) || !line.endsWith(after)) return;
		filled.add(field);
		field.placeholder = t("newName");
		if (field.value !== "") return;
		type(field, line.slice(before.length, line.length - after.length));
		field.select();
	});
	useEffect(() => {
		const filled = new WeakSet<Element>();
		look(filled);
		return watchFor("[data-command-group], [data-command-chip]", () => look(filled));
	}, []);
	return null;
}

/** Writes `value` into `field` as typing does: React hears of a value only from an input event. */
function type(field: HTMLInputElement, value: string): void {
	Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, value);
	field.dispatchEvent(new InputEvent("input", { bubbles: true, data: value, inputType: "insertText" }));
}
