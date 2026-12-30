// The Pi this theme is tried on, named "theme-lab", never the default one people work with:
//   npm run lab -- start | stop | status | apply | link | on | off
//   npm run deploy [-- <name>]: into the Pi people work with ("default", or the one named), and applies it when it runs
// `link` prints a new sign-in link; `on` and `off` switch the theme. `start` and `apply` copy the plugin into that Pi's own plugins folder first.

import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { nodeForPi } from "./pi-node.mjs";

const verb = process.argv[2] ?? "status";
const PI = verb === "deploy" ? (process.argv[3] ?? "default") : "theme-lab";
/** One nothing else listens on: another app that answers there while the lab is off, with a 401, signs its pages out. */
const PORT = "8840";
/** The folders the plugin is made of: a new one goes here too. */
const FOLDERS = [
	"conversation",
	"fonts",
	"icons",
	"page",
	"palettes",
	"panes",
	"registration",
	"session-bar",
	"settings",
	"sidebar",
	"styles",
	"terminal",
];
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const bin = join(root, "node_modules", "@earendil-works", "pi-roam", "dist", "pi-roam.js");

let node;

function pi(args, read = false) {
	node ??= nodeForPi();
	const io = read ? "pipe" : "inherit";
	return spawnSync(node, [bin, ...args, "--pi", PI], { encoding: "utf8", stdio: ["inherit", io, io] });
}

function git(...args) {
	return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

// A newer timestamp or a clean checkout doesn't mean this branch contains the live changes.
function checkSource(folder) {
	const head = git("rev-parse", "--verify", "HEAD^{commit}");
	const branches = git("for-each-ref", "--format=%(refname)", "refs/heads/main", "refs/remotes/origin/main")
		.split("\n")
		.filter(Boolean);
	if (!branches.length) throw new Error("Cannot verify main. Fetch main before deploying.");
	const marker = join(folder, ".inkwell-revision");
	if (existsSync(marker)) {
		const live = readFileSync(marker, "utf8").trim();
		if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(live)) throw new Error(`Invalid deployment revision in ${marker}`);
		branches.push(live);
	}
	for (const ref of branches) {
		const check = spawnSync("git", ["merge-base", "--is-ancestor", ref, head], { cwd: root });
		if (check.status !== 0) {
			throw new Error(
				`Deploy blocked for ${PI}. Cannot confirm that ${head.slice(0, 8)} includes ${ref}. Fetch and integrate the missing history or use npm run lab -- apply.`,
			);
		}
	}
	return head;
}

function copy() {
	const plugins = /^plugins\s+(.+?)\s*$/m.exec(pi(["paths"], true).stdout ?? "")?.[1];
	if (!plugins || (PI === "theme-lab" && !plugins.includes(PI)))
		throw new Error(`${PI}'s plugins folder is unknown: ${plugins}`);
	const folder = join(plugins, "quangthai-theme");
	if (existsSync(folder) && JSON.parse(readFileSync(join(folder, "plugin.json"), "utf8")).name !== "quangthai.theme")
		throw new Error(`${folder} is not this plugin`);
	if (PI === "theme-lab") return replace(folder);
	mkdirSync(plugins, { recursive: true });
	// Serialize the revision check and copy across worktrees targeting this Pi.
	const lock = join(plugins, ".quangthai-theme-deploy.lock");
	mkdirSync(lock);
	try {
		const head = checkSource(folder);
		replace(folder);
		writeFileSync(join(folder, ".inkwell-revision"), `${head}\n`);
	} finally {
		rmdirSync(lock);
	}
}

// Pi watches the exact manifest bytes. The verification commands run only in
// the checkout; do not make a running Pi reinstall for those edits alone.
function deployedManifest(folder) {
	const source = join(root, "package.json");
	if (!existsSync(source)) return;
	const next = readFileSync(source);
	const path = join(folder, "package.json");
	if (!existsSync(path)) return next;
	const previous = readFileSync(path);
	const comparable = (bytes) => {
		const manifest = JSON.parse(bytes.toString());
		for (const key of Object.keys(manifest.scripts ?? {})) {
			if (key === "verify" || key.startsWith("verify:")) delete manifest.scripts[key];
		}
		return JSON.stringify(manifest);
	};
	return comparable(previous) === comparable(next) ? previous : next;
}

function replace(folder) {
	const manifest = deployedManifest(folder);
	rmSync(folder, { recursive: true, force: true });
	mkdirSync(folder, { recursive: true });
	if (manifest) writeFileSync(join(folder, "package.json"), manifest);
	for (const file of readdirSync(root))
		if (/\.(tsx?|md)$/.test(file) || ["plugin.json", "LICENSE", ...FOLDERS].includes(file))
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
