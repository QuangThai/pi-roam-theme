// What counts as the files of one answer.
import assert from "node:assert/strict";
import { test } from "node:test";
import { answerKey, filesOf, linesOf, turnOf } from "../conversation/turn-files.ts";
import { TurnHistory } from "../conversation/turn-history.ts";

let id = 0;
const entry = (kind, model) => ({ id: ++id, kind, model: [{ timestamp: id * 10, ...model }] });
const says = (text) => entry("pi.assistant", { content: [{ type: "text", text }] });
const calls = (call, name, args) =>
	entry("pi.assistant", { content: [{ type: "toolCall", id: call, name, arguments: args }] });
const result = (call, toolName, more = {}) =>
	entry("pi.tool-result", { toolCallId: call, toolName, isError: false, ...more });
const patch = "--- a\n+++ a\n@@ -1,2 +1,3 @@\n-old\n+new\n+more\n same\n";
const same = (path) => path.replace(/^\.\//, "");

const first = [says("hello")];
const work = [
	entry("pi.harness.input", { role: "user" }),
	calls("1", "edit", { path: "a.js" }),
	result("1", "edit", { details: { patch } }),
	calls("2", "edit", { path: "./a.js" }),
	result("2", "edit", { details: { patch } }),
	calls("3", "write", { path: "b.js", content: "x" }),
	result("3", "write"),
	calls("4", "edit", { path: "c.js" }),
	result("4", "edit", { isError: true }),
	calls("5", "codemode", {}),
	result("5", "codemode", {
		details: {
			calls: [
				{ name: "write", status: "ok", subject: { path: "d.js" } },
				{ name: "edit", status: "error", subject: { path: "e.js" } },
				{ name: "read", status: "ok", subject: { path: "f.js" } },
			],
		},
	}),
];
const done = says("done");
const all = [...first, ...work, done, says("nothing more")];

test("an answer's files: each once, failures and reads left out, lines only where recorded", () => {
	assert.deepEqual(filesOf(turnOf(all, answerKey(done), true), same), [
		{ path: "a.js", lines: { added: 4, removed: 2 } },
		{ path: "b.js", lines: undefined },
		{ path: "d.js", lines: undefined },
	]);
	assert.deepEqual(filesOf(turnOf(all, answerKey(all.at(-1)), true), same), []);
});

test("a turn cut by the page is not guessed at", () => {
	assert.equal(turnOf(all.slice(3), answerKey(done), false), undefined);
	assert.equal(turnOf(all, "a:1", true), undefined);
});

test("odd stored values are passed over", () => {
	assert.equal(linesOf(undefined), undefined);
	assert.equal(linesOf("no diff"), undefined);
	assert.deepEqual(
		filesOf(
			[
				{ id: 1, kind: "pi.tool-result" },
				{ id: 2, kind: "pi.assistant", model: [null] },
			],
			same,
		),
		[],
	);
});

test("the history reads only the pages an answer needs, once", async () => {
	const long = [
		...first,
		...Array.from({ length: 150 }, (_, at) => result(`x${at}`, "bash")),
		...work.map((each) => ({ ...each, id: ++id })),
	];
	const last = says("end");
	long.push(last);
	let asked = 0;
	const reader = {
		entries: async ({ maxEntry = Infinity, limit }) => {
			asked++;
			const under = long.filter((each) => each.id <= maxEntry);
			return { items: under.slice(-limit), more: under.length > limit };
		},
	};
	const history = new TurnHistory(reader);
	const [one, two] = await Promise.all([history.read(answerKey(last)), history.read(answerKey(last))]);
	assert.equal(one, two);
	assert.equal(asked, 3);
	assert.equal(filesOf(one, same).length, 3);
	const next = says("newer");
	long.push(next);
	assert.deepEqual(await history.read(answerKey(next)), []);
	assert.equal(asked, 4);
	assert.equal(await history.read("a:5"), null);
});

test("line counts ignore preambles, keep later hunks and include an unterminated final line", () => {
	assert.deepEqual(linesOf("@@"), { added: 0, removed: 0 });
	assert.equal(linesOf("text @@\n+untracked"), undefined);
	assert.deepEqual(linesOf("--- old\r\n+++ new\r\n@@ start\r\n-a\r\n+b\n@@ next\n+c\n-"), { added: 2, removed: 2 });
});

test("out-of-order lookups keep the newest duplicate timestamp across page boundaries and refreshes", async () => {
	const rows = Array.from({ length: 180 }, (_, i) => ({
		id: i + 1,
		kind: i % 2 ? "pi.assistant" : "pi.harness.input",
		model: [{ timestamp: i === 59 ? 120 : i + 1, content: [] }],
	}));
	const history = new TurnHistory({
		entries: async ({ maxEntry = rows.length, limit }) => ({
			items: rows.slice(Math.max(0, maxEntry - limit), maxEntry),
			more: maxEntry > limit,
		}),
	});
	for (const key of ["a:124", "a:6", "a:120", "a:62", "a:174"]) {
		assert.deepEqual(await history.read(key), turnOf(rows, key, true));
	}
	rows.push({ id: 181, kind: "pi.assistant", model: [{ timestamp: 181, content: [] }] });
	assert.deepEqual(await history.read("a:181"), []);
	assert.deepEqual(await history.read("a:156"), turnOf(rows, "a:156", true));
});

test("a newest page replaces matching IDs but keeps skipped entries and previously returned turns", async () => {
	const answer = (id) => ({ id, kind: "pi.assistant", model: [{ timestamp: id, content: [] }] });
	const input = (id, text) => ({ id, kind: "pi.harness.input", model: [{ text }] });
	for (const skip of [false, true]) {
		const initial = [answer(1), input(2, "original"), answer(3), input(4, "kept"), answer(5)];
		const fresh = [input(2, "replacement"), answer(3), ...(skip ? [] : [initial[3]]), answer(5), answer(6)];
		const pages = [initial, fresh];
		const history = new TurnHistory({ entries: async () => ({ items: pages.shift(), more: false }) });
		const first = await history.read("a:3");
		assert.deepEqual(await history.read("a:6"), []);
		assert.deepEqual(await history.read("a:5"), [initial[3]]);
		assert.deepEqual(first, [input(2, "original")]);
		assert.deepEqual(initial[1], input(2, "original"));
	}
});

test("a page replacing an existing entry invalidates offsets and prefers the replacement", async () => {
	const answer = (id, timestamp) => ({ id, kind: "pi.assistant", model: [{ timestamp, content: [] }] });
	const pages = [
		{ items: [answer(4, 40), answer(6, 60)], more: true },
		{ items: [answer(4, 41), answer(2, 20), { id: 3, kind: "pi.harness.input" }], more: false },
	];
	const history = new TurnHistory({ entries: async () => pages.shift() });
	assert.deepEqual(await history.read("a:20"), []);
	assert.equal(await history.read("a:40"), null);
	assert.deepEqual(await history.read("a:41"), [{ id: 3, kind: "pi.harness.input" }]);
});
