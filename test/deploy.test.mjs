import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { supportsPiNode } from "../scripts/pi-node.mjs";

function fixture(t) {
	const root = mkdtempSync(join(tmpdir(), "inkwell-test-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
	git("init", "-b", "main");
	git("config", "user.name", "Test");
	git("config", "user.email", "test@example.invalid");
	git("config", "commit.gpgsign", "false");
	const bin = join(root, "node_modules/@earendil-works/pi-roam/dist");
	mkdirSync(bin, { recursive: true });
	mkdirSync(join(root, "scripts"));
	copyFileSync(new URL("../scripts/lab.mjs", import.meta.url), join(root, "scripts/lab.mjs"));
	writeFileSync(join(root, "scripts/pi-node.mjs"), "export const nodeForPi = () => process.execPath;");
	writeFileSync(
		join(bin, "pi-roam.js"),
		`const verb = process.argv[2];
  const fault = process.env.FAULT;
  if (verb === "paths") {
   console.log("plugins " + process.cwd() + "/" + process.argv.at(-1));
   if (fault === "paths") process.exit(2);
  }
  if (verb === "status") {
   if (fault === "unknown") process.exit(0);
   if (fault === "status") { console.log("running"); process.exit(2); }
   if (fault === "running" || fault === "apply") console.log("running  pid 123");
   else { console.log("not running"); process.exit(1); }
  }
  if (verb === "apply") {
   console.log("applied");
   if (fault === "apply") process.exit(3);
  }`,
	);
	writeFileSync(
		join(root, "inject.mjs"),
		`
  import fs from "node:fs";
  import { syncBuiltinESMExports } from "node:module";
  import { basename } from "node:path";
  const fault = process.env.FAULT;
  const { renameSync, cpSync } = fs;
  fs.cpSync = (src, ...args) => {
   if (fault === "copy" && basename(src) === "web.tsx") throw Error("injected copy failure");
   return cpSync(src, ...args);
  };
  fs.renameSync = (src, dest) => {
   if (basename(dest) === "quangthai-theme" && (fault === "rollback" || (fault === "swap" && basename(src) === "staged")))
    throw Error("injected swap failure");
   return renameSync(src, dest);
  };
  syncBuiltinESMExports();
 `,
	);
	writeFileSync(join(root, "plugin.json"), '{"name":"quangthai.theme"}');
	const invoke = (fault, ...args) =>
		spawnSync(process.execPath, ["--import", "./inject.mjs", "scripts/lab.mjs", ...args], {
			cwd: root,
			encoding: "utf8",
			env: { ...process.env, FAULT: fault },
		});
	const deploy = (...args) => invoke("", ...args);
	const live = join(root, "default/quangthai-theme");
	const commit = (name) => {
		writeFileSync(join(root, "web.tsx"), name);
		git("add", "web.tsx");
		git("commit", "-m", name);
	};
	const run = (...args) => {
		const result = deploy(...args);
		assert.equal(result.status, 0, result.stderr);
	};
	return { root, git, deploy, invoke, live, commit, run };
}

test("live deploy rejects stale and divergent history before replacing any files, while lab stays independent", (t) => {
	const { root, git, deploy, live, commit, run } = fixture(t);
	const manifest = join(root, "package.json");
	const original = '{ "scripts": { "verify": "node check.js" }, "type": "module" }\n';
	writeFileSync(manifest, original);
	commit("base");
	git("branch", "old");
	commit("current");
	run("deploy");
	const installed = join(live, "package.json");
	assert.equal(readFileSync(installed, "utf8"), original);
	const updated = JSON.parse(original);
	updated.scripts["verify:ui"] = "node ui.js";
	writeFileSync(manifest, JSON.stringify(updated));
	run("deploy");
	assert.equal(readFileSync(installed, "utf8"), original, "preserve exact bytes for verification-only edits");
	updated.dependencies = { example: "1.0.0" };
	writeFileSync(manifest, JSON.stringify(updated));
	run("deploy");
	assert.equal(readFileSync(installed, "utf8"), JSON.stringify(updated), "never hide a dependency change");
	const marker = join(live, ".inkwell-revision");
	assert.equal(readFileSync(marker, "utf8").trim(), git("rev-parse", "HEAD"));
	git("switch", "--quiet", "old");
	commit("unrelated");
	assert.match(deploy("deploy").stderr, /Deploy blocked.*refs\/heads\/main/);
	assert.equal(readFileSync(join(live, "web.tsx"), "utf8"), "current");
	run("apply");
	assert.equal(readFileSync(join(root, "theme-lab/quangthai-theme/web.tsx"), "utf8"), "unrelated");
	git("switch", "--quiet", "main");
	git("switch", "--quiet", "-c", "new");
	commit("advance");
	run("deploy");
	git("switch", "--quiet", "main");
	assert.match(deploy("deploy").stderr, /Deploy blocked/);
	assert.equal(readFileSync(join(live, "web.tsx"), "utf8"), "advance");
	assert.equal(existsSync(join(root, "default/.quangthai-theme-deploy.lock")), false);
});

test("copy and swap failures preserve live files and revision, including a recoverable backup if rollback fails", (t) => {
	const { root, git, invoke, live, commit, run } = fixture(t);
	commit("base");
	run("deploy");
	const before = git("rev-parse", "HEAD");
	commit("next");
	const lock = join(root, "default/.quangthai-theme-deploy.lock");
	const checkOriginal = (folder) => {
		assert.equal(readFileSync(join(folder, "web.tsx"), "utf8"), "base");
		assert.equal(readFileSync(join(folder, ".inkwell-revision"), "utf8").trim(), before);
	};
	for (const fault of ["paths", "copy", "swap"]) {
		const result = invoke(fault, "deploy");
		assert.notEqual(result.status, 0);
		assert.match(result.stderr, new RegExp(`${fault} fail`));
		checkOriginal(live);
		assert.ok(!existsSync(lock));
	}
	const failed = invoke("rollback", "deploy");
	assert.notEqual(failed.status, 0);
	assert.match(failed.stderr, /rollback failed.*backup/);
	checkOriginal(join(lock, "backup"));
	assert.equal(readFileSync(join(lock, "staged/.inkwell-revision"), "utf8").trim(), git("rev-parse", "HEAD"));
});

test("deploy distinguishes stopped, running, status failures and apply failures", (t) => {
	const { invoke, commit } = fixture(t);
	commit("base");
	const stopped = invoke("", "deploy");
	assert.equal(stopped.status, 0, stopped.stderr);
	assert.match(stopped.stdout, /isn't running/);
	const running = invoke("running", "deploy");
	assert.equal(running.status, 0, running.stderr);
	assert.match(running.stdout, /applied/);
	for (const fault of ["status", "unknown"]) {
		const result = invoke(fault, "deploy");
		assert.notEqual(result.status, 0);
		assert.match(result.stderr, /status failed/);
		assert.doesNotMatch(result.stdout, /applied|isn't running/);
	}
	const failed = invoke("apply", "deploy");
	assert.equal(failed.status, 3);
	assert.match(failed.stderr, /copied.*apply failed/);
});

test("the Pi launcher checks the entire minimum Node version", () => {
	for (const version of ["24.11.1", "26.0.0", "26.14.9", "26.15.0"])
		assert.equal(supportsPiNode(version), false, version);
	for (const version of ["26.15.1", "26.15.2", "26.16.0", "27.0.0"])
		assert.equal(supportsPiNode(version), true, version);
});
