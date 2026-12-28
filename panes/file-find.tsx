// Only index an open search. Ranges cross syntax tokens without changing the source or the selection.
import { IconButton } from "@earendil-works/elanor-react";
import {
	CloseIcon,
	type Command,
	KeyboardArrowDownIcon,
	SearchIcon,
	useCommandKeys,
	useKeyMatch,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { highlightSheet } from "../page/highlight-sheet.ts";
import { Tip } from "../page/tip.tsx";
import { themePlugin } from "../plugin.ts";
import styles from "./file-menu.module.css";
import { findPattern } from "./find-pattern.ts";

export const FindInFile: Command = {
	id: themePlugin.id("find-in-file"),
	title: messages.message("findInFile"),
	icon: SearchIcon,
	keys: ["mod+f"],
};
const MATCH = "quangthai-file-hit";
const CURRENT = "quangthai-file-current";
const showMatches = highlightSheet(`
[data-files-text]::highlight(${MATCH}), [data-files-text] *::highlight(${MATCH}) {
	background-color: color-mix(in srgb, var(--th-accent) 24%, transparent);
}
[data-files-text]::highlight(${CURRENT}), [data-files-text] *::highlight(${CURRENT}) {
	background-color: var(--th-accent);
	color: var(--th-on-accent);
}`);

type SearchState = { open: boolean; query: string; exact: boolean; index: number };
const fresh: SearchState = { open: false, query: "", exact: false, index: 0 };
// Pi detaches file views on tab changes. Keep only the small search state for the lifetime of its tab.
const searches = new WeakMap<Element, SearchState>();
export function tabOf(body: HTMLElement) {
	const pane = body.closest<HTMLElement>("[data-pane-body]")?.dataset.pane;
	if (!pane) return body;
	const group = body.closest("[data-pane-group]");
	return group?.querySelector(`[data-pane-tab="${CSS.escape(pane)}"]`) ?? body;
}

export function FileFind({ body }: { body: HTMLElement }) {
	const { t } = useMessages(messages);
	const matches = useKeyMatch(FindInFile);
	const shortcut = useCommandKeys(FindInFile);
	const [tab] = useState(() => tabOf(body));
	const [state, setState] = useState(() => searches.get(tab) ?? fresh);
	const { open } = state;
	const change = useCallback((patch: Partial<SearchState>) => setState((previous) => ({ ...previous, ...patch })), []);
	const input = useRef<HTMLInputElement>(null);
	const focus = useRef(false);
	useLayoutEffect(() => {
		searches.set(tab, state);
		if (!focus.current) return;
		focus.current = false;
		input.current?.focus({ preventScroll: true });
		input.current?.select();
	}, [state, tab]);
	const show = useCallback(() => {
		const selected = document.getSelection();
		if (selected && !selected.isCollapsed && selected.rangeCount === 1) {
			const range = selected.getRangeAt(0);
			const text = body.querySelector(":scope > :not([hidden]) [data-files-text]");
			if (text?.contains(range.commonAncestorContainer)) {
				const word = selected.toString();
				if (word.length <= 256 && word.trim() && !/[\r\n]/.test(word)) {
					change({ query: word, index: 0 });
				}
			}
		}
		focus.current = true;
		change({ open: true });
	}, [body, change]);
	const trigger = useRef<HTMLButtonElement>(null);
	// Clicking back into the file must not hand F3 to the browser. Only
	// resume an existing query, and leave other controls and panes alone.
	const readKey = useEffectEvent((event: KeyboardEvent) => {
		if (event.target !== body && event.target !== trigger.current) return;
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		if (event.key === "Escape" && open && !event.shiftKey) {
			change({ open: false });
		} else if (event.key === "F3" && state.query) {
			change({ open: true, index: state.index + (event.shiftKey ? -1 : 1) });
		} else return;
		event.preventDefault();
		event.stopPropagation();
	});
	const sheet = body.parentElement;
	useEffect(() => {
		if (!sheet || typeof Highlight === "undefined" || !("highlights" in CSS)) return;
		// Give pointer readers the same local shortcut as keyboard readers. Leave text selection intact.
		const activate = (event: MouseEvent) => {
			if (
				event.target instanceof Element &&
				event.target.closest("[data-files-text]") &&
				document.getSelection()?.isCollapsed
			)
				body.focus({ preventScroll: true });
		};
		const prior = body.getAttribute("tabindex");
		if (prior === null) body.tabIndex = 0;
		body.addEventListener("click", activate);
		const handle = (event: KeyboardEvent) => {
			if (event.defaultPrevented || event.isComposing) return;
			if (!matches(event)) return readKey(event);
			event.preventDefault();
			show();
		};
		sheet.addEventListener("keydown", handle);
		return () => {
			sheet.removeEventListener("keydown", handle);
			body.removeEventListener("click", activate);
			if (prior === null) body.removeAttribute("tabindex");
		};
	}, [sheet, body, matches, show]);
	if (!sheet || typeof Highlight === "undefined" || !("highlights" in CSS)) return null;
	const close = () => {
		change({ open: false });
		trigger.current?.focus({ preventScroll: true });
	};
	return (
		<>
			<Tip says={shortcut ? `${t("findInFile")} (${shortcut})` : t("findInFile")}>
				<IconButton
					ref={trigger}
					aria-label={t("findInFile")}
					aria-expanded={open}
					density="compact"
					hierarchy="tertiary"
					onClick={() => (open ? close() : show())}
				>
					<SearchIcon />
				</IconButton>
			</Tip>
			{open && createPortal(<Search body={body} input={input} close={close} state={state} change={change} />, sheet)}
		</>
	);
}

function wrapped(index: number, length: number) {
	return length ? ((index % length) + length) % length : 0;
}

function Search({
	body,
	input,
	close,
	state,
	change,
}: {
	state: SearchState;
	change: (patch: Partial<SearchState>) => void;
	body: HTMLElement;
	input: React.RefObject<HTMLInputElement | null>;
	close: () => void;
}) {
	const { t } = useMessages(messages);

	const { query, exact, index } = state;
	const [hits, replace] = useState(empty);
	useLayoutEffect(showMatches, []);
	// F3 can resume a closed search before its matches have been indexed.
	const current = wrapped(index, hits.length);
	const step = (by: number) => {
		if (hits.length) change({ index: index + by });
	};
	useLayoutEffect(() => {
		if (!query) {
			replace(empty);
			return;
		}
		const update = () => {
			const text = body.querySelector<HTMLElement>(":scope > :not([hidden]) [data-files-text]");
			replace(text ? ranges(text, query, exact) : empty);
		};
		update();
		// Pi can replace the entire pre, or swap the visible viewer without changing its text.
		const observer = new MutationObserver((records) => {
			if (
				records.some(
					(record) =>
						record.type === "attributes" ||
						record.type === "childList" ||
						record.target.parentElement?.closest("[data-files-text]"),
				)
			)
				update();
		});
		observer.observe(body, { childList: true, subtree: true, characterData: true, attributeFilter: ["hidden"] });
		return () => observer.disconnect();
	}, [body, query, exact]);
	// Advance in blocks so stepping to the next result rarely redraws the other marks.
	const from = Math.max(0, Math.min(hits.length - 500, Math.floor(current / 100) * 100 - 200));
	useLayoutEffect(() => {
		const preview: Range[] = [];
		for (let i = from; i < Math.min(hits.length, from + 500); i++) {
			const range = hits.at(i);
			if (range) preview.push(range);
		}
		return paint(MATCH, preview);
	}, [from, hits]);
	useLayoutEffect(() => {
		// Revisit a lone match even after the reader has scrolled away.
		const range = hits.at(wrapped(index, hits.length));
		if (!range) return;
		const clear = paint(CURRENT, [range]);
		const text = body.querySelector<HTMLElement>(":scope > :not([hidden]) [data-files-text]");
		if (text && range.getBoundingClientRect) {
			const match = range.getBoundingClientRect();
			const view = body.getBoundingClientRect();
			const line = text.getBoundingClientRect();
			if (match.top < view.top || match.bottom > view.bottom)
				body.scrollTop += match.top - view.top - view.height / 2;
			if (match.left < line.left || match.right > line.right)
				text.scrollLeft += match.left - line.left - line.width / 3;
		}
		return clear;
	}, [body, hits, index]);
	return (
		// biome-ignore lint/a11y/useSemanticElements: Pi’s test DOM does not recognize the search element.
		<div
			role="search"
			className={styles.find}
			aria-label={t("findInFile")}
			onKeyDown={(event) => {
				if (
					event.defaultPrevented ||
					event.nativeEvent.isComposing ||
					event.ctrlKey ||
					event.metaKey ||
					event.altKey
				)
					return;
				if (event.key === "Escape" || event.key === "Enter" || event.key === "F3") {
					if (event.key === "Enter" && event.target !== input.current) return;
					event.preventDefault();
					event.stopPropagation();
					if (event.key === "Escape") close();
					else step(event.shiftKey ? -1 : 1);
				}
			}}
		>
			<input
				ref={input}
				className={styles.filter}
				aria-label={t("findInFile")}
				placeholder={t("findInFile")}
				value={query}
				onChange={(event) => {
					change({ index: 0, query: event.currentTarget.value });
				}}
			/>
			<output className={styles.count}>
				{query ? (hits.length ? `${current + 1} / ${hits.length}` : t("noFiles")) : ""}
			</output>
			<div className={styles.buttons}>
				<button
					type="button"
					className={styles.matchCase}
					title={t("matchCase")}
					aria-label={t("matchCase")}
					aria-pressed={exact}
					onClick={() => {
						change({ index: 0, exact: !exact });
						input.current?.focus({ preventScroll: true });
					}}
				>
					Aa
				</button>
				<IconButton
					density="compact"
					hierarchy="tertiary"
					aria-label={t("prevHit")}
					disabled={!hits.length}
					onClick={() => step(-1)}
				>
					<span className={styles.up}>
						<KeyboardArrowDownIcon />
					</span>
				</IconButton>
				<IconButton
					density="compact"
					hierarchy="tertiary"
					aria-label={t("nextHit")}
					disabled={!hits.length}
					onClick={() => step(1)}
				>
					<KeyboardArrowDownIcon />
				</IconButton>
				<IconButton density="compact" hierarchy="tertiary" aria-label={t("closeFind")} onClick={close}>
					<CloseIcon />
				</IconButton>
			</div>
		</div>
	);
}

function paint(key: string, hits: readonly Range[]) {
	if (!hits.length) return;
	const highlight = CSS.highlights.get(key) ?? new Highlight();
	if (key === CURRENT) highlight.priority = 1;
	for (const hit of hits) highlight.add(hit);
	CSS.highlights.set(key, highlight);
	return () => {
		for (const hit of hits) highlight.delete(hit);
		if (!highlight.size) CSS.highlights.delete(key);
	};
}

const empty: { length: number; at: (index: number) => Range | undefined } = {
	length: 0,

	at: () => undefined,
};

// A single character may occur hundreds of thousands of times. Store offsets, not
// live DOM ranges, and keep navigation available beyond the first 500 highlights.
function ranges(text: HTMLElement, query: string, exact: boolean) {
	const matches: number[] = [];
	// A match can be longer than the query: its accents may be stored apart.
	const ends: number[] = [];
	for (const match of text.textContent.matchAll(findPattern(query, exact))) {
		matches.push(match.index);
		ends.push(match.index + match[0].length);
	}
	if (!matches.length) return empty;
	const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
	const nodes: { node: Node; start: number }[] = [];
	let start = 0;
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		const size = node.nodeValue?.length ?? 0;
		if (size) nodes.push({ node, start });
		start += size;
	}
	const point = (offset: number) => {
		let lo = 0,
			hi = nodes.length;
		while (lo + 1 < hi) {
			const mid = Math.floor((lo + hi) / 2);
			if ((nodes[mid]?.start ?? Infinity) <= offset) lo = mid;
			else hi = mid;
		}
		return nodes[lo];
	};
	const at = (index: number) => {
		const offset = matches[index];
		const end = ends[index];
		if (offset === undefined || end === undefined) return;
		const first = point(offset),
			last = point(end - 1);
		if (!first || !last) return;
		const range = document.createRange();
		range.setStart(first.node, offset - first.start);
		range.setEnd(last.node, end - last.start);
		return range;
	};
	return { length: matches.length, at };
}
