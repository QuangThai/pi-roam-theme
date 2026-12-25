// The 16 terminal colours Pi works out on a page, by Pi's own code: for scripts/palettes.mjs and the tests.

import { cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

/** Answers `(text, canvas) => "414649 ec6067 …"`, both `#rrggbb`. */
export async function piTerminal() {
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
		const number = (hex) => Number.parseInt(hex.slice(1), 16);
		return (text, canvas) =>
			terminalPalette({ foreground: number(text), background: number(canvas) })
				.ansi.map((color) => color.toString(16).padStart(6, "0"))
				.join(" ");
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
}
