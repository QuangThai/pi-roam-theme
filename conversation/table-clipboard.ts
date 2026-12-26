// Plain TSV for pasting into spreadsheets. Keep a cell on one line and
// prevent formula-looking message text from executing when pasted.
function field(cell: HTMLTableCellElement) {
	const text = (cell.innerText ?? cell.textContent ?? "").replace(/[\t\r\n]+/g, " ").trim();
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
			cells.push(field(cell));
			while (cells.length < end) cells.push("");
		}
		skip();
		slots += cells.length;
		if (slots > 1000000) throw new RangeError("Table too large");
		lines.push(cells.join("\t"));
	}
	return lines.join("\n");
}
