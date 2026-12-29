// What was copied out of a composer, for a paste back into one: Pi writes a file on its way as its name alone
// ("image.png …") and lets go of the file with its chip, so pasting it gave the name, or nothing. The words and files
// stay here, in the page they were copied in, and the clipboard carries a key to them.

/** The clipboard's own type for the key. Paste as plain text and other apps never see it. */
export const COPIED = "application/x-quangthai-draft";

/** A run of a copied draft: words, a file of ours by its chip, or a chip we know nothing of (a mention, a quote). */
export type Run<F> = string | { readonly name: string; readonly id: string; readonly file: F | undefined };

/** A file that was a chip, and the words between them. */
export type Piece<F> = string | { readonly id: string; readonly file: F };

/**
 * `runs` in their order with every chip we have no file for as the words it has in `text`, the copy's own;
 * `undefined` where the two don't match, as when Pi set a quote apart.
 */
export function piecesOf<F>(runs: readonly Run<F>[], text: string): readonly Piece<F>[] | undefined {
	const pieces: Piece<F>[] = [];
	const say = (words: string) => {
		if (words === "") return;
		const last = pieces.at(-1);
		if (typeof last === "string") pieces[pieces.length - 1] = last + words;
		else pieces.push(words);
	};
	/** How long `run` is at `at`, `undefined` for one that isn't there. */
	const lengthAt = (run: Run<F>, at: number): number | undefined => {
		const said = typeof run === "string" ? [run] : [`@${run.name}`, run.name];
		return said.find((words) => text.startsWith(words, at))?.length;
	};
	const known = (run: Run<F>) => typeof run === "string" || run.file !== undefined;
	let at = 0;
	for (let i = 0; i < runs.length; i++) {
		const run = runs[i];
		if (known(run)) {
			const length = lengthAt(run, at);
			if (length === undefined) return undefined;
			if (typeof run === "string") say(run);
			else if (run.file !== undefined) pieces.push({ id: run.id, file: run.file });
			at += length;
			continue;
		}
		// Its words go on until the next run we know.
		while (i + 1 < runs.length && !known(runs[i + 1])) i++;
		const next = runs[i + 1];
		let end = next === undefined ? text.length : at;
		while (next !== undefined && end < text.length && lengthAt(next, end) === undefined) end++;
		say(text.slice(at, end));
		at = end;
	}
	return at === text.length ? pieces : undefined;
}

/**
 * The runs of `field` within `range`. The field holds its words as text and each chip as a host of its own, a
 * zero-width space on both sides (Elanor's editor/view.js).
 */
export function runsIn<F>(
	field: Element,
	range: Range,
	chip: (host: Element, id: string) => { readonly name: string; readonly file: F | undefined },
): Run<F>[] {
	const runs: Run<F>[] = [];
	for (const node of field.childNodes) {
		if (!range.intersectsNode(node)) continue;
		if (node instanceof Text) {
			const from = node === range.startContainer ? range.startOffset : 0;
			const to = node === range.endContainer ? range.endOffset : node.data.length;
			const words = node.data.slice(from, to).replaceAll("\u200b", "");
			if (words !== "") runs.push(words);
		} else if (node instanceof Element) {
			const id = node.getAttribute("data-chip-id");
			if (id !== null) runs.push({ id, ...chip(node, id) });
		}
	}
	return runs;
}
