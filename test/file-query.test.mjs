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

test("pasted diagnostics lead through collapsed folders to the same file", () => {
	for (const query of [
		"app/View.tsx(12,4): error TS2322: Type mismatch",
		"app/View.tsx(12, 4)",
		"app/View.tsx#L12-L17",
		'"app/View.tsx":12:4',
		"at render (C:\\my work\\app\\View.tsx:12:4)",
		"at file:///C:/my%20work/app/View.tsx:12:4",
		"file:///C:/my%20work/app/View.tsx#L12",
	]) {
		const match = fileQuery(query, "C:/my work");
		assert.equal(match("app", "app", true), "expand", query);
		assert.equal(match("View.tsx", "app/View.tsx"), "exact", query);
		assert.equal(match("View.tsx", "other/View.tsx"), undefined, query);
	}
});

test("file locations preserve encoded names and reject unrelated absolute paths", () => {
	assert.equal(fileQuery("file:///work/a%23b%20c.ts", "/work")("a#b c.ts", "a#b c.ts"), "exact");
	assert.equal(fileQuery("file://host/share/app/x.ts", "//host/share")("x.ts", "app/x.ts"), "exact");
	assert.equal(fileQuery("file:///other/x.ts", "/work")("x.ts", "nested/other/x.ts"), undefined);
	assert.equal(fileQuery("file:///work/bad%zz", "/work")("bad", "bad"), undefined);
	assert.equal(fileQuery("Makefile:12", "/work")("Makefile", "Makefile"), "exact");
	for (const name of ["draft (2).ts", "file#notes.md", "notes(1,2).txt"]) {
		assert.equal(fileQuery(name, "/work")(name, name), "exact");
	}
	for (const query of ["./", "/work/"]) assert.equal(fileQuery(query, "/work")("a", "a"), "partial");
	for (const query of ["#L12", ":12:4", '""']) assert.equal(fileQuery(query, "/work")("a", "a"), undefined);
});
