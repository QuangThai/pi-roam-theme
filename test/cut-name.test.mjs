import assert from "node:assert/strict";
import { test } from "node:test";
import { apart, cutName } from "../session-bar/cut-name.ts";

test("a file a name starts with stands apart from the words", () => {
	assert.equal(apart("@chart.png @marks.jsWhich colour?"), "@chart.png @marks.js Which colour?");
	assert.equal(apart("@chart.pngwhat is this"), "@chart.png what is this");
	assert.equal(apart("@a.png@b.pngđây là gì"), "@a.png @b.png đây là gì");
	assert.equal(apart("@data.jsonShow it"), "@data.json Show it");
});

test("other names stay as they are", () => {
	for (const name of [
		"@marks.js Which colour?",
		"@log.jsonl",
		"@page.html and @vite.config.ts",
		"Fix a.jsWhich",
		"@Anna hello",
		"mail me@site.com Now",
	])
		assert.equal(apart(name), name);
});

test("a name Pi cut ends in dots, also where a space was put into it", () => {
	const name = `@marks.js${"Which ".repeat(20)}`.slice(0, 100);
	assert.equal(cutName(name), `@marks.js ${name.slice(9)}…`);
	assert.equal(cutName("Short"), "Short");
});
