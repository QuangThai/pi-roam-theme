import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const script = fileURLToPath(new URL("../scripts/bench-bundle.mjs", import.meta.url));
const run = (...files) => spawnSync(process.execPath, [script, ...files], { encoding: "utf8" });
const theme = 'chordFacet("quangthai-theme","hash",(function () {\n"Tiếng Việt";\n})\n\n);\n';
const other = theme.replace("quangthai-theme", "other");
const rules = ":root{--th-canvas:white}";
const map = "/*# sourceMappingURL=data:application/json;base64,e30= */\n";

test("bundle report isolates one facet, counts UTF-8 and separates the inline map without printing captures", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "ink-bundle-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const save = (name, text) => {
		const path = join(dir, name);
		writeFileSync(path, text);
		return path;
	};
	const baseline = save("base", JSON.stringify({ js: other + theme + other, css: rules + map }));
	const revised = save("next", JSON.stringify({ js: theme, css: rules }));
	const result = run(baseline, revised);
	assert.equal(result.status, 0, result.stderr);
	assert.ok(!result.stdout.includes("Tiếng Việt"));
	const [a, b] = result.stdout.trim().split("\n").map(JSON.parse);
	assert.equal(a.themeJs.bytes, Buffer.byteLength(theme));
	assert.equal(a.themeJs.gzip9, gzipSync(theme, { level: 9 }).length);
	assert.deepEqual(a.themeJs, b.themeJs);
	assert.equal(a.total.bytes, Buffer.byteLength(theme + rules + map));
	assert.equal(a.inlineMapCost.bytes, map.length);
	assert.equal(a.inlineMapCost.gzip9, a.total.gzip9 - b.total.gzip9);
	assert.deepEqual(b.inlineMapCost, { bytes: 0, gzip9: 0 });

	const invalid = run(
		save("private", "private input"),
		save("duplicate", JSON.stringify({ js: theme + theme, css: rules })),
	);
	assert.equal(invalid.status, 1);
	assert.equal(invalid.stdout, "");
	assert.doesNotMatch(invalid.stderr, /private|Tiếng Việt/);
	assert.match(invalid.stderr, /Capture 2/);
});
