import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { watchWithin } from "../page/watch.ts";

test("local edits skip document scans while a replaced sidebar reconnects and the default callback still works", async (t) => {
	const { window } = new JSDOM("<nav>First</nav><aside>Other</aside>");
	t.after(() => window.close());
	for (const key of ["document", "Element", "MutationObserver"]) {
		const prior = Object.getOwnPropertyDescriptor(globalThis, key);
		Object.defineProperty(globalThis, key, { configurable: true, value: window[key] });
		t.after(() => {
			if (prior) Object.defineProperty(globalThis, key, prior);
			else Reflect.deleteProperty(globalThis, key);
		});
	}
	const scans = t.mock.method(document, "querySelectorAll");
	const mounts = [];
	const edits = [];
	const defaults = [];
	const stop = watchWithin(
		"nav",
		(found) => mounts.push(found[0]),
		(records) => edits.push(records[0].target),
	);
	const other = watchWithin("aside", (found) => defaults.push(found[0].textContent));
	t.after(other);
	t.after(stop);
	const nav = document.querySelector("nav");
	const aside = document.querySelector("aside");
	const text = nav.firstChild;
	text.data = "Edited";
	aside.textContent = "Changed";
	await Promise.resolve();
	assert.deepEqual(edits, [text]);
	assert.deepEqual(defaults, ["Other", "Changed"]);
	assert.equal(scans.mock.calls.filter(({ arguments: args }) => args[0] === "nav").length, 1);
	const next = document.createElement("nav");
	nav.replaceWith(next);
	await Promise.resolve();
	assert.deepEqual(mounts, [nav, next]);
	nav.textContent = "Detached";
	next.textContent = "New";
	await Promise.resolve();
	assert.deepEqual(edits, [text, next]);
	stop();
	next.textContent = "Stopped";
	await Promise.resolve();
	assert.equal(edits.length, 2);
});
