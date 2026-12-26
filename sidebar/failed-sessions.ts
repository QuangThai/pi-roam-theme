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

function read(): Failed {
	if (!document.querySelector(`${MARK}, [${NAMED}]`)) return NONE;
	const shown = new Set([...document.querySelectorAll(SHOWN)].map(idOf));
	const count = (group: Group, besides: ReadonlySet<string>) => {
		const failed = new Set<string>();
		for (const item of document.querySelectorAll(ITEMS[group])) {
			for (const mark of item.querySelectorAll(MARK)) failed.add(idOf(rowOf(mark)));
			for (const status of item.querySelectorAll(`[${NAMED}]`)) {
				const place = rowOf(status);
				const folded = place?.parentElement?.querySelector('[data-coding-fold][aria-expanded="false"]');
				// The project open in the page keeps its row, and its row the status.
				if (folded && place?.hasAttribute("data-active")) continue;
				for (const session of status.getAttribute(NAMED)?.split(" ") ?? []) failed.add(session);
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
		const look = () =>
			setFailed((was) => {
				const now = read();
				return same(was, now) ? was : now;
			});
		look();
		const unwatch = watchFor(`[data-session-mark], [data-coding-row], [${NAMED}]`, look);
		// A mark may turn into another in its place, and another session open, with nothing coming or going.
		const turned = new MutationObserver((records) => {
			for (const { attributeName, target } of records) {
				if (
					attributeName === "data-active" &&
					!(target instanceof Element && target.hasAttribute("data-coding-row"))
				)
					continue;
				look();
				break;
			}
		});
		turned.observe(document.body, {
			subtree: true,
			attributes: true,
			attributeFilter: ["data-session-mark", "data-active", NAMED],
		});
		return () => {
			unwatch();
			turned.disconnect();
		};
	}, []);
	return failed;
}
