// What a provider said went wrong, out of the raw answer it said it in.

/** The names a provider tells an error by, the plainest first. */
const SHAPES = ["message", "error", "detail", "error_description"] as const;

/** The sentence in `detail`'s JSON (`OpenAI API error (400): {"message": "…"}`); `undefined` where there is none. */
export function sentenceOf(detail: string): string | undefined {
	const start = detail.indexOf("{");
	const end = detail.lastIndexOf("}");
	if (start === -1 || end < start) return undefined;
	let value: unknown;
	try {
		value = JSON.parse(detail.slice(start, end + 1));
	} catch {
		return undefined;
	}
	return sentenceIn(value, 0);
}

/** The first text under a name errors are told by, however the provider wraps it. */
function sentenceIn(value: unknown, depth: number): string | undefined {
	if (typeof value === "string") return value.trim() === "" ? undefined : value.trim();
	if (typeof value !== "object" || value === null || depth > 3) return undefined;
	for (const name of SHAPES) {
		const found = sentenceIn((value as Record<string, unknown>)[name], depth + 1);
		if (found !== undefined) return found;
	}
	return undefined;
}

/** Add line breaks only when parsing preserves keys, number precision and escapes.
 * The clipboard always receives the original provider text. */
export function formattedDetail(detail: string): string {
	const start = detail.indexOf("{");
	const end = detail.lastIndexOf("}");
	if (start < 0 || end < start || detail.length > 65536) return detail;
	const source = detail.slice(start, end + 1);
	try {
		const value = JSON.parse(source);
		const compact = source.replace(/"(?:[^"\\]|\\.)*"|\s+/g, (token) => (token.startsWith('"') ? token : ""));
		if (JSON.stringify(value) !== compact) return detail;
		const lead = detail.slice(0, start).trimEnd();
		return (lead ? `${lead}\n` : "") + JSON.stringify(value, null, 2) + detail.slice(end + 1);
	} catch {
		return detail;
	}
}
