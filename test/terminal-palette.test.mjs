// The terminal's colours: Pi's are the ones this Pi Roam computes on the theme's canvas, the theme's can be read.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TERMINALS } from "../palettes/terminal-table.ts";
import { terminalTable } from "../palettes/written.ts";
import { piTerminal } from "../scripts/pi-terminal.mjs";
import { contrast, PALETTES, parse, READABLE, readable, themed } from "../terminal/terminal-palette.ts";

const css = readFileSync(new URL("../styles/theme.css", import.meta.url), "utf8");
const [light, dark] = css
	.split(/:root[^{]*\{/)
	.slice(1, 3)
	.map((block) =>
		Object.fromEntries(["text", "canvas"].map((n) => [n, new RegExp(`--th-${n}: (#\\w{6})`).exec(block)[1]])),
	);
const pages = { light, dark };
const rgb = (hex) => parse(`#${hex}`);

const piOf = await piTerminal();

test("Pi's colours are the ones it computes on this theme", () => {
	for (const [scheme, { text, canvas }] of Object.entries(pages))
		assert.equal(piOf(text, canvas), PALETTES[scheme].pi);
});

test("every other palette's table is as its seed and this Pi Roam have it (else: npm run palettes)", () =>
	assert.equal(readFileSync(new URL("../palettes/terminal-table.ts", import.meta.url), "utf8"), terminalTable(piOf)));

test("a terminal takes the colours of the palette it stands on, each readable", () => {
	assert.ok(TERMINALS.length > 2);
	for (const { canvas, pi, ours } of TERMINALS) {
		const [ground, from, to] = [parse(canvas), pi.split(" ").map(rgb), ours.split(" ").map(rgb)];
		assert.equal(to.length, 16);
		for (const [at, color] of from.entries())
			assert.deepEqual(parse(themed(`rgb(${color.join(", ")})`, ground)), to[at], `${canvas} ${at}`);
		for (const at of [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14])
			assert.ok(contrast(to[at], ground) >= READABLE, `${canvas} ${at}`);
	}
});

for (const [scheme, { canvas }] of Object.entries(pages))
	test(`${scheme}: the theme's colours can be read on the canvas`, () => {
		// Black on dark, white and bright white on light are fills: `readable` moves them where they are text.
		const fills = scheme === "dark" ? [0] : [7, 15];
		const colors = PALETTES[scheme].ours.split(" ");
		assert.equal(colors.length, 16);
		for (const [at, color] of colors.entries()) {
			const ink = fills.includes(at) ? readable(rgb(color), parse(canvas)) : rgb(color);
			assert.ok(contrast(ink, parse(canvas)) >= READABLE, `${scheme} ${at} #${color}`);
		}
		const pi = PALETTES[scheme].pi.split(" ").map(rgb);
		assert.deepEqual(parse(themed(`rgb(${pi[1].join(", ")})`, parse(canvas))), rgb(colors[1]));
		const layer = (color) =>
			`linear-gradient(${color}, ${color}) 0px 0px / 8px calc(var(--cell-height) * 1) no-repeat`;
		const [from, to] = [PALETTES[scheme].pi, PALETTES[scheme].ours].map((all) => all.split(" ")[1]);
		assert.equal(themed(layer(`#${from}`), parse(canvas)), layer(`rgb(${rgb(to).join(", ")})`));
	});

test("any text can be read on any fill, and is left alone where it can", () => {
	const steps = [0, 51, 97, 128, 175, 221, 255];
	const colors = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => [r, g, b])));
	for (const ink of colors)
		for (const ground of colors) {
			const read = readable(ink, ground);
			if (contrast(ink, ground) >= READABLE) assert.equal(read, ink);
			else assert.ok(contrast(read, ground) >= READABLE, `${ink} on ${ground}: ${read}`);
		}
});
