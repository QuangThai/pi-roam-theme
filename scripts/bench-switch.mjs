// Run against a signed-in theme-lab with three distinct sessions and no side panes.
// node scripts/bench-switch.mjs [rounds] [title1 title2 title3]
// The first round opens each chat. Later rounds measure returns in the same tab.
// content is the first animation frame with the new transcript, next the following frame.
// bar counts root attribute mutations. bottom is the remaining scroll distance after settling.
import { chromium } from "playwright-core";

const rounds = Number(process.argv[2] ?? 5);
const names = process.argv.length > 3 ? process.argv.slice(3) : ["Say only: hi.", "List the files", "Use a subagent"];
if (names.length !== 3 || !Number.isInteger(rounds) || rounds < 1)
	throw Error("Expected a positive round count and three session titles");
const browser = await chromium.launch({ channel: "msedge", ignoreDefaultArgs: ["--hide-scrollbars"] });
try {
	const p = await browser.newPage({
		storageState: "shots/signed-in.json",
		viewport: { width: 1360, height: 820 },
		deviceScaleFactor: 2,
		colorScheme: "dark",
	});
	await p.goto("http://127.0.0.1:8840/?app=pi.coding.app");
	await p.locator("[data-coding-places] [data-coding-row]").first().waitFor();
	if (!(await p.evaluate(() => getComputedStyle(document.body).fontFamily.includes("Inter Variable"))))
		throw Error("Expected the theme to be enabled");
	for (const n of ["Design notes", "School app"]) {
		const f = p.getByRole("button", { name: `Show what is in ${n}` });
		if (await f.count()) {
			await f.first().click();
			await p.waitForTimeout(400);
		}
	}

	for (let i = 0; i < rounds * names.length; i++) {
		const idx = i % names.length;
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
		console.log(JSON.stringify({ round: Math.floor(i / names.length), session: idx, ...r, ...check }));
	}
} finally {
	await browser.close();
}
