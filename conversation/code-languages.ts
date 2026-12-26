// What language each block of code in an answer is in, read from the answer's Markdown by Pi's own parser: the page draws
// the code without saying.

import { githubTags, parse } from "@earendil-works/elanor-markdown/core";

/** A block of code: its text, and its fence's first word ("text" for a block without one). */
export type Code = { readonly code: string; readonly language: string };

// Pi remounts completed answers on a return visit. Cache just their fences, never
// the syntax tree or DOM. Cap both text retained and the number of short answers.
const recent = new Map<string, readonly Code[]>();
const MAX_TEXT = 256 * 1024;
let retained = 0;

/** The blocks of code in `markdown`, in the order they are drawn, wherever they stand (a list, a quote, a `<details>`). */
export function codesIn(markdown: string): readonly Code[] {
	const cached = recent.get(markdown);
	if (cached) return cached;
	const found: Code[] = [];
	const walk = (node: unknown): void => {
		if (typeof node !== "object" || node === null) return;
		if ("type" in node && node.type === "codeBlock" && "code" in node && "language" in node)
			found.push({ code: String(node.code), language: String(node.language ?? "text") });
		else for (const part of Object.values(node)) walk(part);
	};
	// As Pi reads an answer.
	walk(parse(markdown, { breaks: true, allowedTags: githubTags }));
	if (found.length && markdown.length <= MAX_TEXT) {
		recent.set(markdown, found);
		retained += markdown.length;
		for (const oldest of recent.keys()) {
			if (retained <= MAX_TEXT && recent.size <= 32) break;
			recent.delete(oldest);
			retained -= oldest.length;
		}
	}
	return found;
}

/** The language of each code `shown`, in order; `undefined` for one that isn't among `codes` where it should be. */
export function languagesOf(shown: readonly string[], codes: readonly Code[]): readonly (string | undefined)[] {
	let from = 0;
	return shown.map((code) => {
		for (let at = from; at < codes.length; at++) {
			const match = codes[at];
			if (match?.code !== code) continue;
			from = at + 1;
			return match.language;
		}
		return undefined;
	});
}
