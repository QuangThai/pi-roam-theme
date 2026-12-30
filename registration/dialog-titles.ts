// Keep the original UTF-16 budget but never split a grapheme at the boundary.
const LIMIT = 32;
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

export const newIn = (name: string): string => (name.length > LIMIT ? "New thing here" : `New in ${name}`);

export function moveTitle(name: string): string {
	if (name.length <= LIMIT) return `Move ${name}`;
	const end = graphemes.segment(name).containing(LIMIT)?.index ?? LIMIT;
	return end ? `Move “${name.slice(0, end).trimEnd()}…”` : "Move here";
}
