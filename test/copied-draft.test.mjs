import assert from "node:assert/strict";
import { test } from "node:test";
import { piecesOf } from "../conversation/copied-draft.ts";

const file = (id, name = "image.png") => ({ id, name, file: `file ${id}` });
const other = (id, name = "") => ({ id, name, file: undefined });
const said = (pieces) => pieces?.map((piece) => (typeof piece === "string" ? piece : `<${piece.id}>`)).join("");

test("files of one name keep their places, on their way or landed", () => {
	const runs = ["see ", file("a"), " versus ", file("b"), " done"];
	assert.equal(said(piecesOf(runs, "see image.png versus @image.png done")), "see <a> versus <b> done");
	assert.equal(said(piecesOf([file("a"), file("b")], "image.pngimage.png")), "<a><b>");
});

test("a file's name written out stays words", () => {
	const runs = ["image.png is ", file("a"), " image.png"];
	assert.equal(said(piecesOf(runs, "image.png is image.png image.png")), "image.png is <a> image.png");
});

test("other chips stay as the words the copy has for them", () => {
	assert.equal(
		said(piecesOf(["read ", other("m"), " and ", file("a")], "read @me and image.png")),
		"read @me and <a>",
	);
	assert.equal(
		said(piecesOf([other("m"), other("n"), file("a"), other("o")], "@me@youimage.png@us")),
		"@me@you<a>@us",
	);
});

test("words that don't match the copy's tell no places", () => {
	assert.equal(piecesOf(["one  ", other("q"), " two ", file("a")], "one\n\n> q\n\ntwo image.png"), undefined);
	assert.equal(piecesOf([file("a")], "image.png and more"), undefined);
});
