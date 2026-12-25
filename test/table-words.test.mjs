import assert from "node:assert/strict";
import { test } from "node:test";
import { betweenOf, isNumber, tableOf } from "../panes/table-words.ts";

test("cells in quotes hold separators, line ends and quotes", () => {
	assert.deepEqual(tableOf('a,b\r\n"x, y","say ""hi""\nthere"\r\n'), [
		["a", "b"],
		["x, y", 'say "hi"\nthere'],
	]);
});

test("semicolons and tabs separate too, and a mark at the file's start is no text", () => {
	assert.equal(betweenOf('"a,b,c";d\n1,2,3'), ";");
	assert.deepEqual(tableOf("\uFEFFa\tb\n1\t"), [
		["a", "b"],
		["1", ""],
	]);
});

test("empty lines are left out, and an empty file has no rows", () => {
	assert.deepEqual(tableOf("a\n\nb"), [["a"], ["b"]]);
	assert.deepEqual(tableOf(""), []);
});

test("numbers are told from words and dates", () => {
	for (const one of ["12", "-3.5", "1,200", "40%", "$9"]) assert.ok(isNumber(one), one);
	for (const one of ["", "2026-12-26", "v2", "-"]) assert.ok(!isNumber(one), one);
});
