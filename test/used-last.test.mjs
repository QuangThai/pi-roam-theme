import assert from "node:assert/strict";
import { test } from "node:test";
import { usedLast } from "../conversation/used-last.ts";

test("the model used last comes first, once, the one before it kept, four at most", () => {
	assert.deepEqual(usedLast([], "b", "a"), ["b", "a"]);
	assert.deepEqual(usedLast(["b", "a"], "a", "b"), ["a", "b"]);
	assert.deepEqual(usedLast(["a", "b", "c", "d"], "e", "a"), ["e", "a", "b", "c"]);
	assert.deepEqual(usedLast(["a"], undefined), ["a"]);
});
