// Edge, existing disposable PromptLab session only. No sends, picker changes or screenshots.
// node scripts/next-lab/mobile.mjs shots/next/sessions.json
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const url = new URL(JSON.parse(readFileSync(process.argv[2], "utf8")).at(-1));
assert.equal(url.origin, "http://127.0.0.1:8840");
assert(!url.username && !url.password && !url.hash && !/token|sign-in/i.test(url.search));
assert(url.search.includes("pi.coding.app"));
const browser = await chromium.launch({ channel: "msedge" });
try {
	for (const hasTouch of [true, false]) {
		const page = await browser.newPage({
			storageState: "shots/signed-in.json",
			hasTouch,
			isMobile: hasTouch,
			viewport: { width: 390, height: 820 },
		});
		await page.goto(url.href);
		const composer = page.locator("[data-composer]");
		await composer
			.locator("[data-providers-model-trigger]")
			.filter({ hasText: "PromptLab Mock" })
			.waitFor({ timeout: 12000 });
		await page.evaluate(() => document.fonts.ready.then(() => true));
		for (const width of [320, 340, 360, 390, 430, 740]) {
			await page.setViewportSize({ width, height: width === 740 ? 360 : 820 });
			await page.waitForTimeout(250);
			const narrow = (await composer.boundingBox()).width < 296;
			const result = await composer.evaluate((root) => {
				// Require a 40px diameter (rounded controls) at each centre, not merely a large CSS box.
				const check = () =>
					[
						...root.querySelectorAll(
							'[data-composer-attach],[data-composer-send],[data-providers-picker],[data-sessions-location],[data-figure="context"]',
						),
					].map((el) => {
						const { x, y, width, height } = el.getBoundingClientRect();
						const left = Math.round(x + width / 2) - 20,
							top = Math.round(y + height / 2) - 20;
						for (let j = 0; j < 40; j++)
							for (let i = 0; i < 40; i++)
								if (
									(i - 19.5) ** 2 + (j - 19.5) ** 2 <= 400 &&
									!el.contains(document.elementFromPoint(left + i, top + j))
								)
									return false;
						return true;
					});
				const plain = check(),
					height = root.offsetHeight;
				// Synthetic layout probes only: exercise Pi's shrinking label and second-row fallback without switching provider.
				const model = root.querySelector("[data-providers-model-trigger]"),
					name = model.querySelector("[data-providers-name]");
				const original = name.textContent,
					level = model.cloneNode(false);
				level.removeAttribute("id");
				level.removeAttribute("data-providers-model-trigger");
				level.setAttribute("data-providers-thinking", "");
				level.style.flexShrink = "1";
				const variants = [];
				try {
					model.after(level);
					for (const label of ["A", "GPT-6.3 Astra", "A very long model name that needs ellipsis"]) {
						name.textContent = label;
						for (const value of ["low", "med", "high", "xhigh"]) {
							level.textContent = value;
							variants.push(check());
						}
					}
					return { height, plain, variants, withLevel: root.offsetHeight };
				} finally {
					level.remove();
					name.textContent = original;
				}
			});
			const context = `${width}px touch=${hasTouch}`;
			assert.equal(result.height, narrow ? 136 : 96, context);
			assert.equal(result.withLevel, width === 320 ? 136 : 96, context);
			assert.deepEqual(result.plain, Array(5).fill(true), context);
			for (const v of result.variants) assert.deepEqual(v, Array(6).fill(true), context);
			console.log(context, "pass");
		}
		await page.close();
	}
} finally {
	await browser.close();
}
