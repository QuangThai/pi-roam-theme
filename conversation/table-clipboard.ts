// Plain TSV for pasting into spreadsheets. Keep a cell on one line and
// prevent formula-looking message text from executing when pasted.
function field(value: string) {
	const text = /[\t\r\n]/.test(value) ? value.replace(/[\t\r\n]+/g, " ").trim() : value.trim();
	if (/^[=+@-]/.test(text) && !/^[-+]\d+(?:[.,]\d+)?%?$/.test(text)) return `'${text}`;
	return text.startsWith('"') ? `"${text.replaceAll('"', '""')}"` : text;
}

// A merged cell's value belongs in its top left corner. Reserve the other slots.
export function tableText(table: HTMLTableElement) {
	const lines: string[] = [];
	const until: number[] = [];
	let slots = 0;
	for (const row of table.rows) {
		const cells: string[] = [];
		const skip = () => {
			while ((until[cells.length] ?? 0) > lines.length) cells.push("");
		};
		for (const cell of row.cells) {
			skip();
			const end = cells.length + cell.colSpan;
			for (let i = cells.length; i < end; i++) until[i] = lines.length + cell.rowSpan;
			cells.push(field(cell.innerText ?? cell.textContent ?? ""));
			while (cells.length < end) cells.push("");
		}
		skip();
		slots += cells.length;
		if (slots > 1000000) throw new RangeError("Table too large");
		lines.push(cells.join("\t"));
	}
	return lines.join("\n");
}

// Most file rows can be joined directly. Keep all escaping decisions in field,
// including signs that could introduce a spreadsheet formula.
const needsFormatting = (value: string) => /^[=+@"\s-]|[\t\r\n]|\s$/.test(value);

// File views only mount one page. Serialize the filtered data on demand,
// including the header once and reserving missing fields in ragged rows.
export function rowsText(head: readonly string[], rows: readonly (readonly string[])[], width: number) {
	if ((rows.length + 1) * width > 1000000) throw new RangeError("Table too large");
	const line = (row: readonly string[]) =>
		(row.some(needsFormatting) ? row.map(field) : row).join("\t") +
		"\t".repeat(Math.max(0, width - Math.max(1, row.length)));
	const lines = [line(head)];
	for (const row of rows) lines.push(line(row));
	return lines.join("\n");
}
