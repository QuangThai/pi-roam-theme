// Pass the baseline checkout's panes/table-words.ts. Each sample sorts in both directions.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import * as next from "../panes/table-words.ts";

const base = await import(pathToFileURL(process.argv[2]).href);
console.log("rows,case,pair,build,ms");
for (const size of [1000, 25000]) {
	const rows = Array.from({ length: size }, (_, i) => {
		const n = (i * 73) % 997;
		return [
			String(n),
			i % 10 ? "London" : "Hà Nội",
			`Student ${i + 1}`,
			`${n},50`,
			`${String(n)}.25`,
			i === size - 1 ? "N/A" : String(n),
		];
	});
	for (const [column, name] of ["integer", "city", "name", "comma", "dot", "mixed"].entries()) {
		const expected = [false, true].map((descending) => base.matchingRows(rows, "", { column, descending }));
		for (let i = -3; i < 10; i++)
			for (const api of i % 2 ? [next, base] : [base, next]) {
				const start = performance.now();
				const result = [false, true].map((descending) => api.matchingRows(rows, "", { column, descending }));
				const ms = performance.now() - start;
				for (const [j, list] of result.entries())
					assert.ok(list.length === size && list.every((row, index) => row === expected[j][index]));
				if (i >= 0) console.log([size, name, i, api === base ? "base" : "next", ms.toFixed(3)].join(","));
			}
	}
}
