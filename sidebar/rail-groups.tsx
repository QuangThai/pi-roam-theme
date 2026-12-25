// The words over the sidebar's groups (Pinned, the sessions of no project, the projects), each a button that folds its
// group; which ones are folded is kept per person on this device. The tree is Pi's and knows best which rows it shows, so
// a word stands in the first row of its group, before what Pi draws there, and moves along when another row comes first.
// Pinned has none, and is not drawn, while the first group (needs-you.tsx) shows all it holds.
// Folded, it says how many failed sessions it hides (failed-sessions.ts). What a fold hides, and that the open session
// stays in sight, is in styles/rail-groups.css.

import { bool } from "@earendil-works/pi-roam/v1";
import { messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import { KeyboardArrowDownIcon, plugin, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { SessionMark } from "@earendil-works/pi-roam/v1/web/sessions";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { type Group, useFailed } from "./failed-sessions.ts";
import { useListed } from "./waiting-sessions.ts";

const Folded = plugin("quangthai.theme").pageSlot<boolean>("sidebar-group", {
	initial: false,
	stored: { version: 1, schema: bool() },
});

const ROOT = "[data-coding-places] > [data-coding-level] > ul >";
/** Where each group's word goes: a session the first group shows (needs-you.tsx) is not drawn here, nor would its word. */
const PLACES = {
	pinned: '[data-coding-pinned] > [role="group"]',
	sessions: `${ROOT} [data-coding-item-of="session"]:not(:has([data-quangthai-listed]))`,
	projects: `${ROOT} [data-coding-item-of="place"]`,
} as const satisfies Record<Group, string>;
/** On the page's root while a group is folded, for styles/rail-groups.css. */
const FOLDED = {
	pinned: "data-quangthai-folded-pinned",
	sessions: "data-quangthai-folded-sessions",
	projects: "data-quangthai-folded-projects",
} as const satisfies Record<Group, string>;
const GROUPS = Object.keys(PLACES) as Group[];

export function RailGroups() {
	const listed = useListed();
	const failed = useFailed();
	const [boxes, setBoxes] = useState<ReadonlyMap<Group, HTMLElement>>();
	useLayoutEffect(() => {
		const made = new Map(
			GROUPS.map((group) => {
				const box = document.createElement("span");
				box.dataset.quangthaiGroup = group;
				return [group, box];
			}),
		);
		setBoxes(made);
		return () => {
			for (const box of made.values()) box.remove();
		};
	}, []);
	useLayoutEffect(() => {
		if (boxes === undefined) return;
		const place = () => {
			for (const [group, box] of boxes) {
				const at = document.querySelector(PLACES[group]);
				const rows = group === "pinned" ? [...(at?.querySelectorAll("li") ?? [])] : [];
				const elsewhere =
					rows.length > 0 &&
					rows.every((row) =>
						listed.has(row.querySelector("[data-coding-row]")?.getAttribute("data-coding-row") ?? ""),
					);
				if (at === null || elsewhere) box.remove();
				else if (box.parentElement !== at) {
					const focused = box.contains(document.activeElement);
					at.prepend(box);
					if (focused) box.querySelector("button")?.focus({ preventScroll: true });
				}
			}
		};
		place();
		return watchFor("[data-coding-item-of], [data-coding-pinned], [data-coding-pinned-item]", place);
	}, [boxes, listed]);
	return boxes === undefined
		? null
		: [...boxes].map(([group, box]) => createPortal(<Fold failed={failed[group]} group={group} />, box, group));
}

function Fold({ group, failed }: { readonly group: Group; readonly failed: number }) {
	const { t } = useMessages(messages);
	const pinned = useMessages(codingMessages).t("pinned");
	const [folded, setFolded] = usePageSlot(Folded, group);
	// On the root: with `:has()` on each list, every change in the sidebar had all of its styles worked out again.
	useLayoutEffect(() => {
		const root = document.documentElement;
		root.toggleAttribute(FOLDED[group], folded);
		return () => root.removeAttribute(FOLDED[group]);
	}, [folded, group]);
	return (
		<button aria-expanded={!folded} onClick={() => setFolded(!folded)} type="button">
			<span>{group === "pinned" ? pinned : t(group)}</span>
			{folded && failed > 0 ? (
				<span data-quangthai-group-failed="">
					<SessionMark status="failed" />
					{failed > 1 ? <span>{failed}</span> : null}
				</span>
			) : null}
			<KeyboardArrowDownIcon />
		</button>
	);
}
