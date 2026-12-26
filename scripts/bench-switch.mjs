// Run against a signed-in theme-lab with three distinct sessions and no side panes.
// node scripts/bench-switch.mjs [--off] [--scroll] [--profile] [rounds|--minutes=30] [title1 title2 title3]
// --profile records CPU through the settle delay and samples heap after GC once per round.
// --minutes implies --profile, finishes the current round and reports drift from the first warm round.
// --allocations samples surviving JS allocations after two warm-up rounds. Use separate runs for timing.
// --off verifies an already disabled theme. --scroll sweeps the last chat each round.
// The first round opens each chat. Later rounds measure returns in the same tab.
// content is the first animation frame with the new transcript, next the following frame.
// bar counts root attribute mutations. bottom is the remaining scroll distance after settling.
import { chromium } from "playwright-core";

const args = process.argv.slice(2);
const scroll = args.includes("--scroll");
const durations = args.filter((arg) => arg.startsWith("--minutes="));
const timed = durations.length > 0;
const durationMs = timed ? Number(durations[0].slice("--minutes=".length)) * 60000 : 0;
if (timed && (durations.length !== 1 || !Number.isFinite(durationMs) || durationMs <= 0))
	throw Error("Expected one positive duration in minutes");
const allocations = args.includes("--allocations");
const profile = timed || allocations || args.includes("--profile");
const enabled = !args.includes("--off");
const titles = args.filter((arg) => !["--off", "--scroll", "--profile", "--allocations", ...durations].includes(arg));
const rounds = timed ? Infinity : Number(titles.shift() ?? 5);
if (allocations && (timed || rounds < 3)) throw Error("Use --allocations with at least three fixed rounds");
const names = titles.length ? titles : ["Say only: hi.", "List the files", "Use a subagent"];
if (names.length !== 3 || (!timed && (!Number.isInteger(rounds) || rounds < 1)))
	throw Error("Expected rounds or --minutes=N, optionally followed by three session titles");
const browser = await chromium.launch({ channel: "msedge", ignoreDefaultArgs: ["--hide-scrollbars"] });
try {
	const p = await browser.newPage({
		storageState: "shots/signed-in.json",
		viewport: { width: 1360, height: 820 },
		deviceScaleFactor: 2,
		colorScheme: "dark",
	});
	await p.goto("http://127.0.0.1:8840/?app=pi.coding.app");
	await p.locator("[data-coding-places] [data-coding-row]").first().waitFor({ state: "attached" });
	const origin = timed ? await p.evaluate(() => performance.timeOrigin) : undefined;
	const verify = async () => {
		if ((await p.evaluate(() => getComputedStyle(document.body).fontFamily.includes("Inter Variable"))) !== enabled)
			throw Error("Unexpected theme state");
	};
	await verify();
	for (const n of ["Design notes", "School app"]) {
		const f = p.getByRole("button", { name: `Show what is in ${n}` });
		if (await f.count()) {
			await f.first().click();
			await p.waitForTimeout(400);
		}
	}

	const client = profile ? await p.context().newCDPSession(p) : undefined;
	if (client) {
		await client.send("Performance.enable");
		console.error(browser.version());
	}
	const metrics = async () =>
		Object.fromEntries((await client.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]));
	const start = performance.now();
	let firstWarm;
	for (let i = 0; i < rounds * names.length; i++) {
		const idx = i % names.length;
		if (timed && idx === 0 && i > 0 && performance.now() - start >= durationMs) break;
		const row = p.locator("[data-coding-places] [data-coding-row]").filter({ hasText: names[idx] }).first();
		await p.evaluate(() => {
			const q = (s) => document.querySelector(s),
				old = q("[data-coding-session]")?.dataset.codingSession;
			window.switchFinished = new Promise((resolve) => {
				document.addEventListener(
					"click",
					() => {
						const changes = new MutationObserver((records) => {
							r.bar += records.length;
						});
						changes.observe(document.documentElement, {
							attributes: true,
							attributeFilter: ["data-quangthai-bar-add"],
						});
						const t = performance.now(),
							now = () => Math.round(performance.now() - t),
							r = { bar: 0, sk: null, visible: null, end: null },
							skeleton = () => q("[data-transcript-loading]");
						const ob = new MutationObserver(() => {
							if (skeleton()) r.sk ??= now();
							else if (r.sk !== null) r.end ??= now();
						});
						ob.observe(document.body, { childList: true, subtree: true });
						function frame() {
							const s = skeleton(),
								session = q("[data-coding-session]"),
								list = session?.querySelector("[data-transcript-scroller]");
							if (s && Number(getComputedStyle(s).opacity) > 0.05) r.visible ??= now();
							if (
								!s &&
								session &&
								session.dataset.codingSession !== old &&
								list?.clientHeight &&
								list.querySelector("[data-transcript-user],[data-transcript-markdown]")
							) {
								r.content = now();
								changes.disconnect();
								ob.disconnect();
								requestAnimationFrame(() => resolve({ ...r, next: now(), height: list.scrollHeight }));
								return;
							}
							if (now() > 6500) {
								changes.disconnect();
								ob.disconnect();
								resolve({ ...r, error: true, changed: session?.dataset.codingSession !== old, list: !!list });
								return;
							}
							requestAnimationFrame(frame);
						}
						requestAnimationFrame(frame);
					},
					{ once: true, capture: true },
				);
			});
		});
		const before = client ? await metrics() : undefined;
		await row.click();
		const r = await p.evaluate(() => window.switchFinished);
		if (r.error) throw Error("No transcript");
		await p.waitForTimeout(600);
		const check = await p.evaluate(() => {
			const el = document.querySelector("[data-coding-session] [data-transcript-scroller]");
			return {
				bottom: Math.round(el.scrollHeight - el.scrollTop - el.clientHeight),
				add: document.querySelectorAll("[data-quangthai-add]").length,
				title: !!document.querySelector("[data-quangthai-session-name]"),
			};
		});
		if (before) {
			const after = await metrics();
			for (const key of ["Task", "Script", "RecalcStyle", "Layout"]) {
				const name = `${key}Duration`;
				r[`${key}Ms`] = Math.round(1000 * (after[name] - before[name]));
			}
		}
		const sweep = scroll && idx === names.length - 1 ? await sweepChat(p) : undefined;
		if (client && idx === names.length - 1) {
			await client.send("HeapProfiler.collectGarbage");
			if (allocations && i === names.length * 2 - 1)
				await client.send("HeapProfiler.startSampling", { samplingInterval: 8192 });
			if (allocations && i === names.length * rounds - 1) {
				const { profile } = await client.send("HeapProfiler.stopSampling");
				r.sampledBytes = allocationGroups(profile.head);
			}
			const m = await metrics();
			r.memory = {
				heapMiB: +(m.JSHeapUsedSize / 1048576).toFixed(2),
				nodes: m.Nodes,
				listeners: m.JSEventListeners,
			};
			if (timed) {
				if ((await p.evaluate(() => performance.timeOrigin)) !== origin)
					throw Error("Lab reloaded during memory profiling. Start a fresh run.");
				r.elapsedMs = Math.round(performance.now() - start);
				// Round zero opens chats for the first time, before their caches settle.
				if (i >= names.length) {
					firstWarm ??= r.memory;
					r.drift = {
						heapMiB: +(r.memory.heapMiB - firstWarm.heapMiB).toFixed(2),
						nodes: r.memory.nodes - firstWarm.nodes,
						listeners: r.memory.listeners - firstWarm.listeners,
					};
				}
			}
		}
		await verify();
		console.log(
			JSON.stringify({ enabled, round: Math.floor(i / names.length), session: idx, ...r, ...check, sweep }),
		);
	}
} finally {
	await browser.close();
}

// Keep filenames, user data and stack frames out of the saved report. A shared bundle
// includes every plugin, so this split alone cannot identify a specific plugin as owner.
function allocationGroups(root) {
	const totals = { plugins: 0, page: 0, unattributed: 0 };
	const visit = ({ callFrame, children, selfSize }, parent) => {
		const group = !callFrame.url ? parent : /\/plugins\.\w+\.js$/.test(callFrame.url) ? "plugins" : "page";
		totals[group] += selfSize;
		for (const child of children) visit(child, group);
	};
	visit(root, "unattributed");
	return totals;
}

// Record how much history is drawn. Scrolling to the top can load earlier pages,
// so a first sweep and another over already loaded rows are different workloads.
async function sweepChat(page) {
	return page
		.locator("[data-coding-session] [data-transcript-scroller]")
		.first()
		.evaluate(async (list) => {
			const sample = () => ({
				height: list.scrollHeight,
				rows: list.querySelectorAll("[data-row-key]").length,
				blocks: list.querySelectorAll("[data-code-snippet]").length,
			});
			const before = sample();
			if (before.height <= list.clientHeight) throw Error("Choose a scrollable last chat");
			const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
			let last = await frame();
			const intervals = [];
			for (let i = 1; i <= 40; i++) {
				list.scrollTop = (list.scrollHeight - list.clientHeight) * Math.abs(1 - i / 20);
				const now = await frame();
				intervals.push(now - last);
				last = now;
			}
			intervals.sort((a, b) => a - b);
			return {
				before,
				after: sample(),
				frame95: Math.round(intervals[37]),
				slowFrames: intervals.filter((ms) => ms > 25).length,
			};
		});
}
