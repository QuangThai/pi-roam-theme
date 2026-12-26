// Sessions' names in the lists Pi draws, the sidebar and Search: the space missing after a file they start with, and in
// Search, where there is room for all 100 characters, the "…" of one Pi cut (cut-name.ts), drawn after it by
// styles/touches.css. The sidebar's rows are narrower and end in dots anyway.

import { useEffect } from "react";
import { watchWithin } from "../page/watch.ts";
import { apart, isCut } from "./cut-name.ts";

const ROWS = "[data-coding-row-name], [data-coding-archived-name]";
const LABEL = "[data-command-row] [data-command-label]";
const MENU = "[data-command-menu]";
const CUT = "data-quangthai-cut";

/** What Pi wrote where this wrote a space into it; Pi writes over it when the name changes, in the same text. */
const given = new Map<Text, { readonly was: string; readonly is: string }>();

/** The name in `element` as Pi gave it. */
export function givenName(element: Element): string {
	const text = element.firstChild;
	const kept = text instanceof Text ? given.get(text) : undefined;
	return kept !== undefined && kept.is === element.textContent ? kept.was : element.textContent;
}

function setApart(element: Element): void {
	const text = element.firstChild;
	// Only where the name is one piece of text: Pi may write into that, and take it away, as ever.
	if (!(text instanceof Text) || element.childNodes.length !== 1) return;
	const is = apart(text.data);
	if (is === text.data) return;
	given.set(text, { was: text.data, is });
	text.data = is;
}

export function CutNames() {
	useEffect(() => {
		const forget = () => {
			for (const text of given.keys()) if (!text.isConnected) given.delete(text);
		};
		const stopRows = watchWithin(
			"[data-coding-sidebar]",
			(sidebars) => {
				forget();
				for (const sidebar of sidebars) for (const name of sidebar.querySelectorAll(ROWS)) setApart(name);
			},
			(records) => {
				forget();
				// Switching sessions changes status marks and times beside otherwise untouched names.
				// Only a direct text edit, a change of children or an inserted subtree can change a name.
				for (const { target, addedNodes } of records) {
					const parent = target instanceof Element ? target : target.parentElement;
					if (!parent || !parent.isConnected || !parent.closest("[data-coding-sidebar]")) continue;
					if (parent.matches(ROWS)) setApart(parent);
					for (const node of addedNodes) {
						if (!(node instanceof Element) || node.parentElement !== parent) continue;
						if (node.matches(ROWS)) setApart(node);
						if (node.firstElementChild) for (const name of node.querySelectorAll(ROWS)) setApart(name);
					}
				}
			},
		);
		// A row keeps its place while what it names changes with each letter typed.
		const update = (label: Element) => {
			label.toggleAttribute(CUT, isCut(givenName(label)));
			setApart(label);
		};
		const scan = (menus: NodeListOf<Element>) => {
			// Search results can be replaced many times without any sidebar mutation.
			forget();
			for (const menu of menus) for (const label of menu.querySelectorAll(LABEL)) update(label);
		};
		const stopLabels = watchWithin(MENU, scan, (records) => {
			// A single edit can affect the containing title and newly inserted
			// labels. For a batch, scan once rather than walking overlapping rows.
			if (records.length !== 1) return scan(document.querySelectorAll(MENU));
			const { target, addedNodes, removedNodes } = records[0];
			if (removedNodes.length) forget();
			const parent = target instanceof Element ? target : target.parentElement;
			if (!parent?.isConnected || !parent.closest(MENU)) return;
			const label = parent.closest(LABEL);
			if (label) update(label);
			for (const node of addedNodes) {
				if (!(node instanceof Element) || node.parentElement !== parent) continue;
				if (node.matches(LABEL)) update(node);
				for (const title of node.querySelectorAll(LABEL)) update(title);
			}
		});
		return () => {
			stopRows();
			stopLabels();
			for (const label of document.querySelectorAll(`[${CUT}]`)) label.removeAttribute(CUT);
			for (const [text, { was, is }] of given) if (text.data === is) text.data = was;
			given.clear();
		};
	}, []);
	return null;
}
