import assert from "node:assert/strict";
import { it } from "node:test";
import { inputDraft } from "@earendil-works/pi-roam/v1/harness";
import { everSaid, recallInputs, retryInput } from "../conversation/said-again.ts";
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

const retry = (items) => retryInput(async () => ({ items, more: false }), "me");

it("finds what the reader said last, without what Pi put around it", async () => {
	assert.deepEqual(await retry([input(me, "Before."), input(me, "Say hi."), failed]), ["Say hi."]);
});

it("keeps its mentions where they were", async () => {
	const said = "Look at @a.js now";
	const sent = input(me, said, [{ ...file, at: 8, end: 13 }]);
	assert.deepEqual(await retry([sent, failed]), ["Look at ", { kind: "mention", ...file }, " now"]);
});

it("offers nothing where someone else wrote last, or nobody", async () => {
	assert.equal(await retry([input(me, "Yours."), input(other, "Mine."), failed]), undefined);
	assert.equal(await retry([failed]), undefined);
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

it("looks past long tool runs and stops at the newest input, including another person's", async () => {
	for (const author of [me, other]) {
		const seen = [];
		const read = async (query) => {
			seen.push(query);
			if (seen.length === 1)
				return { items: Array.from({ length: 100 }, (_, i) => ({ ...failed, id: i + 101 })), more: true };
			return {
				items: [
					{ ...input(me, "Older"), id: 99 },
					{ ...input(author, "Last"), id: 100 },
				],
				more: true,
			};
		};
		assert.deepEqual(await retryInput(read, "me"), author === me ? ["Last"] : undefined);
		assert.deepEqual(seen, [
			{ order: "descending", limit: 100 },
			{ order: "descending", limit: 100, maxEntry: 100 },
		]);
	}
});

it("bounds history reads, keeps page order, and never treats another person's text as the draft", async () => {
	let pages = 0;
	const read = async () => ({
		items: [
			{ ...input(me, String(++pages)), id: 900 - pages },
			{ ...input(other, "private"), id: 901 - pages },
		],
		more: true,
	});
	assert.deepEqual(await recallInputs(read, "me"), [["5"], ["4"], ["3"], ["2"], ["1"]]);
	assert.equal(pages, 5);
});
