import assert from "node:assert/strict";
import { test } from "node:test";
import { closeChoices, filePrefix, nameParts } from "../panes/tab-name.ts";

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

test("only ambiguous files need their nearest distinct parents", () => {
	const peers = [
		"one/app/src/index.ts",
		"one/lib/src/index.ts",
		"one/a%20b/index.ts",
		"one/test.ts",
		"one/index.ts",
	].map((path) => `side:pi.files.file/${path}`);
	assert.deepEqual(
		peers.map((pane) => filePrefix(pane, peers)),
		["app/src/", "lib/src/", "a b/", "", "/"],
	);
	assert.equal(filePrefix(peers[0], [peers[0], "chat", "other/index.ts"]), "");
	const machines = [peers[0], peers[0].replace("one/", "two/")];
	assert.notEqual(filePrefix(machines[0], machines), filePrefix(machines[1], machines));
});

test("each distinct close operation appears once and never closes a pinned tab", () => {
	for (let mask = 0; mask < 16; mask++) {
		const tabs = [0, 1, 2, 3].map((pane) => ({ pane, closable: Boolean(mask & (1 << pane)) }));
		for (const { pane } of tabs) {
			const choices = Object.values(closeChoices(tabs, pane))
				.filter((group) => group.length)
				.map((group) => group.join(","));
			const available = tabs.filter((tab) => tab.closable).map((tab) => tab.pane);
			const expected = [
				available,
				available.filter((i) => i === pane),
				available.filter((i) => i !== pane),
				available.filter((i) => i < pane),
				available.filter((i) => i > pane),
			]
				.map((group) => group.join(","))
				.filter(Boolean);
			assert.deepEqual(choices.sort(), [...new Set(expected)].sort());
		}
	}
	assert.deepEqual(closeChoices([{ pane: "file", closable: true }], 0).closeAll, []);
});
