import assert from "node:assert/strict";
import { test } from "node:test";
import { readableName, readableWords, slackMessage, slackRequest, started } from "../conversation/slack-words.ts";

const HEAD = "[Slack #dev-team1, thread 1798084836.049499: ";

test("thread dates follow the current locale across repeated and mixed batches", async () => {
	for (const locale of ["en", "vi", "de", "ar", "en", undefined]) {
		for (const seconds of ["1798084836", "1780100000", "1798084836"]) {
			const at = new Date(Number(seconds) * 1000);
			const day = at.toLocaleDateString(locale, { day: "numeric", month: "short" });
			const time = at.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
			assert.equal(started(seconds, locale), `${day} ${time}`);
		}
		if (locale === "de") await Promise.resolve();
	}
});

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

test("a name within a sentence is readable, the sentence kept", () => {
	assert.match(
		readableWords("Nachricht an slack-1798084836-049499…", "de"),
		/^Nachricht an Slack · 2\d\. Dez\.? \d\d:\d\d…$/,
	);
	assert.equal(readableWords("Archive slack-events.ts", "en"), "Archive slack-events.ts");
});

test("what the plugin asks an agent about a thread is known by its first words", () => {
	const of = "the Slack thread 1798084836.049499 of #dev.team";
	const thread = { channel: "dev.team", seconds: "1798084836" };
	assert.deepEqual(
		slackRequest(`Someone mentions you again in ${of}. It gets a subagent of its own, forked from this conversation`),
		{ asks: "start", ...thread },
	);
	assert.deepEqual(
		slackRequest(`From now on you answer in ${of}, the channel you know, bridged by the Slack plugin`),
		{
			asks: "answer",
			...thread,
		},
	);
	assert.equal(slackRequest(`Look at ${of}.`), undefined);
});
