import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { resolve } from "node:path";
import test from "node:test";
import {
	AssistantEntry,
	BACKGROUND_CONTEXT,
	sessionOf,
	until,
	viewer,
	withAbortSignal,
} from "@earendil-works/pi-roam/v1";
import { makeWorkspace, Things } from "@earendil-works/pi-roam/v1/server";
import { AgentConversation, SessionWorkspace } from "@earendil-works/pi-roam/v1/sessions";
import {
	owner,
	person,
	ROOT_CONVERSATION,
	TEST_MODEL_PROVIDER,
	testModelProvider,
	testServer,
} from "@earendil-works/pi-roam/v1/testing";
import { Predictions } from "../contract.ts";

const plugin = resolve(import.meta.dirname, "..");
test("real Pi worker, faux provider, signed-in WebSocket client", async (t) => {
	// Pi's test kit symlinks the two fixture plugin directories. Windows directory junctions
	// do not need Developer Mode; this mock lives only in this isolated Node test process.
	if (process.platform === "win32") {
		const symlink = fs.symlink;
		t.mock.method(fs, "symlink", (target, path, type) => symlink(target, path, type === "file" ? type : "junction"));
		syncBuiltinESMExports();
		t.after(() => {
			t.mock.restoreAll();
			syncBuiltinESMExports();
		});
	}
	const ctx = withAbortSignal(AbortSignal.timeout(90000), BACKGROUND_CONTEXT);
	// The unrelated SSH plugin cannot activate its socket on this Windows test host.
	const server = await testServer({ plugins: [plugin, TEST_MODEL_PROVIDER], idleMs: 60000, leaveOut: ["ssh"] }, ctx);
	try {
		const by = await owner(server, ctx);
		const client = await server.client(by, ctx);
		const reply = "Show me the comparison.";
		const pi = await server.host.root(async (c) => (await c.get(Things, {})).pi({}, c), ctx);
		const provider = await testModelProvider(server, { workspace: pi, by, script: [reply] }, ctx);
		const { workspace } = await server.host.root(
			async (c) =>
				makeWorkspace(
					await c.get(Things, {}),
					SessionWorkspace,
					{
						workspace: pi,
						name: "Fixture",
						by: { kind: "person", person: by.person },
						input: { location: null, model: { provider, model: "faux-1", thinking: "off" } },
					},
					c,
				),
			ctx,
		);
		const params = { session: sessionOf(workspace), conversation: ROOT_CONVERSATION };
		const ref = await client.get(Predictions, params, ctx);
		const second = await (await server.client(by, ctx)).get(Predictions, params, ctx);
		const agent = await client.get(AgentConversation, params, ctx);
		try {
			assert.equal(await until(ref.watching, Boolean, ctx), true);
			assert.deepEqual(await ref.predict({ answer: 1 }, ctx), { status: "ticket", text: "" });
			const guest = await person(server, { name: "Read only", in: [workspace], role: viewer }, ctx);
			const restricted = await server.client(guest, ctx);
			const denied = await restricted.get(Predictions, params, ctx);
			assert.equal(denied.predict, undefined);
			denied.release();
			await agent.submit({ parts: ["Fix the layout."], whenBusy: "followUp", requestId: "r1" }, ctx);
			const view = await until(
				agent.view,
				(v) => v?.entries.at(-1)?.kind === AssistantEntry.kind && !v.docs["pi.live"]?.run,
				ctx,
			);
			const answer = view.entries.at(-1).id;
			const result = await Promise.all([ref.predict({ answer }, ctx), second.predict({ answer }, ctx)]);
			const expected = { status: "ready", text: reply };
			assert.deepEqual(result, [expected, expected]);
			const after = await until(agent.view, Boolean, ctx);
			assert.deepEqual(
				after.entries.map((e) => e.id),
				view.entries.map((e) => e.id),
			);
			// Keep the same real worker and both signed-in clients across a long run of turns.
			await t.test("predict before and after a manual context compaction", async () => {
				let last = answer;
				for (let turn = 2; turn <= 102; turn++) {
					await agent.submit(
						{
							parts: [turn < 100 ? "Synthetic layout sample. ".repeat(48) : "Compare the layouts."],
							whenBusy: "followUp",
							requestId: `r${turn}`,
						},
						ctx,
					);
					const next = await until(
						agent.view,
						(v) =>
							v?.entries.at(-1)?.id > last &&
							v.entries.at(-1).kind === AssistantEntry.kind &&
							!v.docs["pi.live"]?.run,
						ctx,
					);
					last = next.entries.at(-1).id;
					if (turn >= 100) {
						const pair = await Promise.all([ref, second].map((client) => client.predict({ answer: last }, ctx)));
						assert.deepEqual(pair, [expected, expected]);
					}
					if (turn === 100) await agent.compact({}, ctx);
				}
			});
			assert.deepEqual(
				server.errors.map((e) => e.kind),
				[],
			);
		} finally {
			ref.release();
			second.release();
			agent.release();
		}
	} finally {
		await server.close(BACKGROUND_CONTEXT);
	}
});
