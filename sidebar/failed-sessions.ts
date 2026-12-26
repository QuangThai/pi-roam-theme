// How many failed sessions each of the sidebar's groups holds, for its word to say while the group is folded
// (rail-groups.tsx). Read from the rows Pi draws, which a fold only hides, by the marks they have; the sessions of a
// folded project have no rows, so the project's own status names them (place-status.tsx).
//
// A stylesheet can't tell it: WebKit doesn't match `:has()` again when a mark is drawn into a row that stands already.

import { useEffect, useState } from "react";
import { watchFor } from "../page/watch.ts";

const ROOT = "[data-coding-places] > [data-coding-level] > ul >";
const ITEMS = {
	pinned: "[data-coding-pinned-item]",
	sessions: `${ROOT} [data-coding-item-of="session"]`,
	projects: `${ROOT} [data-coding-item-of="place"]`,
} as const;
const GROUP_ITEM = Object.values(ITEMS).join(", ");
export type Group = keyof typeof ITEMS;
export type Failed = Readonly<Record<Group, number>>;

const NONE: Failed = { pinned: 0, sessions: 0, projects: 0 };
/** What tells a row's own mark from the one a project shows for its sessions. */
const MARK = '[data-coding-status] > [data-session-mark="failed"]';
const NAMED = "data-quangthai-failed-sessions";
/** The rows still in sight while their group is folded: the open one, and those "Needs you" lists. */
const SHOWN = "[data-coding-row][data-active], [data-quangthai-needs-you-row] [data-coding-row]";

const rowOf = (element: Element) => element.closest("li")?.querySelector("[data-coding-row]") ?? undefined;
const idOf = (row: Element | undefined) => row?.getAttribute("data-coding-row") ?? "";

function read(affected: Set<string>): Failed {
	affected.clear();
	const statuses = document.querySelectorAll(`${MARK}, [${NAMED}]`);
	if (!statuses.length) return NONE;
	const shown = new Set([...document.querySelectorAll(SHOWN)].map(idOf));
	// Only the top-level group matters. A session inside a project's list belongs to Projects.
	const byGroup: Record<Group, Element[]> = { pinned: [], sessions: [], projects: [] };
	for (const status of statuses) {
		const item = status.parentElement?.closest(GROUP_ITEM);
		if (item?.hasAttribute("data-coding-pinned-item")) byGroup.pinned.push(status);
		else if (item?.getAttribute("data-coding-item-of") === "session") byGroup.sessions.push(status);
		else if (item) byGroup.projects.push(status);
	}
	const count = (group: Group, besides: ReadonlySet<string>) => {
		const failed = new Set<string>();
		for (const status of byGroup[group]) {
			if (status.matches(MARK)) {
				const id = idOf(rowOf(status));
				affected.add(id);
				failed.add(id);
			}
			if (status.hasAttribute(NAMED)) {
				const place = rowOf(status);
				affected.add(idOf(place));
				const folded = place?.parentElement?.querySelector('[data-coding-fold][aria-expanded="false"]');
				// The project open in the page keeps its row, and its row the status.
				if (folded && place?.hasAttribute("data-active")) continue;
				for (const session of status.getAttribute(NAMED)?.split(" ") ?? []) {
					affected.add(session);
					failed.add(session);
				}
			}
		}
		return [...failed].filter((session) => !besides.has(session)).length;
	};
	// A pinned session is Pinned's to tell, not its project's too.
	const pinned = new Set([...document.querySelectorAll(`${ITEMS.pinned} [data-coding-row]`)].map(idOf));
	const others = new Set([...shown, ...pinned]);
	return { pinned: count("pinned", shown), sessions: count("sessions", others), projects: count("projects", others) };
}

const same = (one: Failed, other: Failed) =>
	one.pinned === other.pinned && one.sessions === other.sessions && one.projects === other.projects;

export function useFailed(): Failed {
	const [failed, setFailed] = useState(NONE);
	useEffect(() => {
		// Switching between healthy sessions cannot change a count. Remember IDs, not rows:
		// a failed session may be active in another copy of the list, or hidden by its project.
		const affected = new Set<string>();
		const look = () => {
			const now = read(affected);
			setFailed((was) => (same(was, now) ? was : now));
		};
		look();
		const unwatch = watchFor(`[data-session-mark], [data-coding-row], [${NAMED}]`, look);
		// A mark may turn into another in its place, and another session open, with nothing coming or going.
		const turned = new MutationObserver((records) => {
			for (const { attributeName, target } of records) {
				if (attributeName === "data-active" && !(target instanceof Element && affected.has(idOf(target)))) continue;
				look();
				break;
			}
		});
		turned.observe(document.body, {
			subtree: true,
			attributes: true,
			attributeFilter: ["data-session-mark", "data-active", "data-coding-row", "data-coding-status", NAMED],
		});
		return () => {
			unwatch();
			turned.disconnect();
		};
	}, []);
	return failed;
}
