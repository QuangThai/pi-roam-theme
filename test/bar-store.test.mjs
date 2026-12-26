import assert from "node:assert/strict";
import { test } from "node:test";
import { sameRepository } from "../session-bar/bar-store.ts";

test("only identical visible repository data can skip a bar update", () => {
	const shown = { branch: "main", lines: { added: 3, removed: 2 } };
	assert.ok(sameRepository(shown, structuredClone(shown)));
	assert.ok(sameRepository(null, null));
	assert.ok(!sameRepository(undefined, null));
	assert.ok(!sameRepository(shown, undefined));
	assert.ok(!sameRepository(null, shown));
	assert.ok(!sameRepository(shown, { ...shown, branch: "" }));
	assert.ok(!sameRepository(shown, { ...shown, lines: { added: 4, removed: 2 } }));
	assert.ok(!sameRepository(shown, { ...shown, lines: { added: 3, removed: 1 } }));
});
