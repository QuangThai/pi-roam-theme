import assert from "node:assert/strict";
import { test } from "node:test";
import { AttachedFiles } from "../conversation/attached-files.ts";

test("a refused paste cannot preview a later same-name chip", () => {
	const pictures = new AttachedFiles();
	const file = { name: "image.png" };
	pictures.give([file], 100);
	assert.equal(pictures.of([{ id: "later", name: file.name }], 5100).size, 0);
});

test("same-name uploads and replacements follow their own composer, even out of order", () => {
	const pictures = new AttachedFiles();
	const a = Symbol(),
		b = Symbol();
	const name = "image.png";
	const first = { name },
		second = { name };
	pictures.give([first], 1, a);
	pictures.give([second], 2, b);
	const chip = (id, owner) => ({ name, id, owner });
	assert.equal(pictures.of([chip("b", b)], 3).get("b"), second);
	assert.equal(pictures.of([chip("a", a)], 4).get("a"), first);
	assert.equal(pictures.of([chip("another", b)], 5).size, 0);
	assert.equal(pictures.of([chip("a", a)], 6).get("a"), first);
	assert.equal(pictures.of([chip("landed", a)], 7).get("landed"), first);
});
