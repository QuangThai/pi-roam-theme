import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("the local report compares warm samples and excludes private benchmark fields", (t) => {
	const cwd = mkdtempSync(join(tmpdir(), "ink-report-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const script = fileURLToPath(new URL("../scripts/report.mjs", import.meta.url));
	for (const [name, ms] of [
		["metrics-baseline", 100],
		["metrics", 125],
	]) {
		const dir = join(cwd, "shots", name);
		mkdirSync(dir, { recursive: true });
		const rows = Array.from({ length: 6 }, (_, round) =>
			JSON.stringify({ round, session: 0, content: round ? ms : 980, title: "secret-title" }),
		);
		writeFileSync(join(dir, "performance.jsonl"), rows.join("\n"));
	}
	execFileSync(process.execPath, [script], { cwd });
	const report = readFileSync(join(cwd, "shots/report.html"), "utf8");
	assert.ok(report.includes("100 → 125 ms"));
	assert.ok(!report.includes("secret-title"));
});
