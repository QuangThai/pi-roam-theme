import assert from "node:assert/strict";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import { AssistantEntry, BACKGROUND_CONTEXT, SessionRequests } from "@earendil-works/pi-roam/v1";
import { INPUT_ENTRY } from "@earendil-works/pi-roam/v1/harness";
import { AgentDoc, InboxDoc, LiveDoc, WorkerRuntime } from "@earendil-works/pi-roam/v1/worker";
import { SessionHarness, SessionSettings } from "@earendil-works/pi-roam/v1/worker/harness";
import { dialogue, empty, normalize, outcome, unavailable } from "../backend/prediction.ts";
import { Turn } from "../backend/turns.ts";
import { Predictions } from "../contract.ts";
import worker from "../worker.ts";

const text = (text) => ({ type: "text", text });
const person = { kind: "person", person: "alice" };
const choice = { provider: "held", model: "test", thinking: "low" };
const request = { answer: 3 };
const ready = { status: "ready", text: "Cho tôi xem ảnh trước và sau." };
const final = { kind: "answered", reason: "answer", first: 1, answer: 3, last: 3, taskId: 5 };

function entries() {
	return [
		{
			id: 1,
			kind: INPUT_ENTRY,
			data: { author: person, chat: { messages: 1 }, mentions: [{ blocks: 1 }] },
			model: [
				{
					role: "user",
					content: [
						text("sender"),
						text("digest"),
						text("Fix the bug."),
						{ type: "image", data: "private" },
						text("expanded"),
					],
				},
			],
		},
		{
			id: 3,
			kind: AssistantEntry.kind,
			model: [
				{
					role: "assistant",
					content: [{ type: "thinking", thinking: "hidden" }, text("Fixed.")],
					provider: "adapter",
					model: "test",
					stopReason: "stop",
				},
			],
		},
	];
}

test("only the initiating person's text and visible answer, without images, reasoning, sender, digest or expansions", () => {
	const [first, last] = entries();
	assert.deepEqual(dialogue(first, last, "alice"), { user: "Fix the bug.", reply: "Fixed.", model: "test" });
	assert.equal(dialogue(first, last, "bob"), undefined);
	first.model[0].content[2] = text("more ".repeat(1500));
	assert.ok(dialogue(first, last, "alice").user.length <= 1203);
	for (const value of ["password: fake", "Authorization: fake", "```file contents```", "test@example.invalid"]) {
		first.model[0].content[2] = text(value);
		assert.equal(dialogue(first, last, "alice"), undefined);
	}
});

test("reject non-prompts and unsafe formatting, preserve Vietnamese", () => {
	for (const value of [
		"",
		"NONE",
		"none.",
		"Assistant: done",
		"/compact",
		"Try sudo rm -rf /",
		"`cmd`",
		"# Heading",
		"- One",
		'"quoted"',
		"a\nb",
		"send a\u202eb",
		"a".repeat(241),
		"Show https://example.invalid",
		"token: Bearer something",
	])
		assert.deepEqual(normalize(value), outcome(/^none/i.test(value) ? "none" : "rejected"), value);
	assert.deepEqual(normalize(` ${ready.text.normalize("NFD")} `), ready);
});

// Exercise the actual facet callbacks with a deterministic fake session. Nothing resolves provider auth or opens a network connection.
function fixture(t, { hold = true } = {}) {
	const row = { model: { ...choice } };
	const state = { known: true, ended: false, conversations: new Map([["1", row]]) };
	const [first, last] = entries();
	const view = {
		entries: [last],
		docs: {
			[LiveDoc.definition.kind]: {},
			[AgentDoc.definition.kind]: { model: { provider: "held", modelId: "test" } },
			[InboxDoc.definition.kind]: { items: [] },
		},
	};
	const observers = new Set();
	const durable = {
		async observeConversation(_, listener) {
			observers.add(listener);
			return { value: view, detach: () => observers.delete(listener) };
		},
		async commit() {},
	};
	const calls = [];
	const models = {
		getModel(provider, id) {
			return { provider, id, input: ["text"], maxTokens: 500 };
		},
		async completeSimple(...args) {
			calls.push(args);
			return { stopReason: "stop", content: [text(ready.text)] };
		},
	};
	const api = { conversationId: 1, models, entry: async (id) => [first, last].find((e) => e.id === id) };
	const registries = new Map([
		[WorkerRuntime, { session: "s" }],
		[SessionSettings, state],
		[SessionHarness, { durable }],
	]);
	let handlers, serve, close;
	const self = {
		registry(key) {
			return { value: registries.get(key) };
		},
		contribute(_, [extension]) {
			handlers = extension.hooks[0].handlers;
		},
		open(start, stop) {
			void start();
			close = stop;
			t.after(stop);
		},
	};
	worker.setup(
		{
			serve(contract, factory, opts) {
				if (contract === Predictions) {
					assert.ok(opts.admit);
					serve = factory;
				} else factory({}, self);
			},
		},
		{},
	);
	const open = () => serve({ session: "s", conversation: "1" }, person, {}, self);
	let remote = hold ? open() : undefined;
	const pending = [];
	const ctx = {
		...BACKGROUND_CONTEXT,
		principal: person,
		get: async (contract) => {
			assert.equal(contract, SessionRequests);
			return { page: async () => ({ rows: pending }) };
		},
	};
	const start = () =>
		handlers.beforeRequest(
			{},
			{ ...api, taskId: 5, agent: async () => view.docs[AgentDoc.definition.kind] },
			BACKGROUND_CONTEXT,
		);
	const provider = (model = { provider: choice.provider, id: choice.model }) =>
		handlers.beforeProviderRequest(
			{
				model,
				get payload() {
					throw new Error("must not inspect payload");
				},
			},
			{ ...api, taskId: 5 },
			BACKGROUND_CONTEXT,
		);
	const follow = () => {
		remote = open();
	};
	const finish = (overrides = {}) => handlers.onRunEnd({ ...final, ...overrides }, api);
	const end = async (overrides) => {
		await start();
		finish(overrides);
	};
	const predict = (overrides = {}, args = request) => {
		remote ??= open();
		return remote.predict(args, { ...ctx, ...overrides });
	};
	const notify = () => {
		for (const listener of observers) listener.advance({ kind: "value", value: view });
	};
	return {
		provider,
		follow,
		start,
		finish,
		end,
		predict,
		notify,
		models,
		calls,
		view,
		state,
		row,
		observers,
		pending,
		first,
		last,
		close,
	};
}

test("new session: composer attaches after dispatch but before run end", async (t) => {
	const f = fixture(t, { hold: false });
	await f.start();
	assert.equal(f.provider(), undefined);
	f.follow();
	f.finish();
	assert.deepEqual(await f.predict(), ready);
	assert.equal(f.calls.length, 1);
});

test("late hold cannot recover an old answer or a different task or provider", async (t) => {
	for (const variant of ["off", "provider", "task", "changed"]) {
		const f = fixture(t, { hold: false });
		await f.start();
		f.provider(variant === "provider" ? { provider: "other", id: choice.model } : undefined);
		if (variant !== "off") f.follow();
		if (variant === "changed") f.row.model = { ...choice, thinking: "high" };
		f.finish(variant === "task" ? { taskId: 10 } : {});
		assert.deepEqual(await f.predict(), outcome("ticket"));
		assert.equal(f.calls.length, 0);
	}
});

test("a pane remount during a run preserves identity but closing it after completion drops the ticket", async (t) => {
	const f = fixture(t);
	await f.start();
	f.provider();
	f.close();
	f.follow();
	f.finish();
	assert.deepEqual(await f.predict(), ready);
	f.close();
	f.follow();
	assert.deepEqual(await f.predict(), outcome("ticket"));
	assert.equal(f.calls.length, 1);
});

test("no ticket when off, no old answer on enable", async (t) => {
	const f = fixture(t, { hold: false });
	await f.end();
	assert.deepEqual(await f.predict(), outcome("ticket"));
	assert.equal(f.calls.length, 0);
});

test("reject initial idle, wrong answer, cut, failed, stopped, terminate and other people's requests", async (t) => {
	const f = fixture(t);
	assert.deepEqual(await f.predict(), outcome("ticket"));
	for (const end of [
		{ kind: "unanswered", reason: "error" },
		{ kind: "unanswered", reason: "aborted" },
		{ reason: "terminate" },
		{ cut: "faulted" },
		{ last: 4 },
	]) {
		await f.end(end);
		assert.deepEqual(await f.predict(), outcome("ticket"));
	}
	await f.end();
	assert.deepEqual(await f.predict({}, { answer: 2 }), outcome("ticket"));
	for (const principal of [undefined, { kind: "session" }, { kind: "person", person: "bob" }])
		assert.deepEqual(await f.predict({ principal }), outcome(principal?.kind === "person" ? "context" : "denied"));
	assert.equal(f.calls.length, 0);
});

test("skip queued, pending approval, busy, archived, changed model and nonfinal responses", async (t) => {
	const f = fixture(t);
	await f.end();
	f.pending.push({});
	assert.deepEqual(await f.predict(), outcome("pending"));
	f.pending.pop();
	f.view.docs[InboxDoc.definition.kind].items.push({});
	assert.deepEqual(await f.predict(), empty);
	f.view.docs[InboxDoc.definition.kind].items.pop();
	f.view.docs[LiveDoc.definition.kind].run = {};
	assert.deepEqual(await f.predict(), empty);
	delete f.view.docs[LiveDoc.definition.kind].run;
	f.row.archived = true;
	assert.deepEqual(await f.predict(), empty);
	delete f.row.archived;
	f.row.model = { ...choice, provider: "another" };
	assert.deepEqual(await f.predict(), empty);
	f.row.model = { ...choice };
	f.last.model[0].content.push({ type: "toolCall" });
	assert.deepEqual(await f.predict(), outcome("context"));
	assert.equal(f.calls.length, 0);
	assert.equal(f.observers.size, 0);
});

test("parallel pages and later calls share a single exact-provider request, no tools and no SDK retries", async (t) => {
	const f = fixture(t);
	await f.end();
	f.row.model = { ...choice };
	const results = await Promise.all([f.predict(), f.predict()]);
	assert.deepEqual(results, [ready, ready]);
	assert.deepEqual(await f.predict(), ready);
	assert.equal(f.calls.length, 1);
	assert.equal(f.observers.size, 0);
	const [[model, context, options]] = f.calls;
	assert.equal(model.provider, "held");
	assert.equal(model.id, "test");
	assert.equal(context.tools, undefined);
	assert.equal(context.messages.length, 1);
	assert.deepEqual(JSON.parse(context.messages[0].content), { user: "Fix the bug.", reply: "Fixed." });
	assert.equal(options.maxRetries, 0);
	assert.equal(options.maxTokens, 128);
});

test("no provider fallback or leaking errors, no regeneration after failure", async (t) => {
	for (const [index, change] of [
		(m) => {
			m.getModel = () => undefined;
		},
		(m) => {
			m.getModel = () => ({ id: "test", provider: "held", input: ["image"] });
		},
		(m) => {
			m.completeSimple = async () => {
				throw new Error("private");
			};
		},
		(m) => {
			m.completeSimple = async () => ({ stopReason: "error", errorMessage: "429" });
		},
	].entries()) {
		const f = fixture(t);
		await f.end();
		change(f.models);
		assert.deepEqual(await f.predict(), index === 1 ? outcome("unsupported") : unavailable);
		assert.deepEqual(await f.predict(), index === 1 ? outcome("unsupported") : unavailable);
		assert.equal(f.observers.size, 0);
	}
});

test("new run cancels a stale provider even if it never settles", async (t) => {
	const f = fixture(t);
	await f.end();
	const started = Promise.withResolvers();
	f.models.completeSimple = (_, __, { signal }) => {
		started.resolve(signal);
		return new Promise(() => {});
	};
	const result = f.predict();
	const signal = await started.promise;
	f.view.docs[LiveDoc.definition.kind].run = {};
	f.notify();
	assert.deepEqual(await result, outcome("cancelled"));
	assert.equal(signal.aborted, true);
	assert.equal(f.observers.size, 0);
});

test("only the last cancelled caller aborts the model; no new work after cancellation", async () => {
	const turn = new Turn(3, null);
	const a = new AbortController();
	const b = new AbortController();
	let active;
	const work = (signal) => {
		active = signal;
		return new Promise(() => {});
	};
	const p = turn.join(a.signal, work);
	const q = turn.join(b.signal, work);
	await Promise.resolve();
	a.abort();
	assert.deepEqual(await p, empty);
	assert.equal(active.aborted, false);
	b.abort();
	assert.deepEqual(await q, empty);
	assert.equal(active.aborted, true);
	assert.deepEqual(await turn.join(undefined, async () => ready), empty);
});

test("bounded timeout suppresses a late successful answer", async () => {
	const turn = new Turn(3, null);
	const late = delay(40, ready);
	assert.deepEqual(await turn.join(undefined, () => late, 5), outcome("timeout"));
	await late;
	assert.deepEqual(await turn.join(undefined, async () => ready), outcome("timeout"));
});

test("provider switches are rejected even with identical model ids", async (t) => {
	const f = fixture(t);
	await f.start();
	f.row.model = { ...choice, provider: "different" };
	f.view.docs[AgentDoc.definition.kind].model.provider = "different";
	f.finish();
	assert.deepEqual(await f.predict(), outcome("ticket"));
	assert.equal(f.calls.length, 0);
});

test("cancelling before dispatch does not spend tokens", async () => {
	const turn = new Turn(3, null);
	const caller = new AbortController();
	let dispatched = false;
	const pending = turn.join(caller.signal, async () => {
		dispatched = true;
		return ready;
	});
	caller.abort();
	assert.deepEqual(await pending, empty);
	assert.equal(dispatched, false);
});

test("separate abstention, truncation, cancellation and malformed output without exposing content", async (t) => {
	for (const [stopReason, value, status] of [
		["stop", "NONE", "none"],
		["stop", "# private", "rejected"],
		["length", "partial", "length"],
		["aborted", "partial", "cancelled"],
	]) {
		const f = fixture(t);
		await f.end();
		f.models.completeSimple = async () => ({ stopReason, content: [text(value)] });
		assert.deepEqual(await f.predict(), outcome(status));
	}
});

test("repeated beforeRequest for a multi-step run uses only the final visible text", async (t) => {
	const f = fixture(t);
	await f.start();
	await f.start();
	await f.end();
	f.models.completeSimple = async () => ({
		provider: "adapter",
		stopReason: "stop",
		content: [{ type: "thinking", thinking: "private" }, text("Cho tôi xem "), text("ảnh trước và sau.")],
	});
	assert.deepEqual(await f.predict(), ready);
});

test("privacy: equivalent Unicode and labelled codes or phone numbers never reach prediction or a draft", async (t) => {
	for (const value of [
		"Mật khẩu: dummy".normalize("NFD"),
		"OTP: 000000",
		"Mã OTP là 000000",
		"Phone: +1 202 555 0100",
		"Số điện thoại: 0000 000 000",
	]) {
		const f = fixture(t);
		f.first.model[0].content[2] = text(value);
		await f.end();
		assert.equal((await f.predict()).status, "context");
		assert.equal(f.calls.length, 0);
		const [first, last] = entries();
		last.model[0].content = [text(value)];
		assert.equal(dialogue(first, last, "alice"), undefined);
		assert.equal(normalize(value).status, "rejected");
	}
	const safe = "So sánh màn hình nhập OTP 6 chữ số trên điện thoại.";
	assert.equal(normalize(safe).status, "ready");
});
