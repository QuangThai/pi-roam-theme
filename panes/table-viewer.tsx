// A .csv or .tsv file as a table, its first row kept at the top; its text, as Pi shows it, is the choice after it. Only so
// many rows are drawn: a page of a hundred thousand would stand still.

import { type Context, withAbortSignal } from "@earendil-works/pi-roam/v1";
import { useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { FileViewer, FileViewerProps, ViewerStatus } from "@earendil-works/pi-roam/v1/web/files";
import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { messages } from "../messages.ts";
import { themePlugin } from "../plugin.ts";
import styles from "./table-viewer.module.css";
import { isNumber, tableOf } from "./table-words.ts";

const MOST = 1000;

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
	const table = useMemo(() => (text === undefined ? undefined : tableOf(text)), [text]);
	if (table === undefined) return null;
	const [head = [], ...rows] = table;
	const wide = table.reduce((most, row) => Math.max(most, row.length), 0);
	const columns = Array.from({ length: wide }, (_, at) => at);
	const drawn = rows.slice(0, MOST);
	return (
		// biome-ignore lint/a11y/noNoninteractiveTabindex: what scrolls is reached by the keyboard.
		<section aria-label={file.name} className={styles.box} data-quangthai-table="" tabIndex={0}>
			<table className={styles.table}>
				<thead>
					<tr>
						{columns.map((at) => (
							<th
								data-number={rows.length > 0 && isNumber(rows[0]?.[at] ?? "") ? "" : undefined}
								key={at}
								scope="col"
							>
								{head[at]}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{drawn.map((row, line) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: the rows of a file stand where they stand.
						<tr key={line}>
							{columns.map((at) => (
								<td data-number={isNumber(row[at] ?? "") ? "" : undefined} key={at}>
									{row[at]}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
			{rows.length > MOST ? <p className={styles.more}>{t("tableMore", MOST, rows.length)}</p> : null}
		</section>
	);
}
