// Which language each block of code in an answer is named by.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { codesIn, languagesOf } from "../conversation/code-languages.ts";

const named = (markdown) => codesIn(markdown).map(({ code, language }) => `${language}:${code}`);

test("reuses completed Markdown, distinguishes edits and evicts older answers", () => {
	const original = "~~~ts\nconst a = 1;\n~~~";
	const parsed = codesIn(original);
	assert.equal(codesIn(original), parsed);
	assert.deepEqual(named(original.replace("ts", "js")), ["js:const a = 1;"]);
	for (let i = 0; i < 33; i++) codesIn(`${i}\n\n${original}`);
	assert.notEqual(codesIn(original), parsed);
});

test("finds every block of code, wherever it stands", () => {
	assert.deepEqual(
		named(
			[
				"```JS title=a.js\nlet a;\n```",
				"- one\n\n  ~~~py\n  b = 1\n  ~~~",
				"> ```\n> plain\n> ```",
				"    indented",
				"<details>\n\n```sh\nls\n```\n\n</details>",
				"Words with `code`.",
			].join("\n\n"),
		),
		["js:let a;", "py:b = 1", "text:plain", "text:indented", "sh:ls"],
	);
	assert.deepEqual(named("````md\n```js\nx\n```\n````"), ["md:```js\nx\n```"]);
	assert.deepEqual(named("```js\nlet a;"), ["js:let a;"]);
});

test("names a block only by its own code, in order", () => {
	const codes = [
		{ code: "a", language: "js" },
		{ code: "a", language: "ts" },
		{ code: "b", language: "py" },
	];
	assert.deepEqual(languagesOf(["a", "a", "b"], codes), ["js", "ts", "py"]);
	assert.deepEqual(languagesOf(["a", "other", "b"], codes), ["js", undefined, "py"]);
	assert.deepEqual(languagesOf(["b", "a"], codes), ["py", undefined]);
	assert.deepEqual(languagesOf(["a"], []), [undefined]);
});

test("the head of a block names only attributes this Pi Roam draws", () => {
	const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
	const elanor = "node_modules/@earendil-works/elanor-react/dist";
	const transcript = "node_modules/@earendil-works/pi-roam/plugins/transcript";
	const drawn = [
		`${elanor}/code-snippet/code-snippet.js`,
		`${elanor}/copy-button/copy-button.js`,
		`${transcript}/answer-markdown.tsx`,
		`${transcript}/rows/answer-row.tsx`,
		`${transcript}/list/plain-list.tsx`,
	]
		.map(read)
		.join("\n");
	const used = new Set([...read("conversation/code-blocks.tsx").matchAll(/\[(data-[a-z-]+)/g)].map((m) => m[1]));
	assert.ok(used.size >= 5);
	assert.deepEqual(
		[...used].filter((name) => !drawn.includes(name)),
		[],
	);
});
