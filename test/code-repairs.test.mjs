// What is drawn over a block of code whose colours were cut short.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CODE_COLORS, repairsOf } from "../conversation/code-repairs.ts";

const of = (name) => `var(--semantic-color-text-code-${name})`;
const line = (...pieces) => pieces.map(([content, name]) => ({ content, color: name && of(name) }));

test("only what differs is drawn over", () => {
	const right = [line(["const", "keyword"], [" a "], ["=", "punctuation"], [" b"]), line(["f", "function"])];
	assert.deepEqual(repairsOf(right, right), []);
	const cut = [line(["const", "keyword"], [" a = b"]), line(["f", "function"])];
	assert.deepEqual(repairsOf(cut, right), [{ line: 0, from: 8, to: 9, color: "punctuation" }]);
});

test("a colour split in two is the same colour, and other text is left alone", () => {
	assert.deepEqual(repairsOf([line(["ab", "string"])], [line(["a", "string"], ["b", "string"])]), []);
	assert.deepEqual(repairsOf([line(["ab", "string"])], [line(["ac", "type"])]), []);
	assert.deepEqual(repairsOf([line(["ab", "string"]), line(["c"])], [line(["ab", "string"])]), []);
});

test("a repair crossing several runs leaves the following matching runs alone", () => {
	const drawn = line(["a", "string"], ["b"], ["c", "type"], ["de", "keyword"], ["f"]);
	const wanted = line(["abc", "string"], ["d", "keyword"], ["e", "type"], ["f"]);
	assert.deepEqual(repairsOf([drawn], [wanted]), [
		{ line: 0, from: 0, to: 3, color: "string" },
		{ line: 0, from: 4, to: 5, color: "type" },
	]);
});

test("every colour has its look", () => {
	const css = readFileSync(new URL("../styles/markdown.css", import.meta.url), "utf8");
	for (const name of CODE_COLORS) assert.ok(css.includes(`::highlight(quangthai-code-${name})`), name);
});
