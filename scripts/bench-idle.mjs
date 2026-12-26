// Keep a quiet lab session in the foreground. No prompts or preferences are written.
import { chromium } from "playwright-core";

const [title, count = "6", seconds = "10"] = process.argv.slice(2);
if (!title?.trim() || !Number.isSafeInteger(+count) || +count < 1 || !(+seconds > 0 && +seconds <= 3600))
	throw Error('Usage: node scripts/bench-idle.mjs "session title fragment" [samples] [seconds per sample]');

const browser = await chromium.launch({ channel: "msedge" });
try {
	const page = await browser.newPage({
		storageState: "shots/signed-in.json",
		viewport: { width: 1360, height: 820 },
		colorScheme: "dark",
	});
	const client = await page.context().newCDPSession(page);
	await client.send("Performance.enable");
	const read = async () =>
		Object.fromEntries((await client.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]));
	await page.goto("http://127.0.0.1:8840/?app=pi.coding.app");
	await page.locator("[data-coding-places] [data-coding-row]").filter({ hasText: title }).first().click();
	const transcript = page.locator("[data-coding-session] [data-transcript-scroller]").first();
	await transcript.locator("[data-transcript-user],[data-transcript-markdown]").first().waitFor();
	await page.mouse.move(0, 0);
	await page.evaluate(() => document.fonts.ready.then(() => true));
	await page.waitForTimeout(3000);
	const state = () =>
		transcript.evaluate((node) => ({
			origin: performance.timeOrigin,
			session: node.closest("[data-coding-session]").dataset.codingSession,
			visible: !document.hidden,
			theme: getComputedStyle(document.body).fontFamily.includes("Inter Variable"),
		}));
	const initial = await state();
	if (!initial.visible || !initial.theme) throw Error("Expected a foreground tab with the theme enabled");
	for (let sample = 0; sample < +count; sample++) {
		const before = await read();
		await page.waitForTimeout(+seconds * 1000);
		const after = await read();
		if (JSON.stringify(await state()) !== JSON.stringify(initial)) throw Error("Page state changed during sampling");
		const delta = (name) => +((after[name] - before[name]) * 1000).toFixed(2);
		console.log(
			JSON.stringify({
				sample,
				elapsedMs: delta("Timestamp"),
				taskMs: delta("TaskDuration"),
				scriptMs: delta("ScriptDuration"),
				styleMs: delta("RecalcStyleDuration"),
				layoutMs: delta("LayoutDuration"),
				nodes: after.Nodes,
				listeners: after.JSEventListeners,
			}),
		);
	}
} finally {
	await browser.close();
}
