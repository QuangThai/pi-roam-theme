// What a failure and a folded project say.

import assert from "node:assert/strict";
import { test } from "node:test";
import { formattedDetail, sentenceOf } from "../conversation/failure-text.ts";
import { newsOf } from "../sidebar/place-news.ts";

test("takes the sentence out of a provider's answer, however it is wrapped", () => {
	assert.equal(
		sentenceOf('OpenAI API error (400): {"type":"x","code":"y","message":"No such model."}'),
		"No such model.",
	);
	assert.equal(
		sentenceOf('529 {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}'),
		"Overloaded",
	);
	assert.equal(sentenceOf('{"error":"invalid_grant"}'), "invalid_grant");
	assert.equal(sentenceOf('{"detail":" Too many requests. "}'), "Too many requests.");
});

test("leaves plain, cut or empty details as they are", () => {
	for (const detail of ["Connection lost", "", 'error {"message":"cut', '{"code":7}', '{"message":""}', "{} and {}"])
		assert.equal(sentenceOf(detail), undefined, detail);
});

test("a folded project shows the status to see first", () => {
	assert.equal(newsOf([]), "idle");
	assert.equal(newsOf(["idle", "unread"]), "unread");
	assert.equal(newsOf(["unread", "failed", "idle"]), "failed");
	assert.equal(newsOf(["failed", "working"]), "working");
	assert.equal(newsOf(["working", "waiting"]), "waiting");
});

test("formatting keeps the provider prefix, whitespace in strings and exact numeric IDs", () => {
	const raw = 'API (400): {"message": "two  words", "code": 12}';
	assert.equal(formattedDetail(raw), 'API (400):\n{\n  "message": "two  words",\n  "code": 12\n}');
	for (const value of ['{"id":9999999999999999999}', '{"id":1,"id":2}', 'error {"id":', "Timeout"])
		assert.equal(formattedDetail(value), value);
});
