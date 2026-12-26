// Pass the previous checkout's panes/table-words.ts. No Pi instance or user files needed.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import * as current from "../panes/table-words.ts";

const base = await import(pathToFileURL(process.argv[2]).href);
const queries = ["h", "hà", "hà n", "hà nộ", "HÀ NỘI".normalize("NFD"), "hà", "x", "xy", ""];
const elapsed = (start) => (performance.now() - start).toFixed(3);
console.log("rows,round,build,parse_ms,first_filter_ms,edits_ms");
for (const size of [1000, 25000]) {
	const csv = Array.from(
		{ length: size },
		(_, i) =>
			`${i},Student ${i},${i % 10 ? "London" : "Hà Nội"},${i % 11 ? "Science" : '"A, ""B"""'},${i % 93},2026-12-26`,
	).join("\r\n");
	const rows = base.tableOf(csv);
	assert.deepEqual(current.tableOf(csv), rows);
	const expected = queries.map((query) => base.matchingRows(rows, query));
	for (let round = -2; round < 8; round++) {
		for (const api of round % 2 ? [current, base] : [base, current]) {
			global.gc?.();
			const start = performance.now();
			const parsed = api.tableOf(csv);
			const parse = elapsed(start);
			assert.equal(parsed.length, size);
			const filter = api.tableFilter?.(parsed) ?? ((query) => api.matchingRows(parsed, query));
			const first = performance.now();
			const results = [filter(queries[0])];
			const initial = elapsed(first);
			const edits = performance.now();
			for (let i = 1; i < queries.length; i++) results.push(filter(queries[i]));
			const rest = elapsed(edits);
			assert.deepEqual(results, expected);
			if (round >= 0) console.log([size, round, api === base ? "base" : "current", parse, initial, rest].join(","));
		}
	}
}
