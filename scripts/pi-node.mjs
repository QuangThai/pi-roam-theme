// The Node Pi Roam needs, for a computer whose own is older: `node scripts/pi-node.mjs <what node is given>`.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const minimum = "26.15.1";

export function supportsPiNode(version) {
	const parts = version.split(".").map(Number);
	const required = minimum.split(".").map(Number);
	for (let i = 0; i < required.length; i++) {
		if (parts[i] !== required[i]) return parts[i] > required[i];
	}
	return true;
}

/**
 * This Node, or 26 from npm, by its own path. Not `npx … node pi-roam.js`: Pi would inherit npx's folder at the front of
 * its PATH and hand it to every terminal, where `node` is then npx's, which says nothing in PowerShell.
 */
export function nodeForPi() {
	if (supportsPiNode(process.versions.node)) return process.execPath;
	const found = spawnSync(`npx -y -p node@${minimum} -- node -p "process.execPath"`, {
		encoding: "utf8",
		shell: true,
	});
	const path = found.stdout?.trim();
	if (!path || !existsSync(path)) throw new Error(`npx found no Node 26: ${found.stderr}`);
	return path;
}

if (process.argv[1] === fileURLToPath(import.meta.url))
	process.exit(spawnSync(nodeForPi(), process.argv.slice(2), { stdio: "inherit" }).status ?? 1);
