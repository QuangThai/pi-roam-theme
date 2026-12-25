import assert from "node:assert/strict";
import { it } from "node:test";
import { kindOfFile } from "../panes/file-kind.ts";
import { cutName } from "../session-bar/cut-name.ts";

it("a name Pi cut ends in dots, a whole one as it is", () => {
	const words = (length) =>
		"word "
			.repeat(30)
			.slice(0, length - 1)
			.padEnd(length, "x");
	assert.equal(cutName(words(100)), `${words(100)}…`);
	assert.equal(cutName(words(99)), `${words(99)}…`);
	for (const whole of ["Say hi.", words(98), words(101), `${words(99)}.`, `${words(98)}?"`])
		assert.equal(cutName(whole), whole);
});

it("a file's type is a word, or stays what Pi says", () => {
	assert.equal(kindOfFile("application/json"), "JSON");
	assert.equal(kindOfFile("image/png"), "PNG image");
	assert.equal(kindOfFile("video/webm"), "WebM video");
	assert.equal(kindOfFile("application/vnd.own"), "application/vnd.own");
	assert.equal(kindOfFile("constructor"), "constructor");
});
