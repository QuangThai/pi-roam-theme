import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { suggestion } from "./mock.mjs";
export async function profile(p, phase, stats, send) {
	const file = `shots/next/turns-${phase}-${Date.now()}.json`;
	const rows = [];
	const f = p.locator("[data-composer] [role=textbox]");
	const ghost = p.locator("[data-quangthai-next-prompt]");
	const cdp = await p.context().newCDPSession(p);
	await cdp.send("Performance.enable");
	const metrics = async () =>
		Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((m) => [m.name, m.value]));
	await f.evaluate((el) => {
		const root = el.closest("[data-composer]");
		window.sample = {};
		el.addEventListener(
			"keydown",
			(e) => {
				const s = window.sample;
				const start = performance.now();
				const before = el.textContent;
				if (e.key === "x" || e.key === "y" || e.key === "Tab") {
					const observer = new MutationObserver(() => {
						if (el.textContent === before) return;
						observer.disconnect();
						s[e.key] = performance.now() - start;
					});
					observer.observe(el, { subtree: true, characterData: true, childList: true });
				}
			},
			true,
		);
		new MutationObserver(() => {
			const s = window.sample;
			if (root.querySelector("[data-composer-stop]")) s.busy = true;
			else if (s.busy && !s.idleAt) {
				s.idleAt = Date.now();
				s.height = root.offsetHeight;
			}
			if (!s.ghostAt && root.querySelector("[data-quangthai-next-prompt]")) {
				s.ghostAt = Date.now();
				s.deltaHeight = root.offsetHeight - s.height;
			}
		}).observe(root, { childList: true, subtree: true });
	});
	for (let n = 0; n < 7; n++) {
		await p.evaluate(() => {
			window.sample = {};
		});
		await f.focus();
		const count = stats.requests.length;
		await p.keyboard.press("x");
		await p.keyboard.press("y");
		await f.fill("");
		await p.waitForTimeout(150);
		assert.equal(stats.requests.length, count);
		const a = await metrics();
		await send(p, `Độ tương phản mẫu ${n + 1}`);
		await p.waitForFunction(() => window.sample.idleAt, null, { polling: 30, timeout: 11000 });
		const b = await metrics();
		await p.waitForTimeout(750);
		if (phase === "C") await ghost.waitFor({ timeout: 4000 });
		const entry = { n, warmup: n === 0, predictions: stats.requests.length - count };
		for (const k of ["TaskDuration", "ScriptDuration", "RecalcStyleDuration", "LayoutDuration"])
			entry[k] = 1000 * (b[k] - a[k]);
		if (await ghost.count()) {
			assert.equal((await f.innerText()).trim(), "");
			assert(await p.locator("[data-composer] [aria-label=Send]").isDisabled());
			await f.focus();
			await p.keyboard.press("Tab");
			await p.waitForTimeout(120);
			assert.equal((await f.innerText()).trim(), suggestion);
			await f.fill("");
		}
		Object.assign(entry, await p.evaluate(() => window.sample));
		const request = stats.requests[count];
		if (request) {
			entry.requestMs = request.end - request.start;
			entry.afterResponseMs = entry.ghostAt - request.end;
			entry.afterIdleMs = entry.ghostAt - entry.idleAt;
		}
		rows.push(entry);
		console.log(n, entry.predictions, entry.Tab, entry.deltaHeight);
		writeFileSync(file, JSON.stringify({ phase, rows, stats }, null, 2));
		assert.equal(entry.predictions, phase === "C" ? 1 : 0);
		if (phase === "C") assert(entry.Tab != null);
	}
}
