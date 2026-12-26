import assert from "node:assert/strict";
import { test } from "node:test";
import { CODE_COLORS, repairsOf } from "../conversation/code-repairs.ts";

const token = (content, name) => ({ content, color: `var(--semantic-color-text-code-${name})` });

test("repairs preserve token names and UTF-16 offsets across matching and missing lines", () => {
	const same = [token("skip", "function")];
	const drawn = [same, [{ content: "😀" }], same, [token("skip", "keyword")]];
	const right = [same, [token("😀", "string")], same];
	const expected = [{ line: 1, from: 0, to: 2, color: "string" }];
	for (const name of CODE_COLORS) {
		drawn.push([token("a", name === "plain" ? "type" : "plain")]);
		right[drawn.length - 1] = [token("a", name)];
		expected.push({ line: drawn.length - 1, from: 0, to: 1, color: name });
	}
	assert.deepEqual(repairsOf(drawn, right), expected);
});

test("unknown colours stay plain and white space alone needs no repair", () => {
	const drawn = [[token("abc ", "keyword")]];
	const right = [[token("a", "unknown"), { content: "b" }, { content: "c", color: "red" }, token(" ", "type")]];
	assert.deepEqual(repairsOf(drawn, right), [{ line: 0, from: 0, to: 3, color: "plain" }]);
});
