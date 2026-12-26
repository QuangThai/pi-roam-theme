// Where a block's colours differ from the right ones, line by line.

/** Some text in one colour, as Shiki answers it and as the page draws it. */
export type Piece = { readonly content: string; readonly color?: string | undefined };

/** Text of line `line`, from `from` to `to` (not included), that should be in `color`. */
export type Repair = { readonly line: number; readonly from: number; readonly to: number; readonly color: string };

/** The colours of code, each `--semantic-color-text-code-…`; `plain` is the token without a name after it. */
export const CODE_COLORS = [
	"plain",
	"comment",
	"punctuation",
	"keyword",
	"function",
	"variable",
	"string",
	"number",
	"type",
] as const;

const names = new Map(CODE_COLORS.map((name) => [`var(--semantic-color-text-code-${name})`, name]));

/** `pieces` with neighbours of one colour as one. */
function runsOf(line: number, pieces: readonly Piece[]): readonly Repair[] {
	const runs: Repair[] = [];
	let at = 0;
	for (const { content, color } of pieces) {
		if (content === "") continue;
		const before = runs.at(-1);
		const name = names.get(color ?? "") ?? "plain";
		const to = at + content.length;
		if (before?.color === name) runs[runs.length - 1] = { ...before, to };
		else runs.push({ line, from: at, to, color: name });
		at = to;
	}
	return runs;
}

/** What to draw over the lines `drawn` so they read as `right`; nothing over blanks, or a line of another text. */
export function repairsOf(
	drawn: readonly (readonly Piece[])[],
	right: readonly (readonly Piece[])[],
): readonly Repair[] {
	// Most lines already match. Share the output instead of allocating an empty array per line.
	const repairs: Repair[] = [];
	drawn.forEach((pieces, line) => {
		const wanted = right[line];
		if (!wanted || pieces === wanted) return;
		if (
			pieces.length === wanted.length &&
			pieces.every((piece, i) => piece.content === wanted[i]?.content && piece.color === wanted[i]?.color)
		)
			return;
		const text = textOf(pieces);
		if (text !== textOf(wanted)) return;
		const is = runsOf(line, pieces);
		// Both lists are ordered and contiguous. Only the run covering the start
		// can cover the whole desired range, even on a very long generated line.
		let at = 0;
		for (const run of runsOf(line, wanted)) {
			const { from, to, color } = run;
			while (at < is.length && (is[at]?.to ?? 0) <= from) at++;
			const drawnRun = is[at];
			if (drawnRun && drawnRun.color === color && drawnRun.to >= to) continue;
			if (text.slice(from, to).trim() !== "") repairs.push(run);
		}
	});
	return repairs;
}

function textOf(pieces: readonly Piece[]): string {
	return pieces.map(({ content }) => content).join("");
}
