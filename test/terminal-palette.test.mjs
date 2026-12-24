// The terminal's colours: Pi's are the ones this Pi Roam computes on the theme's canvas, the theme's can be read.

import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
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

test("Pi's colours are the ones it computes on this theme", async () => {
	// Node runs no TypeScript inside node_modules: Pi's three files from a folder outside it.
	const folder = mkdtempSync(join(tmpdir(), "quangthai-theme-"));
	try {
		for (const name of ["terminal-palette.ts", "color-levels.ts", "color-space.ts"])
			cpSync(
				fileURLToPath(
					new URL(`../node_modules/@earendil-works/pi-roam/plugins/terminals/${name}`, import.meta.url),
				),
				join(folder, name),
			);
		const { terminalPalette } = await import(pathToFileURL(join(folder, "terminal-palette.ts")).href);
		for (const [scheme, { text, canvas }] of Object.entries(pages)) {
			const number = (hex) => Number.parseInt(hex.slice(1), 16);
			const { ansi } = terminalPalette({ foreground: number(text), background: number(canvas) });
			assert.equal(ansi.map((color) => color.toString(16).padStart(6, "0")).join(" "), PALETTES[scheme].pi);
		}
	} finally {
		rmSync(folder, { recursive: true, force: true });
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
