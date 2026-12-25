import assert from "node:assert/strict";
import { it } from "node:test";
import { numbersBeside, rowOf, spotAt } from "../panes/line-rows.ts";

it("a number stands at its line's first row", () => {
	assert.equal(numbersBeside([1, 3, 1]), "1\n2\n\n\n3\n");
});

it("the place read is the same line wrapped and not", () => {
	const rows = [1, 3, 2, 1];
	assert.deepEqual(spotAt(4.5, rows), { line: 2, into: 0.5 });
	assert.equal(rowOf({ line: 2, into: 0.5 }, rows), 4.5);
	assert.equal(rowOf(spotAt(2, undefined), rows), 4);
	// Well into a long line: unwrapped, no further than the line itself.
	assert.equal(rowOf(spotAt(3.5, rows), undefined), 2);
	assert.equal(spotAt(99, rows).line, 3);
});
