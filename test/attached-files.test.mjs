import assert from "node:assert/strict";
import { test } from "node:test";
import { AttachedFiles } from "../conversation/attached-files.ts";

const file = (name, tag) => ({ name, tag });
const tags = (map) => [...map].map(([id, { tag }]) => `${id}:${tag}`).join(" ");
const chip = (id, name = "image.png") => ({ id, name });

test("pictures of one name keep their chips' order, also as each chip gives way to another", () => {
	const files = new AttachedFiles();
	files.give([file("image.png", 1), file("image.png", 2)], 0);
	assert.equal(tags(files.of([chip("a"), chip("b")])), "a:1 b:2");
	assert.equal(tags(files.of([chip("a"), chip("d")])), "a:1 d:2");
	assert.equal(tags(files.of([chip("c"), chip("d")])), "c:1 d:2");
});

test("one sent is not taken for the next of its name; one undone comes back", () => {
	const files = new AttachedFiles();
	files.give([file("image.png", 1)], 0);
	files.of([chip("a")]);
	assert.equal(tags(files.of([])), "");
	assert.equal(tags(files.of([chip("a")])), "a:1");
	files.of([]);
	files.give([file("image.png", 2)], 9000);
	assert.equal(tags(files.of([chip("b")])), "b:2");
});

test("a chip of a file not given here has none, and a file refused waits for no other", () => {
	const files = new AttachedFiles();
	assert.equal(tags(files.of([chip("a")])), "");
	files.give([file("image.png", 1)], 0);
	assert.equal(tags(files.of([chip("a")])), "");
	files.give([file("image.png", 2)], 9000);
	assert.equal(tags(files.of([chip("a"), chip("b")])), "b:2");
});
