// A .csv or .tsv file as a table, its first row kept at the top; its text, as Pi shows it, is the choice after it. Only so
// many rows are drawn: a page of a hundred thousand would stand still.

import { type Context, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { useAction, useKeyMatch, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { FileViewer, FileViewerProps, ViewerStatus } from "@earendil-works/pi-roam/v1/web/files";
import { memo, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { rowsText } from "../conversation/table-clipboard.ts";
import { CopyTable } from "../conversation/table-tools.tsx";
import { messages } from "../messages.ts";
import { themePlugin } from "../plugin.ts";
import { FindInFile, tabOf } from "./file-find.tsx";
import styles from "./table-viewer.module.css";
import { isNumber, type Sort, type Table, tableFilter, tableOf, tableOrder } from "./table-words.ts";

const PAGE = 100;

export const TableViewer: FileViewer = {
	viewer: themePlugin.id("table"),
	title: messages.message("table"),
	extensions: ["csv", "tsv"],
	holds: "text",
	component: TableOfFile,
};

function TableOfFile({ file, onStatus }: FileViewerProps) {
	const { t } = useMessages(messages);
	const action = useAction();
	const [read, setRead] = useState<{ readonly file: typeof file; readonly text: string }>();
	const ask = useEffectEvent((load: (ctx: Context) => Promise<string | undefined>) => action.overlap(load));
	const say = useEffectEvent((status: ViewerStatus) => onStatus(status));
	const tooLarge = useEffectEvent(() => t("tableTooLarge"));
	useEffect(() => {
		const left = new AbortController();
		void ask((ctx) => file.text(withAbortSignal(left.signal, ctx))).then((result) => {
			if (left.signal.aborted) return;
			if (result.kind === "failed") return say({ kind: "failed", text: result.error });
			if (result.value === undefined) return say({ kind: "failed", text: tooLarge() });
			setRead({ file, text: result.value });
			say({ kind: "shown" });
		});
		return () => left.abort();
	}, [file]);
	const text = read?.file === file ? read.text : undefined;
	const table = useMemo(() => (text === undefined ? undefined : tableOf(text, file.name)), [text, file.name]);
	if (table === undefined) return null;
	return <TableGrid key={file.name} name={file.name} table={table} />;
}

type Position = { page: number; top: number; left: number };
type View = Position & { query: string; sort?: Sort; before?: Position };
// Pi detaches the viewer on tab changes. Keep just the view, never the table data.
const views = new WeakMap<Element, View>();
const start: View = { page: 0, top: 0, left: 0, query: "" };

export function TableGrid({ name, table }: { name: string; table: Table }) {
	const { t } = useMessages(messages);
	const [view, setView] = useState<View>(start);
	const { query, sort, page } = view;
	const matches = useKeyMatch(FindInFile);
	const search = useRef<HTMLInputElement>(null);
	const box = useRef<HTMLDivElement>(null);
	const head = table[0] ?? [];
	const rows = useMemo(() => table.slice(1), [table]);
	const columns = useMemo(
		() => Array.from({ length: table.reduce((most, row) => Math.max(most, row.length), 0) }, (_, at) => at),
		[table],
	);
	// A keystroke filters the existing order without sorting the whole column again.
	const order = useMemo(() => tableOrder(rows), [rows]);
	const ordered = useMemo(() => order(sort), [order, sort]);
	const filter = useMemo(() => tableFilter(ordered), [ordered]);
	const found = filter(query);
	const pages = Math.max(1, Math.ceil(found.length / PAGE));
	const at = Math.min(page, pages - 1);
	const tab = useRef<Element | null>(null);
	useLayoutEffect(() => {
		if (!box.current) return;
		const key = tabOf(box.current);
		tab.current = key;
		const saved = views.get(key);
		if (saved) setView({ ...saved });
	}, []);
	useLayoutEffect(() => {
		const key = tab.current;
		const el = box.current;
		if (!key || !el || view === start) return;
		views.set(key, { ...view, page: at });
		el.scrollTop = view.top;
		el.scrollLeft = view.left;
	}, [view, at]);
	const position = (): Position => ({
		page: at,
		top: box.current?.scrollTop ?? 0,
		left: box.current?.scrollLeft ?? 0,
	});
	const remember = () => {
		const key = tab.current;
		const el = box.current;
		if (!key || !el?.clientHeight) return;
		const saved = views.get(key);
		if (saved) {
			saved.top = el.scrollTop;
			saved.left = el.scrollLeft;
		} else views.set(key, { ...view, ...position() });
	};
	const changeFilter = (value: string) => {
		const before = view.before ?? position();
		if (!value.trim()) setView({ ...before, sort, query: value });
		else setView({ ...view, query: value, page: 0, top: 0, left: position().left, before });
	};
	const go = (next: number, bottom = false) => {
		setView({ ...view, page: next, top: bottom ? Number.MAX_SAFE_INTEGER : 0, left: position().left });
	};
	// Reaching either end disables the pressed button. Keep the keyboard
	// in this table so PageUp/PageDown can continue from the new rows.
	const turn = (button: HTMLButtonElement, next: number) => {
		if (button === document.activeElement && (next === 0 || next === pages - 1)) {
			box.current?.focus({ preventScroll: true });
		}
		go(next);
	};
	const toggle = (column: number) => {
		const next =
			sort?.column !== column
				? { column, descending: false }
				: sort.descending
					? undefined
					: { column, descending: true };
		setView({ ...view, sort: next, page: 0, top: 0, left: position().left });
	};
	return (
		<section
			aria-label={name}
			className={styles.grid}
			data-quangthai-table=""
			onKeyDown={(event) => {
				if (event.defaultPrevented || event.nativeEvent.isComposing) return;
				if (matches(event.nativeEvent)) {
					event.preventDefault();
					search.current?.focus({ preventScroll: true });
					search.current?.select();
					return;
				}

				// The page-number editor consumes its own Escape first. Elsewhere
				// clear the filter even after sorting or moving into the results.
				if (
					event.key === "Escape" &&
					query &&
					!event.shiftKey &&
					!event.altKey &&
					!event.ctrlKey &&
					!event.metaKey
				) {
					event.preventDefault();
					event.stopPropagation();
					changeFilter("");
					search.current?.focus({ preventScroll: true });
					return;
				}
				if (
					!box.current ||
					event.target !== box.current ||
					event.shiftKey ||
					event.altKey ||
					event.metaKey ||
					event.ctrlKey
				)
					return;
				const el = box.current;
				const down =
					event.key === "PageDown" && at + 1 < pages && el.scrollHeight - el.clientHeight - el.scrollTop <= 1;
				const up = event.key === "PageUp" && at > 0 && el.scrollTop <= 1;
				if (!down && !up) return;
				event.preventDefault();
				event.stopPropagation();
				if (!event.repeat) go(at + (down ? 1 : -1), up);
			}}
		>
			<div className={styles.toolbar}>
				<input
					ref={search}
					type="search"
					aria-label={t("filterRows")}
					className={styles.filter}
					placeholder={t("filterRows")}
					value={query}
					onChange={(e) => changeFilter(e.currentTarget.value)}
				/>
				<CopyTable
					key={JSON.stringify([query, sort])}
					title={t(query.trim() ? "copyFilteredRows" : "copyRows")}
					disabled={!found.length}
					text={() => rowsText(head, found, columns.length)}
				/>
			</div>
			{/* biome-ignore lint/a11y/noNoninteractiveTabindex: Scrollable by keyboard. */}
			<div className={styles.box} tabIndex={0} ref={box} onScroll={remember}>
				<table className={styles.table} aria-label={name}>
					<thead>
						<tr>
							{columns.map((column) => (
								<th
									key={column}
									scope="col"
									aria-sort={
										sort?.column === column ? (sort.descending ? "descending" : "ascending") : undefined
									}
									data-number={isNumber(rows[0]?.[column] ?? "") ? "" : undefined}
								>
									<button type="button" onClick={() => toggle(column)}>
										{head[column] || column + 1}
										<span aria-hidden="true">
											{sort?.column === column ? (sort.descending ? "↓" : "↑") : "↕"}
										</span>
									</button>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{found.slice(at * PAGE, (at + 1) * PAGE).map((row, line) => (
							// biome-ignore lint/suspicious/noArrayIndexKey: Read-only cells without state.
							<TableRow key={line} row={row} columns={columns} />
						))}
					</tbody>
				</table>
				{!found.length && <p className={styles.more}>{t(rows.length ? "noFiles" : "emptyTable")}</p>}
			</div>
			<div className={styles.foot}>
				<output>{t("tableSize", found.length, rows.length, columns.length)}</output>
				{pages > 1 && (
					<div>
						<button
							type="button"
							aria-label={t("previousPage")}
							disabled={!at}
							onClick={(event) => turn(event.currentTarget, at - 1)}
						>
							‹
						</button>
						<PageNumber at={at} pages={pages} go={go} />
						<span>/ {pages}</span>
						<button
							type="button"
							aria-label={t("nextPage")}
							disabled={at + 1 >= pages}
							onClick={(event) => turn(event.currentTarget, at + 1)}
						>
							›
						</button>
					</div>
				)}
			</div>
		</section>
	);
}

// Filtering often leaves most of the visible page in place. Both props are immutable.
const TableRow = memo(function TableRow({ row, columns }: { row: Table[number]; columns: readonly number[] }) {
	return (
		<tr>
			{columns.map((column) => (
				<td key={column} data-number={isNumber(row[column] ?? "") ? "" : undefined}>
					{row[column]}
				</td>
			))}
		</tr>
	);
});

// Keep edits local: entering a page number should not rebuild the visible cells.
function PageNumber({ at, pages, go }: { at: number; pages: number; go: (page: number) => void }) {
	const { t } = useMessages(messages);
	const [draft, setDraft] = useState<string>();
	return (
		<input
			className={styles.page}
			aria-label={t("pageNumber")}
			inputMode="numeric"
			value={draft ?? String(at + 1)}
			onChange={(event) => setDraft(event.currentTarget.value)}
			onFocus={(event) => event.currentTarget.select()}
			onKeyDown={(event) => {
				if (
					event.defaultPrevented ||
					event.nativeEvent.isComposing ||
					event.ctrlKey ||
					event.metaKey ||
					event.altKey
				)
					return;
				if (event.key === "Escape" || event.key === "Enter") {
					// After cancelling a draft, a second Escape can clear the table filter.
					if (event.key === "Escape" && draft === undefined) return;
					event.preventDefault();
					event.stopPropagation();
					const field = event.currentTarget;
					const number = Number(field.value);
					const next =
						event.key === "Enter" &&
						/^[0-9]+$/.test(field.value.trim()) &&
						Number.isSafeInteger(number) &&
						number >= 1 &&
						number <= pages
							? number
							: at + 1;
					setDraft(undefined);
					if (next !== at + 1) go(next - 1);
					requestAnimationFrame(() => {
						if (document.activeElement === field) field.select();
					});
				}
			}}
			onBlur={() => setDraft(undefined)}
		/>
	);
}
