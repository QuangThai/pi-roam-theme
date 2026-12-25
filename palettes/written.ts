// What `npm run palettes` writes of palettes/seeds.ts, as text: the test compares it with the files.

import { attributeOf } from "./attribute.ts";
import { paletteOf, terminalOf } from "./derive.ts";
import { DEFAULT_PALETTE, PALETTE_IDS, PALETTES, type Scheme } from "./seeds.ts";

const MADE = PALETTE_IDS.filter((id) => id !== DEFAULT_PALETTE);

/**
 * `:where()` keeps each block exactly as strong as Ink's own of its scheme, which it follows: a light palette gives way
 * to any dark one, and both to the lines of who asks for more contrast (styles/theme.css).
 */
export function stylesheet(): string {
	const block = (id: (typeof MADE)[number], scheme: Scheme, root: string, indent = "") => {
		const lines = Object.entries(paletteOf(PALETTES[id][scheme], scheme)).map(
			([name, value]) => `${indent}\t--th-${name}: ${value};`,
		);
		return `${indent}${root}:where([${attributeOf(scheme)}="${id}"]) {\n${lines.join("\n")}\n${indent}}`;
	};
	const device = MADE.map((id) => block(id, "dark", ':root:not([data-color-scheme="light"])', "\t"));
	return `${[
		"/* Written by `npm run palettes` from palettes/seeds.ts: change a colour there. Ink's own are in styles/theme.css. */",
		...MADE.map((id) => block(id, "light", ":root")),
		`@media (prefers-color-scheme: dark) {\n${device.join("\n\n")}\n}`,
		...MADE.map((id) => block(id, "dark", ':root[data-color-scheme="dark"]')),
	].join("\n\n")}\n`;
}

/** The terminals' table; `piOf` works out the 16 colours Pi draws on a palette (with Pi's own code). */
export function terminalTable(piOf: (text: string, canvas: string) => string): string {
	const rows = MADE.flatMap((id) =>
		(["light", "dark"] as const).map((scheme) => {
			const seed = PALETTES[id][scheme];
			return [
				`\t// ${PALETTES[id].name}, ${scheme}`,
				"\t{",
				`\t\tcanvas: "${seed.canvas}",`,
				`\t\tpi: "${piOf(seed.text, seed.canvas)}",`,
				`\t\tours: "${terminalOf(seed, scheme)}",`,
				"\t},",
			].join("\n");
		}),
	);
	return `// Written by \`npm run palettes\` from palettes/seeds.ts: change a colour there. The 16 colours of terminal-palette.ts,
// for each palette but Ink, by the canvas they are drawn on.

export const TERMINALS = [
${rows.join("\n")}
] as const;
`;
}
