import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

test("live deploy rejects stale and divergent history before replacing any files, while lab stays independent", (t) => {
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
		'if(process.argv[2]==="paths")console.log("plugins "+process.cwd()+"/"+process.argv.at(-1));',
	);
	writeFileSync(join(root, "plugin.json"), '{"name":"quangthai.theme"}');
	const deploy = (...args) =>
		spawnSync(process.execPath, ["scripts/lab.mjs", ...args], { cwd: root, encoding: "utf8" });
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
