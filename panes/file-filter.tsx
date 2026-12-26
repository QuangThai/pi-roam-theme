// Filter the open tree in place. Files keeps its native rows, context menus and expansion state.
import { useKeyMatch, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { FindInFile } from "./file-find.tsx";
import styles from "./file-menu.module.css";
import { fileQuery } from "./file-query.ts";

const TREE = "[data-files-path] > [data-files-rows][data-files-drop]";
const ENTRY = '[role="treeitem"][data-files-entry]';

function hasElement(nodes: NodeList): boolean {
	for (const node of nodes) if (node instanceof Element) return true;
	return false;
}

type Place = { mount: HTMLElement; key: string };
export function FileFilter() {
	const [places, setPlaces] = useState<readonly Place[]>([]);
	useLayoutEffect(() => {
		const mounts = new Map<HTMLElement, Place>();
		let next = 0;
		const find = () => {
			for (const [tree, { mount }] of mounts)
				if (!tree.isConnected) {
					mount.remove();
					mounts.delete(tree);
				}
			for (const tree of document.querySelectorAll<HTMLElement>(TREE)) {
				if (mounts.has(tree)) continue;
				const mount = document.createElement("div");
				tree.before(mount);
				mounts.set(tree, { mount, key: String(next++) });
			}
			setPlaces([...mounts.values()]);
		};
		find();
		const stop = watchFor("[data-files-drop]", find);
		return () => {
			stop();
			for (const { mount } of mounts.values()) mount.remove();
		};
	}, []);
	// Closing an earlier split must not remount the other filters and discard their queries.
	return places.map(({ mount, key }) => createPortal(<Filter mount={mount} />, mount, key));
}

function Filter({ mount }: { mount: HTMLElement }) {
	const { t } = useMessages(messages);
	const matches = useKeyMatch(FindInFile);
	useLayoutEffect(() => {
		const pane = mount.parentElement;
		if (!pane) return;
		const find = (event: KeyboardEvent) => {
			if (event.defaultPrevented || event.isComposing || !matches(event)) return;
			const target = event.target;
			if (!(target instanceof Element) || (!mount.contains(target) && !mount.nextElementSibling?.contains(target)))
				return;
			event.preventDefault();
			event.stopPropagation();
			const field = mount.querySelector("input");
			field?.focus();
			field?.select();
		};
		pane.addEventListener("keydown", find, true);
		return () => pane.removeEventListener("keydown", find, true);
	}, [mount, matches]);
	const [query, setQuery] = useState("");
	const [suggestion, suggest] = useState("");
	const [count, setCount] = useState(0);
	// Keep the previous visibility through edits. Clear only when leaving this tree or ending the filter.
	const active = query.trim() !== "";
	useLayoutEffect(() => {
		const tree = mount.nextElementSibling;
		if (!tree || !active) return;
		return () => {
			for (const row of tree.querySelectorAll("[data-quangthai-filtered]"))
				row.removeAttribute("data-quangthai-filtered");
		};
	}, [mount, active]);
	useLayoutEffect(() => {
		const tree = mount.nextElementSibling;
		const pane = mount.parentElement;
		if (!tree || !pane) return;
		if (!query.trim()) {
			setCount(0);
			suggest("");
			return;
		}
		const match = fileQuery(query, pane.dataset.filesPath ?? "");
		const reset = () => setQuery("");
		// Ancestors keep the result in context. They are not themselves keyboard hits.
		let hits: HTMLElement[] = [];
		let preferred: HTMLElement | undefined;
		let children = new Map<HTMLElement, HTMLElement>();
		const apply = () => {
			const rows = tree.querySelectorAll<HTMLElement>(ENTRY);
			const parents: { row: HTMLElement; path: string; inside: boolean }[] = [];
			const visible = new Set<HTMLElement>();
			hits = [];
			children = new Map();
			let folder: HTMLElement | undefined;
			let exact: HTMLElement | undefined;
			for (const row of rows) {
				const level = Number(row.getAttribute("aria-level")) || 1;
				while (parents.length >= level && parents.length) parents.pop();
				const parent = parents.at(-1);
				const name = row.dataset.filesEntry ?? "";
				const path = parent ? `${parent.path}/${name}` : name;
				const result = match(name, path, row.getAttribute("aria-expanded") === "false");
				if (result === "expand") folder = row;
				if (result === "exact") exact ??= row;
				const inside = parent?.inside || result === "exact";
				if (inside || result) {
					if (result !== "expand") hits.push(row);
					let child = row;
					for (let i = parents.length - 1; i >= 0; i--) {
						const ancestor = parents[i];
						if (!ancestor || children.has(ancestor.row)) break;
						children.set(ancestor.row, child);
						child = ancestor.row;
					}
					visible.add(row);
					for (const ancestor of parents) visible.add(ancestor.row);
				}
				parents.push({ row, path, inside });
			}
			for (const row of rows) row.toggleAttribute("data-quangthai-filtered", !visible.has(row));
			setCount(hits.length);
			suggest(!hits.length && folder ? (folder.dataset.filesEntry ?? "") : "");
			if (!hits.length && folder) hits.push(folder);
			preferred = exact ?? hits[0];
		};
		const keys = (event: KeyboardEvent) => {
			if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
			const from = event.target;
			if (!(from instanceof HTMLElement) || (!mount.contains(from) && !from.matches(ENTRY))) return;
			if (event.key === "Escape") {
				event.preventDefault();
				event.stopPropagation();
				reset();
				mount.querySelector("input")?.focus();
				return;
			}
			if (event.shiftKey) return;
			// Pi keeps one treeitem in the tab order. Filtering can hide it.
			if (event.key === "Tab" && mount.contains(from) && preferred && !hits.some((row) => row.tabIndex === 0)) {
				event.preventDefault();
				event.stopPropagation();
				preferred.focus();
				return;
			}
			if (
				(event.key === "ArrowRight" || event.key === "ArrowLeft") &&
				from.getAttribute("aria-expanded") === "true" &&
				event.key === (getComputedStyle(from).direction === "rtl" ? "ArrowLeft" : "ArrowRight")
			) {
				// Pi's first child may be hidden by this filter.
				children.get(from)?.focus();
				event.preventDefault();
				event.stopPropagation();
				return;
			}
			if (!["Enter", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
			const rows = hits;
			if (event.key === "Enter" && mount.contains(from)) {
				event.preventDefault();
				event.stopPropagation();
				if (!event.repeat) preferred?.click();
				return;
			}
			if (event.key === "Enter") return;
			if (mount.contains(from) && !event.key.startsWith("Arrow")) return;
			event.preventDefault();
			event.stopPropagation();
			const at = rows.indexOf(from);
			if (at < 0 && !mount.contains(from) && event.key.startsWith("Arrow")) {
				const down = event.key === "ArrowDown";
				const next = down
					? rows.find((row) => from.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING)
					: rows.findLast((row) => from.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING);
				if (next) next.focus();
				else if (!down) mount.querySelector("input")?.focus();
				return;
			}
			const next =
				event.key === "Home"
					? 0
					: event.key === "End"
						? rows.length - 1
						: event.key === "ArrowDown"
							? at + 1
							: at === -1
								? rows.length - 1
								: at - 1;
			if (!rows.length) return;
			if (next < 0) mount.querySelector("input")?.focus();
			else rows[next]?.focus();
		};
		// Upload progress and status labels can replace text repeatedly. Filtering
		// reads row attributes and tree order, never the text displayed in a row.
		const changed = new MutationObserver((records) => {
			if (
				records.some(
					({ type, addedNodes, removedNodes }) =>
						type === "attributes" || hasElement(addedNodes) || hasElement(removedNodes),
				)
			)
				apply();
		});
		changed.observe(tree, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-files-entry", "aria-level", "aria-expanded"],
		});
		const moved = new MutationObserver(reset);
		moved.observe(pane, { attributes: true, attributeFilter: ["data-files-path"] });
		pane.addEventListener("keydown", keys, true);
		apply();
		return () => {
			changed.disconnect();
			moved.disconnect();
			pane.removeEventListener("keydown", keys, true);
		};
	}, [query, mount]);
	return (
		<>
			<div className={styles.search}>
				<input
					className={styles.filter}
					type="search"
					aria-label={t("filterFiles")}
					placeholder={t("filterFiles")}
					value={query}
					onChange={(event) => setQuery(event.currentTarget.value)}
				/>
				{query.trim() && count > 0 && <output className={styles.count}>{count}</output>}
			</div>
			{query.trim() && !count && (
				<output className={styles.empty}>{suggestion ? t("expandFolder", suggestion) : t("noFiles")}</output>
			)}
		</>
	);
}
