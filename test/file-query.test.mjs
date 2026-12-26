import assert from "node:assert/strict";
import { test } from "node:test";
import { fileQuery } from "../panes/file-query.ts";

test("file queries respect root boundaries, slashes and editor positions", () => {
	for (const query of [
		"./app/View.tsx",
		"app\\View.tsx:12",
		"C:\\work\\app\\View.tsx:12:5",
		'"c:/work/app/View.tsx"',
	]) {
		const match = fileQuery(query, "C:\\work");
		assert.equal(match("View.tsx", "app/View.tsx"), "exact");
		assert.equal(match("app", "app", true), "expand");
		assert.equal(match("app", "app", false), undefined);
	}
	assert.equal(fileQuery("/work2/file.ts", "/work")("file.ts", "file.ts"), undefined);
	assert.equal(fileQuery("./app/main.ts", "/work")("main.ts", "src/app/main.ts"), undefined);
	assert.equal(fileQuery("app/main.ts", "/work")("main.ts", "src/app/main.ts"), "partial");
	assert.equal(fileQuery("café", "/work")("cafe\u0301", "app/café"), "exact");
});
