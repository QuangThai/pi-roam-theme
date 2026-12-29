// Lab only. Run separately before installing Next Prompt (A), installed/off (B), enabled (C).
// sessions.json: absolute URLs of disposable coding sessions, first used for cold/warm loads.
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";

const phase = process.argv[2];
if (!["A", "B", "C"].includes(phase)) throw Error("Expected A, B or C");
const urls = JSON.parse(readFileSync("shots/next/sessions.json", "utf8"));
for (const value of urls) {
	const u = new URL(value);
	if (u.origin !== "http://127.0.0.1:8840" || u.username || u.password || u.hash || /token|sign-in/i.test(u.search))
		throw Error("Expected a lab session");
}
const browser = await chromium.launch({
	channel: "msedge",
	ignoreDefaultArgs: [
		"--disable-background-timer-throttling",
		"--disable-renderer-backgrounding",
		"--disable-backgrounding-occluded-windows",
	],
});
const viewport = { width: 1360, height: 820 };
const data = { phase, viewport, edge: browser.version(), samples: [], switches: [], memory: [] };
const output = `shots/next/bench-${phase}-${Date.now()}.json`;
try {
	for (let i = 0; i < 5; i++) {
		const ctx = await browser.newContext({
			storageState: "shots/signed-in.json",
			viewport,
			colorScheme: "dark",
			serviceWorkers: "block",
		});
		const page = await ctx.newPage();
		const cdp = await ctx.newCDPSession(page);
		await cdp.send("Performance.enable");
		const metrics = async () =>
			Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]));
		let requests = 0;
		page.on("request", () => requests++);
		await page.addInitScript(() => {
			window.shifts = 0;
			new PerformanceObserver((l) => {
				for (const e of l.getEntries()) if (!e.hadRecentInput) window.shifts += e.value;
			}).observe({ type: "layout-shift", buffered: true });
		});
		for (const cold of [true, false]) {
			requests = 0;
			if (cold) await page.goto(urls[0], { waitUntil: "domcontentloaded" });
			else await page.reload({ waitUntil: "domcontentloaded" });
			await page.waitForFunction(
				() =>
					document.querySelector("[data-coding-session] [data-composer-field] [role=textbox]")?.clientHeight > 0 &&
					!document.querySelector("[data-transcript-loading]"),
				null,
				{ timeout: 15000 },
			);
			const sample = await page.evaluate(() => ({
				readyMs: performance.now(),
				ink: getComputedStyle(document.body).fontFamily.includes("Inter Variable"),
			}));
			await page.waitForTimeout(350);
			Object.assign(
				sample,
				await page.evaluate(() => ({
					cls: window.shifts,
					jsBytes: performance
						.getEntriesByType("resource")
						.filter((e) => /\.m?js(?:\?|$)/.test(e.name))
						.reduce((sum, e) => sum + e.decodedBodySize, 0),
				})),
			);
			const m = await metrics();
			data.samples.push({
				...sample,
				cold,
				warmup: i === 0,
				requests,
				styleMs: m.RecalcStyleDuration * 1000,
				layoutMs: m.LayoutDuration * 1000,
				taskMs: m.TaskDuration * 1000,
			});
		}
		if (i === 4) {
			const memory = async () => {
				await cdp.send("HeapProfiler.collectGarbage");
				const { JSHeapUsedSize, Nodes, JSEventListeners } = await metrics();
				const detached = process.argv.includes("--no-probe")
					? null
					: await cdp
							.send("DOM.getDetachedDomNodes")
							.then((r) => r.detachedNodes.length)
							.catch(() => null);
				data.memory.push({ JSHeapUsedSize, Nodes, JSEventListeners, detached });
			};
			await memory();
			if (urls.length > 1) {
				for (let k = 1; k <= 22; k++) {
					const ms = await page.evaluate(
						(url) => {
							const a = [
								...document.querySelectorAll("[data-coding-row][href], [data-coding-row] a[href]"),
							].find((el) => el.href.includes(new URL(url).pathname.split("/").at(-1)));
							if (!a) return null;
							const id = () => document.querySelector("[data-coding-session]")?.dataset.codingSession;
							const last = id();
							const t = performance.now();
							a.click();
							return new Promise((resolve) => {
								function next() {
									const now = performance.now() - t;
									if (
										id() &&
										id() !== last &&
										!document.querySelector("[data-transcript-loading]") &&
										document.querySelector("[data-coding-session] [role=textbox]")?.clientHeight
									)
										return resolve(now);
									if (now > 5000) return resolve(null);
									requestAnimationFrame(next);
								}
								requestAnimationFrame(next);
							});
						},
						urls[k % 2],
					);
					if (ms === null) {
						data.switchIncomplete = true;
						break;
					}
					data.switches.push(ms);
					await page.waitForTimeout(180);
					if (k % 2 === 0) await memory();
				}
			}
			data.scroll = await page.evaluate(async () => {
				const el = document.querySelector("[data-transcript-scroller]");
				const range = el ? el.scrollHeight - el.clientHeight : 0;
				if (range <= 0) return null;
				const times = [];
				let then = performance.now();
				for (let n = 0; n < 60; n++) {
					el.scrollTop = range * Math.abs(1 - n / 29.5);
					await new Promise(requestAnimationFrame);
					const now = performance.now();
					times.push(now - then);
					then = now;
				}
				return { range, times };
			});
			const idle = async () => {
				const start = await metrics();
				await page.waitForTimeout(3000);
				const end = await metrics();
				return {
					taskMs: (end.TaskDuration - start.TaskDuration) * 1000,
					wallMs: (end.Timestamp - start.Timestamp) * 1000,
				};
			};
			data.idle = await idle();
			await cdp.send("Emulation.setFocusEmulationEnabled", { enabled: false });
			const blank = await ctx.newPage();
			await blank.bringToFront();
			await page.waitForTimeout(250);
			if (await page.evaluate(() => document.hidden)) data.background = await idle();
			await memory();
		}
		await ctx.close();
		console.log(phase, i, data.samples.at(-1).readyMs);
	}
} finally {
	writeFileSync(output, JSON.stringify(data, null, 2));
	await browser.close();
}
