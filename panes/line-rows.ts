// A wrapped file's lines and the rows each takes, and its line numbers written to stand beside them.

/** The numbers of lines that take `rows` rows each, a number at its line's first row and nothing beside the rest. */
export function numbersBeside(rows: readonly number[]): string {
	return rows.map((count, index) => `${index + 1}${"\n".repeat(count)}`).join("");
}

/** Where in a text the reader is: a line, and how many rows into it. */
export type Spot = { readonly line: number; readonly into: number };

/** A hint for successive scrolls through one measurement of a wrapped file. */
export type RowCursor = { line: number; start: number };

/** What stands `row` rows down in lines of `rows`; `undefined` rows: one each. */
export function spotAt(row: number, rows: readonly number[] | undefined, cursor?: RowCursor): Spot {
	if (rows === undefined) return { line: Math.floor(row), into: row % 1 };
	let { line, start } = cursor ?? { line: 0, start: 0 };
	// For a large jump towards the top, starting over can be closer.
	if (row < start / 2) {
		line = 0;
		start = 0;
	}
	while (line > 0 && row < start) start -= rows[--line] ?? 1;
	while (line < rows.length - 1 && row >= start + (rows[line] ?? 1)) start += rows[line++] ?? 1;
	if (cursor) {
		cursor.line = line;
		cursor.start = start;
	}
	return { line, into: row - start };
}

/** How many rows down `spot` stands in lines of `rows`; no further into its line than the line goes. */
export function rowOf({ line, into }: Spot, rows: readonly number[] | undefined): number {
	if (rows === undefined) return line + Math.min(into, 1);
	let row = Math.min(into, rows[line] ?? 1);
	for (let before = 0; before < line; before++) row += rows[before] ?? 1;
	return row;
}
