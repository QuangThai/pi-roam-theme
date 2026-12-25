import assert from "node:assert/strict";
import { test } from "node:test";
import { skillIn } from "../settings/skill-words.ts";

test("a skill's row is taken apart, what it does over several lines too", () => {
	const words = "One.\nTwo.";
	const text = `@handoff · Home folder skills\n${words}\nOnly when mentioned with @.\nC:\\a\\SKILL.md`;
	const skill = { name: "handoff", from: "Home folder skills", path: "C:\\a\\SKILL.md" };
	const only = "Only when mentioned with @.";
	assert.deepEqual(skillIn("handoff", text, true), { ...skill, about: words, only });
	assert.deepEqual(skillIn("handoff", text), { ...skill, about: `${words}\n${only}`, only: "" });
});

test("a text of another make is left alone", () => {
	assert.equal(skillIn("a", "a: something else\nb\nc"), undefined);
	assert.equal(skillIn("a", "@a · Project skills\n/a/SKILL.md"), undefined);
});
