// Filter the open tree in place. Files keeps its native rows, context menus and expansion state.
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import styles from "./file-menu.module.css";

const TREE = "[data-files-path] > [data-files-rows][data-files-drop]";
const ENTRY = '[role="treeitem"][data-files-entry]';
export function FileFilter() {
	const [places, setPlaces] = useState<readonly HTMLElement[]>([]);
	useLayoutEffect(() => {
		const mounts = new Map<HTMLElement, HTMLElement>();
		const find = () => {
			for (const [tree, mount] of mounts)
				if (!tree.isConnected) {
					mount.remove();
					mounts.delete(tree);
				}
			for (const tree of document.querySelectorAll<HTMLElement>(TREE)) {
				if (mounts.has(tree)) continue;
				const mount = document.createElement("div");
				tree.before(mount);
				mounts.set(tree, mount);
			}
			setPlaces([...mounts.values()]);
		};
		find();
		const stop = watchFor("[data-files-drop]", find);
		return () => {
			stop();
			for (const mount of mounts.values()) mount.remove();
		};
	}, []);
	return places.map((mount) => createPortal(<Filter mount={mount} />, mount));
}

function Filter({ mount }: { mount: HTMLElement }) {
	const { t } = useMessages(messages);
	const [query, setQuery] = useState("");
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
		const word = query.trim().toLowerCase().replaceAll("\\", "/");
		if (!word) {
			setCount(0);
			return;
		}
		const entries = () => Array.from(tree.querySelectorAll<HTMLElement>(ENTRY));
		const reset = () => setQuery("");
		// Ancestors keep the result in context. They are not themselves keyboard hits.
		let hits: HTMLElement[] = [];
		const apply = () => {
			const rows = entries();
			const parents: HTMLElement[] = [];
			const visible = new Set<HTMLElement>();
			hits = [];
			for (const row of rows) {
				parents.length = Math.max(0, Number(row.getAttribute("aria-level") || 1) - 1);
				const name = row.dataset.filesEntry ?? "";
				const haystack = word.includes("/")
					? [...parents.map((parent) => parent.dataset.filesEntry), name].join("/")
					: name;
				if (haystack.toLowerCase().includes(word)) {
					hits.push(row);
					visible.add(row);
					for (const parent of parents) visible.add(parent);
				}
				parents.push(row);
			}
			for (const row of rows) row.toggleAttribute("data-quangthai-filtered", !visible.has(row));
			setCount(hits.length);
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
			if (!["Enter", "ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
			const rows = hits;
			if (event.key === "Enter" && mount.contains(from)) {
				event.preventDefault();
				event.stopPropagation();
				if (!event.repeat) rows[0]?.click();
				return;
			}
			if (event.key === "Enter") return;
			if (mount.contains(from) && !event.key.startsWith("Arrow")) return;
			event.preventDefault();
			event.stopPropagation();
			const at = rows.indexOf(from);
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
		const changed = new MutationObserver(apply);
		changed.observe(tree, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-files-entry", "aria-level"],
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
			{query.trim() && !count && <output className={styles.empty}>{t("noFiles")}</output>}
		</>
	);
}
