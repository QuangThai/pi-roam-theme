// node scripts/bench-background.mjs "quiet chat" --minutes=30 --sample=60
// --smoke tests visibility only on two blank tabs. It needs no lab sign-in.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		minutes: { type: "string", default: "30" },
		sample: { type: "string", default: "60" },
		smoke: { type: "boolean" },
	},
});
const [title] = positionals;
const duration = Number(values.minutes) * 60000;
const interval = Number(values.sample) * 1000;
if (
	(!values.smoke && (!title?.trim() || positionals.length !== 1)) ||
	!(duration >= 1000 && duration <= 86400000) ||
	!(interval >= 1000 && interval <= 3600000)
)
	throw Error('Expected "session title fragment" [--minutes=30] [--sample=60]');

// Playwright normally forces every page to remain focused, even with a different tab selected.
// Keep its CDP commands except for this emulation. Let Edge apply its native background timer policy.
async function connect(profile, child) {
	const file = join(profile, "DevToolsActivePort");
	for (let i = 0; i < 200 && !existsSync(file) && child.exitCode === null; i++) await wait(100);
	if (!existsSync(file)) throw Error("Edge did not start");
	const [port, path] = readFileSync(file, "utf8").trim().split(/\r?\n/);
	const socket = new WebSocket(`ws://127.0.0.1:${port}${path}`);
	await once(socket, "open");
	const transport = {
		send(message) {
			if (message.method === "Emulation.setFocusEmulationEnabled") message.params.enabled = false;
			socket.send(JSON.stringify(message));
		},
		close() {
			socket.close();
		},
	};
	socket.onmessage = ({ data }) => transport.onmessage?.(JSON.parse(data));
	socket.onclose = () => transport.onclose?.();
	return chromium.connectOverCDP(transport, { timeout: 15000 });
}

const executable = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA]
	.filter(Boolean)
	.map((root) => join(root, "Microsoft", "Edge", "Application", "msedge.exe"))
	.find(existsSync);
if (!executable) throw Error("Expected Microsoft Edge on Windows");
const profile = mkdtempSync(join(tmpdir(), "ink-background-"));
const edge = spawn(
	executable,
	[
		"--headless=new",
		"--no-first-run",
		"--no-default-browser-check",
		"--disable-background-networking",
		"--remote-debugging-port=0",
		"--remote-debugging-address=127.0.0.1",
		`--user-data-dir=${profile}`,
		"about:blank",
	],
	{ windowsHide: true, stdio: "ignore" },
);
let browser;
try {
	browser = await connect(profile, edge);
	const context = await browser.newContext({
		...(values.smoke ? {} : { storageState: "shots/signed-in.json" }),
		viewport: { width: 1360, height: 820 },
		colorScheme: "dark",
	});
	const page = await context.newPage();
	if (!values.smoke) {
		await page.goto("http://127.0.0.1:8840/?app=pi.coding.app");
		await page.locator("[data-coding-places] [data-coding-row]").filter({ hasText: title }).first().click();
		await page
			.locator(
				"[data-transcript-scroller] [data-transcript-user],[data-transcript-scroller] [data-transcript-markdown]",
			)
			.first()
			.waitFor();
		await wait(3000);
	}
	const other = await context.newPage();
	const client = await context.newCDPSession(page);
	await client.send("Performance.enable");
	const read = async () =>
		Object.fromEntries((await client.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]));
	const state = await page.evaluateHandle(() => {
		let changes = 0;
		document.addEventListener("visibilitychange", () => changes++);
		const session = document.querySelector("[data-coding-session]")?.dataset.codingSession;
		return () => ({
			changes,
			visibility: document.visibilityState,
			valid:
				session &&
				session === document.querySelector("[data-coding-session]")?.dataset.codingSession &&
				getComputedStyle(document.body).fontFamily.includes("Inter Variable"),
		});
	});
	const inspect = () => state.evaluate((get) => get());
	for (const phase of ["before", "hidden", "after"]) {
		const hidden = phase === "hidden";
		await (hidden ? other : page).bringToFront();
		await wait(500);
		const initial = await inspect();
		if (initial.visibility !== (hidden ? "hidden" : "visible") || (!values.smoke && !initial.valid))
			throw Error(`Unexpected tab state during ${phase}: ${initial.visibility}`);
		if (values.smoke) {
			console.log(initial.visibility);
			continue;
		}
		const total = hidden ? duration : Math.min(duration, interval);
		for (let elapsed = 0, sample = 0; elapsed < total; elapsed += interval, sample++) {
			const start = await read();
			await wait(Math.min(interval, total - elapsed));
			const end = await read();
			const current = await inspect();
			if (!current.valid || current.changes !== initial.changes || current.visibility !== initial.visibility)
				throw Error("Page state changed during measurement");
			await client.send("HeapProfiler.collectGarbage");
			const m = await read();
			const delta = (key) => +((end[key] - start[key]) * 1000).toFixed(2);
			console.log(
				JSON.stringify({
					phase,
					sample,
					hidden,
					elapsedMs: delta("Timestamp"),
					taskMs: delta("TaskDuration"),
					scriptMs: delta("ScriptDuration"),
					styleMs: delta("RecalcStyleDuration"),
					layoutMs: delta("LayoutDuration"),
					heapMiB: +(m.JSHeapUsedSize / 1048576).toFixed(2),
					nodes: m.Nodes,
					listeners: m.JSEventListeners,
				}),
			);
		}
	}
} finally {
	const closed = once(edge, "close");
	if (browser) {
		const session = await browser.newBrowserCDPSession().catch(() => null);
		await session?.send("Browser.close").catch(() => {});
		await browser.close().catch(() => {});
	}
	if (edge.exitCode === null) {
		await Promise.race([closed, wait(3000)]);
		if (edge.exitCode === null) edge.kill();
	}
	rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
