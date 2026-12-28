// An accented letter can be stored whole or as a letter with its marks after it, in more than one order. The file's
// own text must stay as it is, for a match is marked by its place in it: the query is spelled each way instead.

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** More marks than this on one letter: only its two usual forms are tried. */
const MOST = 3;

function orders(marks: readonly string[]): string[][] {
	if (marks.length < 2) return [[...marks]];
	return marks.flatMap((mark, at) => orders(marks.toSpliced(at, 1)).map((rest) => [mark, ...rest]));
}

/** Every way to write `letter` that reads the same. */
function spellings(letter: string): readonly string[] {
	const whole = letter.normalize("NFC");
	const [base = "", ...marks] = letter.normalize("NFD");
	const ways = new Set([whole, letter.normalize("NFD")]);
	if (marks.length <= MOST)
		for (const order of orders(marks))
			for (let joined = 0; joined <= order.length; joined++) {
				const way = (base + order.slice(0, joined).join("")).normalize("NFC") + order.slice(joined).join("");
				if (way.normalize("NFC") === whole) ways.add(way);
			}
	return [...ways];
}

/** Finds `query` as text, however its accented letters are stored. */
export function findPattern(query: string, exact: boolean): RegExp {
	const source = query.normalize("NFC").replace(/\P{M}\p{M}*|\p{M}+/gu, (letter) => {
		const ways = spellings(letter);
		return ways.length === 1 ? escaped(letter) : `(?:${ways.map(escaped).join("|")})`;
	});
	return new RegExp(source, exact ? "gu" : "giu");
}
