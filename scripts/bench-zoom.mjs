// From the repository root, with an idle session visible in the signed-in theme-lab sidebar:
// node scripts/bench-zoom.mjs baseline "session title fragment"
// Repeat with compare after applying the candidate. Keep shots/ private.
// Model desktop page zoom by scaling the CSS viewport and DPR together. This leaves
// browser preferences untouched. Fractional CSS dimensions round to the nearest pixel.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { differentPixels } from "./visual-pixels.mjs";

const [mode, title, extra] = process.argv.slice(2);
if (!["baseline", "compare"].includes(mode) || !title?.trim() || extra !== undefined)
	throw Error('Usage: node scripts/bench-zoom.mjs baseline|compare "session title fragment"');

const root = "shots/visual-zoom";
const manifest = join(root, "baseline", "session.json");
const saved = mode === "compare" ? JSON.parse(readFileSync(manifest, "utf8")) : undefined;
const capturedAt = saved ? saved.capturedAt : Date.now();
if (!Number.isFinite(capturedAt)) throw Error("Missing baseline reference time");
const windowSize = { width: 1360, height: 820 };
const levels = [80, 100, 125, 150, 200];
const browser = await chromium.launch({ channel: "msedge", ignoreDefaultArgs: ["--hide-scrollbars"] });
try {
	const run = { title, browser: browser.version(), windowSize, levels, capturedAt };
	if (saved && JSON.stringify(saved) !== JSON.stringify(run)) throw Error("Baseline parameters differ");
	const captures = new Map();
	const samples = [];
	for (const scheme of ["light", "dark"]) {
		for (const zoom of levels) {
			const factor = zoom / 100;
			const viewport = {
				width: Math.round(windowSize.width / factor),
				height: Math.round(windowSize.height / factor),
			};
			const page = await browser.newPage({
				storageState: "shots/signed-in.json",
				colorScheme: scheme,
				viewport: windowSize,
				deviceScaleFactor: factor,
			});
			page.setDefaultTimeout(20000);
			await page.clock.setFixedTime(new Date(capturedAt));
			await page.addInitScript((scheme) => {
				const sync = () => {
					const root = document.documentElement;
					if (root && root.dataset.colorScheme !== scheme) root.dataset.colorScheme = scheme;
				};
				new MutationObserver(sync).observe(document, {
					subtree: true,
					childList: true,
					attributeFilter: ["data-color-scheme"],
				});
				sync();
			}, scheme);
			await page.goto("http://127.0.0.1:8840/?app=pi.coding.app");
			const origin = await page.evaluate(() => performance.timeOrigin);
			// Select at desktop width before 200% zoom hides the sidebar.
			await page.locator("[data-coding-places] [data-coding-row]").filter({ hasText: title }).first().click();
			const transcript = page.locator("[data-coding-session] [data-transcript-scroller]").first();
			await transcript.locator("[data-transcript-user],[data-transcript-markdown]").first().waitFor();
			await page.mouse.move(0, 0);
			await page.setViewportSize(viewport);
			await transcript.waitFor();
			const field = page.locator("[data-coding-session] [data-composer] [role=textbox]").first();
			await field.waitFor();
			await page.evaluate(() => document.fonts.ready.then(() => true));
			// A fractional zoom can leave the same chat with two different off-screen
			// height estimates. Measure the visible history before comparing its end.
			await page.waitForTimeout(1200);
			await transcript.evaluate(async (list) => {
				const range = list.scrollHeight - list.clientHeight;
				const steps = Math.min(30, Math.ceil(range / Math.max(1, list.clientHeight)));
				for (let i = 0; steps > 0 && i <= steps * 2; i++) {
					list.scrollTop = (list.scrollHeight - list.clientHeight) * Math.abs(1 - i / steps);
					await new Promise((resolve) => requestAnimationFrame(resolve));
				}
			});
			await page.waitForTimeout(1500);
			const state = await field.evaluate((element) => {
				const box = element.getBoundingClientRect();
				return {
					origin: performance.timeOrigin,
					scheme: document.documentElement.dataset.colorScheme,
					theme: getComputedStyle(document.body).fontFamily.includes("Inter Variable"),
					width: innerWidth,
					height: innerHeight,
					dpr: devicePixelRatio,
					overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
					composerVisible: box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth,
				};
			});
			if (origin !== state.origin || !state.theme || scheme !== state.scheme)
				throw Error("Page reloaded or missing requested theme");
			if (state.width !== viewport.width || state.height !== viewport.height || Math.abs(state.dpr - factor) > 0.001)
				throw Error(`Unexpected viewport or DPR at ${zoom}%`);
			const file = `${scheme}-${zoom}.png`;
			const png = await page.screenshot({ animations: "disabled", caret: "hide", scale: "device" });
			captures.set(file, png);
			let changedPixels;
			if (saved) {
				const before = readFileSync(join(root, "baseline", file));
				changedPixels = before.equals(png) ? 0 : await differentPixels(page, before, png);
			}
			const { width, height, dpr, overflow, composerVisible } = state;
			const result = JSON.stringify({
				mode,
				scheme,
				zoom,
				width,
				height,
				dpr,
				overflow,
				composerVisible,
				changedPixels,
			});
			samples.push(result);
			console.log(result);
			if (changedPixels || overflow || !composerVisible) process.exitCode = 1;
			await page.close();
		}
	}
	const output = join(root, mode);
	mkdirSync(output, { recursive: true });
	for (const [file, png] of captures) writeFileSync(join(output, file), png);
	if (!saved) writeFileSync(manifest, JSON.stringify(run));
	mkdirSync("shots/metrics", { recursive: true });
	writeFileSync("shots/metrics/zoom.jsonl", `${samples.join("\n")}\n`);
} finally {
	await browser.close();
}
