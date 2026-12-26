import assert from "node:assert/strict";
import { test } from "node:test";
import { dimensions, widths } from "../settings/appearance.ts";

test("previews can grow independently but never squeeze messages", () => {
	const sizes = ["46rem", "68rem", "100%"];
	for (const [i, chat] of widths.entries())
		for (const [j, html] of widths.entries()) {
			assert.deepEqual(dimensions(chat, html), { chat: sizes[i], preview: sizes[Math.max(i, j)] });
		}
});
