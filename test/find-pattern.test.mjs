import assert from "node:assert/strict";
import { test } from "node:test";
import { findPattern } from "../panes/find-pattern.ts";

const hits = (text, query, exact = false) => [...text.matchAll(findPattern(query, exact))].map((match) => match[0]);

test("finds an accented word however the file or the query stores its marks", () => {
	// Whole, all marks apart, and as Windows' Vietnamese keyboard writes it: ê, then its tone.
	const ways = [
		"Việt".normalize("NFC"),
		"Việt".normalize("NFD"),
		"Vi\u00EA\u0323t",
		"Vi\u1EB9\u0302t",
		"Vie\u0302\u0323t",
	];
	assert.equal(new Set(ways).size, 5);
	const text = ways.join(" / ");
	for (const query of ways) {
		assert.deepEqual(hits(text, query), ways);
		assert.deepEqual(hits(text, query.toUpperCase()), ways);
		assert.deepEqual(hits(text, query.toUpperCase(), true), []);
	}
	assert.deepEqual(hits("Hà Nội".normalize("NFD"), "ha noi"), []);
	assert.deepEqual(hits("한글".normalize("NFD"), "한글"), ["한글".normalize("NFD")]);
});

test("a query's own signs are text, not a pattern", () => {
	for (const query of ["a.b*(c)[d]{2}^$|\\+?", "- / # &", "\u{1F600}", "\u0301"])
		assert.deepEqual(hits(`x${query}y`, query), [query]);
	assert.deepEqual(hits("abc", "a.c"), []);
});
