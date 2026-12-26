import { fold } from "../page/search-text.ts";

/** Rows of cells, as a .csv or .tsv file writes them. */
export type Table = readonly (readonly string[])[];

const BETWEEN = [",", ";", "\t"] as const;

/** What stands between the cells: of comma, semicolon and tab, the one its first line has most of, outside quotes. */
export function betweenOf(text: string): string {
	let quoted = false;
	const counts = new Map<string, number>(BETWEEN.map((each) => [each, 0]));
	for (const letter of text.replace(/^[\r\n]+/, "")) {
		if (letter === '"') quoted = !quoted;
		else if ((letter === "\n" || letter === "\r") && !quoted) break;
		else if (!quoted && counts.has(letter)) counts.set(letter, (counts.get(letter) ?? 0) + 1);
	}
	return BETWEEN.reduce((most, each) => ((counts.get(each) ?? 0) > (counts.get(most) ?? 0) ? each : most));
}

// Compare delimiters as code units while scanning. Slice the original text only at field boundaries.
const QUOTE = '"'.charCodeAt(0);
const CR = "\r".charCodeAt(0);
const LF = "\n".charCodeAt(0);

/** The table `text` writes (RFC 4180: quoted cells hold line ends, separators and doubled quotes); empty lines left out. */
export function tableOf(text: string, name = ""): Table {
	const from = text.startsWith("\uFEFF") ? text.slice(1) : text;
	const between = /\.tsv$/i.test(name) ? "\t" : betweenOf(from);
	const separator = between.charCodeAt(0);
	const rows: string[][] = [];
	let row: string[] = [];
	// Slice once per field. Only quotes split a field into multiple spans.
	let start = 0;
	let prefix = "";
	let quoted = false;
	const endCell = (at: number) => {
		row.push(prefix + from.slice(start, at));
		prefix = "";
		start = at + 1;
	};
	const endRow = () => {
		if (row.length > 1 || row[0] !== "") rows.push(row);
		row = [];
	};
	for (let at = 0; at < from.length; at++) {
		const code = from.charCodeAt(at);
		if (quoted) {
			if (code !== QUOTE) continue;
			prefix += from.slice(start, at);
			if (from.charCodeAt(at + 1) === QUOTE) {
				// Keep the second quote as the beginning of the next span.
				at++;
				start = at;
			} else {
				quoted = false;
				start = at + 1;
			}
		} else if (code === QUOTE && at === start && !prefix) {
			quoted = true;
			start++;
		} else if (code === separator) endCell(at);
		else if (code === LF || code === CR) {
			endCell(at);
			endRow();
			if (code === CR && from.charCodeAt(at + 1) === LF) {
				at++;
				start++;
			}
		}
	}
	endCell(from.length);
	endRow();
	return rows;
}

/** Whether a cell is a number, set to the end of its column as numbers are: 12, -3.5, 1,200, 40%, $9. */
export const isNumber = (cell: string): boolean => /^[-+]?[$€£]?\d[\d.,\s]*%?$/.test(cell.trim());

export type Sort = { column: number; descending: boolean };

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
// Infer decimal commas from the whole column. Ambiguous groups of three
// keep their thousands meaning unless another cell establishes the convention.
function decimal(value: string, comma: boolean) {
	// Common machine-written numbers need no currency or grouping cleanup.
	if (/^[-+]?\d+(?:[.,]\d+)?$/.test(value)) {
		if (comma) return Number(value.includes(".") ? value.replace(".", "") : value.replace(",", "."));
		return Number(value.includes(",") ? value.replace(",", "") : value);
	}
	if (!isNumber(value)) return Number.NaN;
	const plain = value.trim().replace(/[$€£\s%]/g, "");
	return Number(comma ? plain.replaceAll(".", "").replace(",", ".") : plain.replaceAll(",", ""));
}

function matching(rows: Table, word: string): Table {
	return word ? rows.filter((row) => row.some((cell) => fold(cell).includes(word))) : rows;
}

// Compare folded strings because a combining mark can change the last letter.
export function tableFilter(rows: Table) {
	let previous = "";
	let found = rows;
	// Keep one selective result for backspacing or editing a longer search.
	// Bound the extra row references and release them when the search is cleared.
	let anchor: { word: string; rows: Table } | undefined;
	return (query: string) => {
		const word = fold(query.trim());
		if (word !== previous) {
			if (anchor && !word.includes(anchor.word)) anchor = undefined;
			const source = previous && word.includes(previous) ? found : (anchor?.rows ?? rows);
			found = word === anchor?.word ? anchor.rows : matching(source, word);
			if (!anchor && word && found.length > 0 && found.length < rows.length && found.length <= 4096)
				anchor = { word, rows: found };
			previous = word;
		}
		return found;
	};
}

/** Keep the original order available when sorting is cleared. */
export function matchingRows(rows: Table, query: string, sort?: Sort): Table {
	const found = matching(rows, fold(query.trim()));
	if (!sort) return found;
	const { column, descending } = sort;
	const comma = rows.some((row) => {
		const cell = row[column];
		if (!cell?.includes(",")) return false;
		const value = cell.trim();
		return isNumber(value) && /,\d+%?$/.test(value) && !/,\d{3}%?$/.test(value);
	});
	const keyed = [];
	for (const row of found) {
		const value = row[column] ?? "";
		const number = value ? decimal(value, comma) : Number.NaN;
		// One nonnumeric value makes this a text column. Keep the original
		// cell strings for natural ordering, including leading zeros.
		if (value && !Number.isFinite(number)) {
			return found.toSorted((left, right) => {
				const a = left[column] ?? "";
				const b = right[column] ?? "";
				if (a === b) return 0;
				if (!a || !b) return Number(!a) - Number(!b);
				return descending ? collator.compare(b, a) : collator.compare(a, b);
			});
		}
		keyed.push({ row, value, number });
	}
	return keyed
		.sort((a, b) => {
			if (!a.value || !b.value) return Number(!a.value) - Number(!b.value);
			return descending ? b.number - a.number : a.number - b.number;
		})
		.map((item) => item.row);
}
