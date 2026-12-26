// A .csv or .tsv file as a table, its first row kept at the top; its text, as Pi shows it, is the choice after it. Only so
// many rows are drawn: a page of a hundred thousand would stand still.

import { type Context, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { useAction, useKeyMatch, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { FileViewer, FileViewerProps, ViewerStatus } from "@earendil-works/pi-roam/v1/web/files";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { messages } from "../messages.ts";
import { themePlugin } from "../plugin.ts";
import { FindInFile } from "./file-find.tsx";
import styles from "./table-viewer.module.css";
import { isNumber, matchingRows, type Sort, type Table, tableOf } from "./table-words.ts";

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

export function TableGrid({ name, table }: { name: string; table: Table }) {
	const { t } = useMessages(messages);
	const [query, filter] = useState("");
	const [sort, order] = useState<Sort>();
	const [page, turn] = useState(0);
	const matches = useKeyMatch(FindInFile);
	const search = useRef<HTMLInputElement>(null);
	const box = useRef<HTMLDivElement>(null);
	const head = table[0] ?? [];
	const rows = useMemo(() => table.slice(1), [table]);
	const columns = useMemo(
		() => Array.from({ length: table.reduce((most, row) => Math.max(most, row.length), 0) }, (_, at) => at),
		[table],
	);
	const found = useMemo(() => matchingRows(rows, query, sort), [rows, query, sort]);
	const pages = Math.max(1, Math.ceil(found.length / PAGE));
	const at = Math.min(page, pages - 1);
	const changeFilter = (value: string) => {
		filter(value);
		go(0);
	};
	const go = (next: number) => {
		turn(next);
		if (box.current) box.current.scrollTop = 0;
	};
	const toggle = (column: number) => {
		order(
			sort?.column !== column
				? { column, descending: false }
				: sort.descending
					? undefined
					: { column, descending: true },
		);
		go(0);
	};
	return (
		<section
			aria-label={name}
			className={styles.grid}
			data-quangthai-table=""
			onKeyDown={(event) => {
				if (event.defaultPrevented || event.nativeEvent.isComposing || !matches(event.nativeEvent)) return;
				event.preventDefault();
				search.current?.focus({ preventScroll: true });
				search.current?.select();
			}}
		>
			<input
				ref={search}
				type="search"
				onKeyDown={(event) => {
					if (event.key !== "Escape" || !query || event.defaultPrevented || event.nativeEvent.isComposing) return;
					event.preventDefault();
					event.stopPropagation();
					changeFilter("");
				}}
				aria-label={t("filterRows")}
				className={styles.filter}
				placeholder={t("filterRows")}
				value={query}
				onChange={(e) => changeFilter(e.currentTarget.value)}
			/>
			{/* biome-ignore lint/a11y/noNoninteractiveTabindex: Scrollable by keyboard. */}
			<div className={styles.box} tabIndex={0} ref={box}>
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
							<tr key={line}>
								{columns.map((column) => (
									<td key={column} data-number={isNumber(row[column] ?? "") ? "" : undefined}>
										{row[column]}
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
				{!found.length && <p className={styles.more}>{t(rows.length ? "noFiles" : "emptyTable")}</p>}
			</div>
			<div className={styles.foot}>
				<output>{t("tableSize", found.length, rows.length, columns.length)}</output>
				{pages > 1 && (
					<div>
						<button type="button" aria-label={t("previousPage")} disabled={!at} onClick={() => go(at - 1)}>
							‹
						</button>
						<PageNumber at={at} pages={pages} go={go} />
						<span>/ {pages}</span>
						<button
							type="button"
							aria-label={t("nextPage")}
							disabled={at + 1 >= pages}
							onClick={() => go(at + 1)}
						>
							›
						</button>
					</div>
				)}
			</div>
		</section>
	);
}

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
