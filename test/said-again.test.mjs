import assert from "node:assert/strict";
import { it } from "node:test";
import { inputDraft } from "@earendil-works/pi-roam/v1/harness";
import { everSaid, lastSaid } from "../conversation/said-again.ts";
import { titleOf } from "../page/title-words.ts";

const me = { kind: "person", person: "me", name: "Me" };
const other = { kind: "person", person: "other", name: "Other" };
const file = { type: "pi.files.file", subject: { path: "/a.js" }, label: "a.js" };
/** An input as Pi's harness stores it, `mentions` with a block each of what they stand for. */
const input = (author, said, mentions = []) => {
	const { entry, content } = inputDraft(
		author,
		said,
		mentions.map((mention) => ({ mention, content: [{ type: "text", text: "the file's own words" }] })),
	);
	return { ...entry, model: [{ role: "user", content }] };
};
const failed = { kind: "pi.assistant", model: [{ role: "assistant", content: [] }] };

it("finds what the reader said last, without what Pi put around it", () => {
	assert.deepEqual(lastSaid([failed, input(me, "Say hi."), input(me, "Before.")], "me"), ["Say hi."]);
});

it("keeps its mentions where they were", () => {
	const said = "Look at @a.js now";
	const sent = input(me, said, [{ ...file, at: 8, end: 13 }]);
	assert.deepEqual(lastSaid([failed, sent], "me"), ["Look at ", { kind: "mention", ...file }, " now"]);
});

it("offers nothing where someone else wrote last, or nobody", () => {
	assert.equal(lastSaid([failed, input(other, "Mine."), input(me, "Yours.")], "me"), undefined);
	assert.equal(lastSaid([failed], "me"), undefined);
});

it("says a session on its tab, how it goes first", () => {
	assert.equal(titleOf("Marks", undefined, "Pi Roam"), "Marks · Pi Roam");
	assert.equal(titleOf("Marks", "working", "Pi Roam"), "● Marks · Pi Roam");
	assert.equal(titleOf("Marks", "waiting", "Pi Roam"), "? Marks · Pi Roam");
});

it("gives all the reader said for the composer to bring back, in order, each mention a chip", () => {
	const sent = input(me, "Look at @a.js now", [{ ...file, at: 8, end: 13 }]);
	const said = everSaid([input(me, "First."), input(other, "Mine."), failed, sent], "me");
	assert.deepEqual(said[0], ["First."]);
	const [before, { id, ...chip }, after] = said[1];
	assert.deepEqual([before, chip, after], ["Look at ", { kind: "mention", ...file }, " now"]);
	assert.ok(id);
	assert.equal(said.length, 2);
});
