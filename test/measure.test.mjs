import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("metric collection preserves the last successful run on error and forwards title arguments literally", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "theme-metrics-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	mkdirSync(join(dir, "scripts"));
	const script = fileURLToPath(new URL("../scripts/measure.mjs", import.meta.url));
	const run = (...args) => spawnSync(process.execPath, [script, "memory", ...args], { cwd: dir, encoding: "utf8" });
	const bench = join(dir, "scripts", "bench-switch.mjs");
	const folder = join(dir, "shots", "metrics");
	const read = () => JSON.parse(readFileSync(join(folder, "memory.jsonl"), "utf8"));
	writeFileSync(bench, "console.log(JSON.stringify(process.argv.slice(2)))");
	const names = ["Hà Nội", "a & b", "third"];
	assert.equal(run(...names).status, 0);
	assert.deepEqual(read(), ["--scroll", "--minutes=60", ...names]);
	assert.equal(run("--minutes=3", ...names).status, 0);
	for (const code of ["console.log('{}');process.exitCode=1", "console.log('bad data')", ""]) {
		writeFileSync(bench, code);
		assert.notEqual(run().status, 0);
		assert.deepEqual(read(), ["--scroll", "--minutes=3", ...names]);
		assert.deepEqual(readdirSync(folder), ["memory.jsonl"]);
	}
});
