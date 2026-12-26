import assert from "node:assert/strict";
import { test } from "node:test";
import { dimensions, percent, widths } from "../settings/appearance.ts";

test("previews can grow independently but never squeeze messages", () => {
	const sizes = ["46rem", "68rem", "100%"];
	for (const [i, chat] of widths.entries())
		for (const [j, html] of widths.entries()) {
			assert.deepEqual(dimensions(chat, html), { chat: sizes[i], preview: sizes[Math.max(i, j)] });
		}
});

test("percentage entry accepts pasted percentages and respects both slider ranges", () => {
	for (const text of ["80", " 80% ", "80 %"]) assert.equal(percent(text, "contrast"), 80);
	assert.equal(percent("140", "contrast"), 140);
	assert.equal(percent("40", "glass"), 40);
	assert.equal(percent("100%", "glass"), 100);
	for (const text of ["", "0", "39", "101", "1e2", "0x40", "50.9", "100%%", "99x"])
		assert.equal(percent(text, "glass"), undefined);
	assert.equal(percent("79", "contrast"), undefined);
	assert.equal(percent("141", "contrast"), undefined);
});
