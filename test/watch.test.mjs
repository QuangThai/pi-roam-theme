import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { watchFor } from "../page/watch.ts";

test("a nested batch shares searches but preserves scoped selectors and rows detached by a callback", async (t) => {
	const { window } = new JSDOM("");
	t.after(() => window.close());
	for (const key of ["document", "Element", "MutationObserver"]) {
		const prior = Object.getOwnPropertyDescriptor(globalThis, key);
		Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
		t.after(() => {
			if (prior) Object.defineProperty(globalThis, key, prior);
			else Reflect.deleteProperty(globalThis, key);
		});
	}
	const list = document.createElement("ul");
	const row = document.createElement("li");
	row.innerHTML = "<span data-word></span>";
	const queries = t.mock.method(row, "querySelector");
	const calls = [];
	const stops = [
		watchFor("[data-absent]", () => calls.push("absent")),
		watchFor(":scope > [data-word]", () => calls.push("scoped")),
		watchFor("ul", () => row.remove()),
		watchFor("[data-word]", () => calls.push("word")),
	];
	t.after(() => {
		for (const stop of stops) stop();
	});
	document.body.append(list);
	list.append(row);
	await Promise.resolve();
	assert.deepEqual(calls, ["scoped", "word"]);
	assert.ok(!queries.mock.calls.some(({ arguments: args }) => args[0] === "[data-absent]"));
	await Promise.resolve();
	assert.deepEqual(calls, ["scoped", "word", "scoped", "word"]);
});
