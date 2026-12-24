// The Pi this theme is tried on, named "theme-lab", never the default one people work with:
//   npm run lab -- start | stop | status | apply | link | on | off
//   npm run deploy [-- <name>]: into the Pi people work with ("default", or the one named), and applies it when it runs
// `link` prints a new sign-in link; `on` and `off` switch the theme. `start` and `apply` copy the plugin into that Pi's own plugins folder first.

import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const verb = process.argv[2] ?? "status";
const PI = verb === "deploy" ? (process.argv[3] ?? "default") : "theme-lab";
const PORT = "8810";
/** The folders the plugin is made of: a new one goes here too. */
const FOLDERS = ["conversation", "fonts", "icons", "panes", "session-bar", "settings", "sidebar", "styles", "terminal"];
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(root, "node_modules", "@earendil-works", "pi-roam", "dist", "pi-roam.js");

/**
 * The Node Pi needs: this one, or 26 from npm, by its own path. Not `npx … node pi-roam.js`: Pi would inherit npx's folder
 * at the front of its PATH and hand it to every terminal, where `node` is then npx's, which says nothing in PowerShell.
 */
function nodeForPi() {
	if (Number(process.versions.node.split(".")[0]) >= 26) return process.execPath;
	const found = spawnSync('npx -y -p node@26.15.1 -- node -p "process.execPath"', { encoding: "utf8", shell: true });
	const path = found.stdout?.trim();
	if (!path || !existsSync(path)) throw new Error(`npx found no Node 26: ${found.stderr}`);
	return path;
}
let node;

function pi(args, read = false) {
	node ??= nodeForPi();
	const io = read ? "pipe" : "inherit";
	return spawnSync(node, [bin, ...args, "--pi", PI], { encoding: "utf8", stdio: ["inherit", io, io] });
}

function copy() {
	const plugins = /^plugins\s+(.+?)\s*$/m.exec(pi(["paths"], true).stdout ?? "")?.[1];
	if (!plugins || (PI === "theme-lab" && !plugins.includes(PI)))
		throw new Error(`${PI}'s plugins folder is unknown: ${plugins}`);
	const folder = join(plugins, "quangthai-theme");
	if (existsSync(folder) && JSON.parse(readFileSync(join(folder, "plugin.json"), "utf8")).name !== "quangthai.theme")
		throw new Error(`${folder} is not this plugin`);
	rmSync(folder, { recursive: true, force: true });
	mkdirSync(folder, { recursive: true });
	for (const file of readdirSync(root))
		if (/\.(tsx?|md)$/.test(file) || ["plugin.json", "package.json", "LICENSE", ...FOLDERS].includes(file))
			cpSync(join(root, file), join(folder, file), { recursive: true });
}

if (verb === "deploy") {
	copy();
	if (/^running/m.test(pi(["status"], true).stdout ?? "")) process.exit(pi(["apply"]).status ?? 1);
	console.log("Pi isn't running: it loads the theme when it starts.");
	process.exit(0);
}
if (!["start", "stop", "status", "apply", "link", "on", "off"].includes(verb)) {
	console.error("npm run lab -- start | stop | status | apply | link | on | off");
	process.exit(2);
}
if (verb === "start" || verb === "apply") copy();
if (verb === "on" || verb === "off") process.exit(pi(["plugin", verb, "quangthai.theme"]).status ?? 1);
process.exit(pi(["start", "link"].includes(verb) ? ["start", "--port", PORT] : [verb]).status ?? 1);
