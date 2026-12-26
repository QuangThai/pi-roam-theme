import assert from "node:assert/strict";
import { test } from "node:test";
import { AttachedFiles } from "../conversation/attached-files.ts";

const file = (name, tag) => ({ name, tag });
const tags = (map) => [...map].map(([id, { tag }]) => `${id}:${tag}`).join(" ");
const chip = (id, name = "image.png") => ({ id, name });

test("old pastes expire from undo history while active pictures stay available", () => {
	const files = new AttachedFiles();
	const active = chip("active");
	files.give([file("image.png", 0)], 0);
	files.of([active]);
	for (let i = 1; i <= 20; i++) {
		files.give([file("image.png", i)], i);
		files.of([active, chip(String(i))]);
		files.of([active]);
	}
	assert.equal(tags(files.of([active, chip("1"), chip("20")])), "active:0 20:20");
});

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

test("same-name replacements use their own composer before consuming another pending paste", () => {
	const files = new AttachedFiles();
	const a = Symbol(),
		b = Symbol();
	const item = (id, owner) => ({ ...chip(id), owner });
	files.give([file("image.png", 1)], 0, a);
	files.give([file("image.png", 2)], 0, b);
	assert.equal(tags(files.of([item("b", b), item("a", a)], 1)), "b:2 a:1");
	files.give([file("image.png", 3)], 2, a);
	const landed = [item("aa", a), item("bb", b)];
	assert.equal(tags(files.of(landed, 3)), "aa:1 bb:2");
	assert.equal(tags(files.of([...landed, item("c", a)], 4)), "aa:1 bb:2 c:3");
	assert.equal(tags(files.of([item("c", a), ...landed], 5)), "c:3 aa:1 bb:2");
});

test("a restored chip cannot claim a new paste after the pending items expire", () => {
	const files = new AttachedFiles();
	files.give([file("image.png", 1)], 0);
	assert.equal(tags(files.of([chip("restored")], 5000)), "");
	files.give([file("image.png", 2)], 5001);
	assert.equal(tags(files.of([chip("restored"), chip("new")], 5002)), "new:2");
});
