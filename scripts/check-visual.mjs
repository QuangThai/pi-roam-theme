// Use the same idle lab session for all three visual suites.
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		palettes: { type: "string", default: "all" },
		"pane-title": { type: "string" },
	},
});
const [mode, title] = positionals;
if (positionals.length !== 2 || !["baseline", "compare"].includes(mode) || !title.trim())
	throw Error('Expected baseline|compare "chat title" [--pane-title=project] [--palettes=all|ink,tide]');

for (const [name, ...options] of [
	["visual-regression", `--palettes=${values.palettes}`],
	["visual-surfaces", `--pane-title=${values["pane-title"] ?? title}`],
	["bench-zoom"],
]) {
	const result = spawnSync(process.execPath, [`scripts/${name}.mjs`, mode, title, ...options], {
		stdio: "inherit",
	});
	if (result.error) throw result.error;
	if (result.status !== 0) process.exitCode = 1;
}
