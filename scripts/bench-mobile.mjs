// A warmed, scrollable conversation in a signed-in theme-lab. No uploads or prompts.
// node scripts/bench-mobile.mjs "title fragment" [--rounds=1] [--widths=320,390,430] [--cpu=1,4,6]
// CPU slowdown applies to the drawer and scroll sweep, not navigation. Drawer times
// include Playwright input and visibility checks, not the full transition duration.
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";

const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		rounds: { type: "string", default: "1" },
		widths: { type: "string", default: "320,390,430" },
		cpu: { type: "string", default: "1,4,6" },
	},
});
const [title] = positionals;
const rounds = Number(values.rounds);
function list(value, min, max) {
	const items = value.split(",").map(Number);
	if (
		items.some((item) => !Number.isInteger(item) || item < min || item > max) ||
		new Set(items).size !== items.length
	)
		throw Error(`Expected distinct integers in the range ${min}–${max}`);
	return items;
}
const widths = list(values.widths, 320, 767);
const rates = list(values.cpu, 1, 20);
if (positionals.length !== 1 || !title.trim() || !Number.isSafeInteger(rounds) || rounds < 1)
	throw Error('Expected "session title fragment" [--rounds=1] [--widths=320,390,430] [--cpu=1,4,6]');

const browser = await chromium.launch({ channel: "msedge", ignoreDefaultArgs: ["--hide-scrollbars"] });
const height = 844;
try {
	console.error(browser.version());
	for (const width of widths) {
		// Start wide so the named session is accessible without opening a mobile drawer.
		const page = await browser.newPage({
			storageState: "shots/signed-in.json",
			viewport: { width: 1360, height },
			isMobile: true,
			hasTouch: true,
			deviceScaleFactor: 2,
			colorScheme: "dark",
		});
		await page.goto("http://127.0.0.1:8840/?app=pi.coding.app");
		await page.locator("[data-coding-places] [data-coding-row]").filter({ hasText: title }).first().click();
		const transcript = page.locator("[data-coding-session] [data-transcript-scroller]").first();
		await transcript.locator("[data-transcript-user],[data-transcript-markdown]").first().waitFor();
		await page.setViewportSize({ width, height });
		await page.evaluate(() => document.fonts.ready.then(() => true));
		await page.waitForTimeout(1500);
		const origin = await page.evaluate(() => performance.timeOrigin);
		const client = await page.context().newCDPSession(page);
		await client.send("Performance.enable");
		const metrics = async () =>
			Object.fromEntries(
				(await client.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]),
			);
		await transcript.evaluate(sweep);
		await page.waitForTimeout(600);
		for (let round = 0; round < rounds; round++) {
			for (const cpu of round % 2 ? rates.toReversed() : rates) {
				await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });
				const drawer = await toggleDrawer(page);
				const before = await metrics();
				const scroll = await transcript.evaluate(sweep);
				const after = await metrics();
				const delta = (name) => Math.round(1000 * (after[name] - before[name]));
				const layout = await transcript.evaluate((el) => ({
					viewport: innerWidth,
					overflowPx: document.documentElement.scrollWidth - document.documentElement.clientWidth,
					bottomPx: Math.round(el.scrollHeight - el.clientHeight - el.scrollTop),
					origin: performance.timeOrigin,
					theme: getComputedStyle(document.body).fontFamily.includes("Inter Variable"),
				}));
				if (layout.origin !== origin || !layout.theme || layout.viewport !== width)
					throw Error("Lab reloaded or mobile theme unavailable");
				console.log(
					JSON.stringify({
						width,
						height,
						cpu,
						round,
						...drawer,
						...scroll,
						overflowPx: layout.overflowPx,
						bottomPx: layout.bottomPx,
						taskMs: delta("TaskDuration"),
						styleMs: delta("RecalcStyleDuration"),
						layoutMs: delta("LayoutDuration"),
						scriptMs: delta("ScriptDuration"),
					}),
				);
			}
		}
		await page.close();
	}
} finally {
	await browser.close();
}

async function toggleDrawer(page) {
	const drawer = page.locator("[data-coding-drawer]");
	const open = page.locator("[data-coding-rail-open]");
	await open.waitFor();
	const start = performance.now();
	await open.tap();
	await drawer.waitFor();
	const drawerOpenMs = Math.round(performance.now() - start);
	await page.waitForTimeout(600);
	const drawerOverflowPx = await drawer.evaluate((el) => el.scrollWidth - el.clientWidth);
	const closing = performance.now();
	await page.keyboard.press("Escape");
	await drawer.waitFor({ state: "hidden" });
	const drawerCloseMs = Math.round(performance.now() - closing);
	await page.waitForTimeout(600);
	return { drawerOpenMs, drawerCloseMs, drawerOverflowPx };
}

async function sweep(el) {
	const initialHeight = el.scrollHeight;
	if (initialHeight <= el.clientHeight) throw Error("Choose a scrollable conversation");
	const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
	const intervals = [];
	let last = await frame();
	for (let i = 1; i <= 40; i++) {
		el.scrollTop = (el.scrollHeight - el.clientHeight) * Math.abs(1 - i / 20);
		const now = await frame();
		intervals.push(now - last);
		last = now;
	}
	intervals.sort((a, b) => a - b);
	return {
		initialHeight,
		finalHeight: el.scrollHeight,
		frame95Ms: Math.round(intervals[37]),
		slowFrames: intervals.filter((ms) => ms > 25).length,
	};
}
