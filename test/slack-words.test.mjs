import assert from "node:assert/strict";
import { test } from "node:test";
import { readableName, slackMessage } from "../conversation/slack-words.ts";

const HEAD = "[Slack #dev-team1, thread 1798084836.049499: ";

test("a Slack thread's subagent is named by when it started, any other keeps its name", () => {
	assert.match(readableName("slack-1798084836-049499", "en"), /^Slack · Dec \d+ \d\d:\d\d$/);
	for (const name of ["Calculator", "slack-events.ts", "slack-1798084836", "my-slack-1798084836-049499"])
		assert.equal(readableName(name, "en"), name);
});

test("one message goes without its writer, whom the bubble names", () => {
	const text = `${HEAD}1 message of the thread since you were last mentioned there; the last one mentions you]\n\nAnn Lee (<@U0A1H3>): what is it?\nTwo: lines`;
	assert.deepEqual(slackMessage(text), { channel: "dev-team1", count: 1, text: "what is it?\nTwo: lines" });
});

test("several keep their writers, without the ids", () => {
	const text = `${HEAD}2 messages of the channel the newest ones, earlier ones left out; the last one mentions you]\n\nAnn (<@U0A1H3>): hi\n\nDeploy (bot, <@U0B>): done`;
	assert.deepEqual(slackMessage(text), { channel: "dev-team1", count: 2, text: "Ann: hi\n\nDeploy (bot): done" });
});

test("other words are nobody's to change", () => {
	assert.equal(slackMessage("Ann (<@U0A1H3>): hi"), undefined);
	assert.equal(slackMessage("[Slack #dev: a note]"), undefined);
});
