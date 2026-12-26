// Pass the baseline checkout's conversation/table-clipboard.ts. No system clipboard access.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { rowsText } from "../conversation/table-clipboard.ts";

const { rowsText: previous } = await import(pathToFileURL(process.argv[2]).href);
const head = ["ID", "Name", "City", "Team", "Points", "Date"];
console.log("rows,case,pair,build,ms");
for (const size of [1000, 25000]) {
	for (const kind of ["plain", "mixed", "formatted"]) {
		const rows = Array.from({ length: size }, (_, i) => {
			const format = kind === "formatted" || (kind === "mixed" && i % 10 === 0);
			return [
				String(i),
				format ? "  A\tB\nC" : `Student ${i}`,
				i % 10 ? "London" : "Hà Nội",
				format ? "=SUM(A1:A2)" : "Design",
				String(i % 93),
				"2026-12-26",
			];
		});
		const expected = previous(head, rows, head.length);
		for (let i = -3; i < 12; i++)
			for (const fn of i % 2 ? [rowsText, previous] : [previous, rowsText]) {
				const start = performance.now();
				const value = fn(head, rows, head.length);
				const elapsed = performance.now() - start;
				assert.equal(value, expected);
				if (i >= 0) console.log([size, kind, i, fn === previous ? "base" : "next", elapsed.toFixed(3)].join(","));
			}
	}
}
