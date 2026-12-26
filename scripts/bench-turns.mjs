// Pass the baseline checkout's conversation directory. No live session needed.
import assert from "node:assert/strict";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { filesOf, linesOf } from "../conversation/turn-files.ts";
import { TurnHistory } from "../conversation/turn-history.ts";

const base = await import(pathToFileURL(join(process.argv[2], "turn-history.ts")).href);
const old = await import(pathToFileURL(join(process.argv[2], "turn-files.ts")).href);
const patch = "--- a\n+++ b\n@@ -1 +1 @@\n-old\n+new\n+more\n";
function session(count) {
	const rows = [],
		keys = [];
	const add = (kind, model) =>
		rows.push({ kind, id: rows.length + 1, model: [{ ...model, timestamp: rows.length + 1 }] });
	for (let i = 0; i < count; i++) {
		add("pi.harness.input", {});
		add("pi.assistant", { content: [{ type: "toolCall", id: i, arguments: { path: `src/file${i}.ts` } }] });
		add("pi.tool-result", { toolName: "edit", toolCallId: i, details: { patch } });
		add("pi.assistant", { content: [] });
		keys.push(`a:${rows.length}`);
	}
	return { rows, keys: keys.reverse() };
}
async function cards(data, History, files) {
	let reads = 0;
	const history = new History({
		entries: async ({ maxEntry = data.rows.length, limit }) => {
			reads++;
			return { items: data.rows.slice(Math.max(0, maxEntry - limit), maxEntry), more: maxEntry > limit };
		},
	});
	const changes = [];
	for (const key of data.keys) {
		const turn = await history.read(key);
		changes.push(files(turn, (p) => p));
	}
	return { changes, reads };
}
console.log("case,size,pair,build,ms");
for (const size of [20, 200, 1000, 50000]) {
	const diff = size === 50000;
	const data = diff ? patch + "-before\n+after\n".repeat((size - 6) / 2) : session(size);
	const run = (next) =>
		diff
			? (next ? linesOf : old.linesOf)(data)
			: cards(data, next ? TurnHistory : base.TurnHistory, next ? filesOf : old.filesOf);
	const expected = await run(false);
	if (!diff) assert.equal(expected.reads, Math.ceil((size * 4) / 60));
	for (let pair = -3; pair < 12; pair++)
		for (const next of pair % 2 ? [true, false] : [false, true]) {
			const start = performance.now();
			const result = await run(next);
			const elapsed = performance.now() - start;
			assert.deepEqual(result, expected);
			if (pair >= 0)
				console.log([diff ? "patch" : "answers", size, pair, next ? "next" : "base", elapsed.toFixed(4)].join(","));
		}
}
