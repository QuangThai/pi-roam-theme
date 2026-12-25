import assert from "node:assert/strict";
import { test } from "node:test";
import { nameParts } from "../panes/tab-name.ts";

test("names that start alike are cut where they part, at a word", () => {
	assert.deepEqual(nameParts("slack-events.ts", ["slack-commands.ts", "Files"]), ["slack-", "events.ts"]);
	assert.deepEqual(nameParts("slack-commands.ts", ["slack-config.ts"]), ["slack-", "commands.ts"]);
	assert.deepEqual(nameParts("useMarksForm.tsx", ["useMarksFilter.tsx"]), ["useMarks", "Form.tsx"]);
});

test("other names stay in one piece", () => {
	assert.equal(nameParts("README.md", ["AGENTS.md"]), undefined);
	assert.equal(nameParts("App.tsx", ["App.tsx"]), undefined);
	assert.equal(nameParts("api.ts", ["app.ts"]), undefined);
	assert.equal(nameParts("slack", ["slack-events.ts"]), undefined);
	assert.equal(nameParts("commands.ts", ["commander.ts"]), undefined);
});
