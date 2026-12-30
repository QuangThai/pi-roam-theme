// The Pi this theme is tried on, named "theme-lab", never the default one people work with:
//   npm run lab -- start | stop | status | apply | link | on | off
//   npm run deploy [-- <name>]: into the Pi people work with ("default", or the one named), and applies it when it runs
// `link` prints a new sign-in link; `on` and `off` switch the theme. `start` and `apply` copy the plugin into that Pi's own plugins folder first.

import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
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
	const paths = pi(["paths"], true);
	if (paths.status !== 0 || paths.error) throw new Error(`Pi paths failed for ${PI}: ${paths.error ?? paths.stderr}`);
	const plugins = /^plugins[ \t]+(.+?)[ \t]*$/m.exec(paths.stdout)?.[1];
	if (!plugins || (PI === "theme-lab" && !plugins.includes(PI)))
		throw new Error(`${PI}'s plugins folder is unknown: ${plugins}`);
	const folder = join(plugins, "quangthai-theme");
	mkdirSync(plugins, { recursive: true });
	// Serialize verification and swap across worktrees; both renames stay on this filesystem.
	const lock = join(plugins, ".quangthai-theme-deploy.lock");
	const staged = join(lock, "staged");
	const backup = join(lock, "backup");
	mkdirSync(lock);
	let preserveBackup = false;
	try {
		const installed = existsSync(folder);
		if (installed && JSON.parse(readFileSync(join(folder, "plugin.json"), "utf8")).name !== "quangthai.theme")
			throw new Error(`${folder} is not this plugin`);
		const head = PI === "theme-lab" ? undefined : checkSource(folder);
		stage(staged, deployedManifest(folder));
		if (head) writeFileSync(join(staged, ".inkwell-revision"), `${head}\n`);
		if (installed) renameSync(folder, backup);
		try {
			renameSync(staged, folder);
		} catch (error) {
			if (installed) {
				try {
					renameSync(backup, folder);
				} catch (rollback) {
					preserveBackup = true;
					throw new AggregateError(
						[error, rollback],
						`Swap and rollback failed. Restore ${backup} to ${folder} manually.`,
					);
				}
			}
			throw error;
		}
	} finally {
		if (!preserveBackup) rmSync(lock, { recursive: true, force: true });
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

function stage(folder, manifest) {
	mkdirSync(folder);
	if (manifest) writeFileSync(join(folder, "package.json"), manifest);
	for (const file of readdirSync(root))
		if (/\.(tsx?|md)$/.test(file) || ["plugin.json", "LICENSE", ...FOLDERS].includes(file))
			cpSync(join(root, file), join(folder, file), { recursive: true });
}

function apply() {
	const result = pi(["apply"]);
	if (result.status !== 0) console.error(`Theme copied to ${PI}, but apply failed.`, result.error ?? "");
	process.exit(result.status ?? 1);
}

if (verb === "deploy") {
	copy();
	const status = pi(["status"], true);
	if (!status.error && status.status === 0 && /^running\b/m.test(status.stdout)) apply();
	if (status.error || status.status !== 1 || !/^not running\r?$/m.test(status.stdout ?? ""))
		throw new Error(`Theme copied to ${PI}, but status failed: ${status.error ?? (status.stderr || status.stdout)}`);
	console.log("Pi isn't running: it loads the theme when it starts.");
	process.exit(0);
}
if (!["start", "stop", "status", "apply", "link", "on", "off"].includes(verb)) {
	console.error("npm run lab -- start | stop | status | apply | link | on | off");
	process.exit(2);
}
if (verb === "start" || verb === "apply") copy();
if (verb === "apply") apply();
if (verb === "on" || verb === "off") process.exit(pi(["plugin", verb, "quangthai.theme"]).status ?? 1);
process.exit(pi(["start", "link"].includes(verb) ? ["start", "--port", PORT] : [verb]).status ?? 1);
