import { chromium } from "playwright-core";

const [mode, count = "5", title = "List the files"] = process.argv.slice(2);
if (!["on", "off", "no-css"].includes(mode) || !Number.isInteger(+count) || +count < 1)
	throw Error("Expected on|off|no-css [runs] [lab session title fragment]");
const browser = await chromium.launch({ channel: "msedge" });
const url = "http://127.0.0.1:8840/?app=pi.coding.app";
async function run() {
	const context = await browser.newContext({
		storageState: "shots/signed-in.json",
		viewport: { width: 1360, height: 820 },
		colorScheme: "dark",
	});
	try {
		let page = await context.newPage();
		page.setDefaultTimeout(10000);
		let client = await context.newCDPSession(page);
		await client.send("Performance.enable");
		const metrics = async () =>
			Object.fromEntries(
				(await client.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]),
			);
		let errors = 0;
		page.on("pageerror", () => errors++);
		const result = { mode };
		const measure = async (key, action) => {
			const before = await metrics();
			await action();
			const after = await metrics();
			for (const name of ["TaskDuration", "ScriptDuration", "RecalcStyleDuration", "LayoutDuration"])
				result[key + name.replace("Duration", "")] = Math.round(
					1000 * (after[name] - (key === "cold" || key === "warm" ? 0 : before[name])),
				);
		};
		const ready = async () => {
			await page.locator("[data-composer] [role=textbox]").first().waitFor();
			return page.evaluate(() => performance.now());
		};
		for (const key of ["cold", "warm"]) {
			if (key === "warm") {
				await page.close();
				page = await context.newPage();
				page.setDefaultTimeout(10000);
				page.on("pageerror", () => errors++);
				client = await context.newCDPSession(page);
				await client.send("Performance.enable");
			}
			await measure(key, async () => {
				await page.goto(url, { waitUntil: "domcontentloaded" });
				result[`${key}Ready`] = Math.round(await ready());
				await page.waitForTimeout(600);
			});
			Object.assign(
				result,
				await page.evaluate((k) => {
					const entries = performance.getEntriesByType("resource");
					const sum = (field, re) =>
						Math.round(entries.filter((x) => re.test(x.name)).reduce((s, x) => s + x[field], 0) / 1024);
					return {
						[`${k}KiB`]: sum("transferSize", /./),
						[`${k}JsKiB`]: sum("decodedBodySize", /\.js($|\?)/),
						[`${k}CssKiB`]: sum("decodedBodySize", /\.css($|\?)/),
						[`${k}FontsKiB`]: sum("transferSize", /woff2/),
						[`${k}Fcp`]: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime),
					};
				}, key),
			);
		}
		const active = await page.evaluate(() => getComputedStyle(document.body).fontFamily.includes("Inter Variable"));
		if (active !== (mode !== "off")) throw Error("Unexpected theme state");
		if (mode === "no-css") {
			const sheets = await page.evaluate(() => {
				const own = [...document.styleSheets].filter((sheet) =>
					[...sheet.cssRules].some((rule) => rule.cssText.includes("--th-canvas:")),
				);
				for (const sheet of own) sheet.disabled = true;
				return own.length;
			});
			if (sheets !== 1) throw Error("Expected one theme stylesheet");
			await page.waitForTimeout(600);
		}
		for (const name of ["Design notes", "School app"]) {
			const expand = page.getByRole("button", { name: `Show what is in ${name}` });
			if (await expand.count()) await expand.first().click();
		}
		const row = page.locator("[data-coding-places] [data-coding-row]").filter({ hasText: title }).first();
		await row.waitFor();
		await measure("chat", async () => {
			await row.click();
			await page.locator("[data-transcript-scroller] [data-transcript-user]").first().waitFor();
			await page.waitForTimeout(850);
		});
		await page.waitForTimeout(600);
		// A concurrent lab reload can silently replace the build under test.
		result.titleScope = await page.evaluate(() => {
			const key = "--quangthai-controls";
			if (document.querySelector("[data-title-bar]")?.style.getPropertyValue(key)) return "bar";
			if (document.documentElement.style.getPropertyValue(key)) return "root";
			return "absent";
		});
		await measure("idle", () => page.waitForTimeout(1500));
		await measure("scroll", async () => {
			Object.assign(
				result,
				await page
					.locator("[data-transcript-scroller]")
					.first()
					.evaluate(async (el) => {
						const height = el.scrollHeight - el.clientHeight;
						if (height < 100) throw Error("Need a scrollable chat");
						const times = [];
						for (let i = 0; i <= 60; i++) {
							times.push(await new Promise((resolve) => requestAnimationFrame(resolve)));
							el.scrollTop = height * Math.abs(1 - i / 30);
						}
						const gaps = times
							.slice(1)
							.map((t, i) => t - times[i])
							.sort((a, b) => a - b);
						return { height, frame95: Math.round(gaps[56]), slowFrames: gaps.filter((v) => v > 25).length };
					}),
			);
		});
		await measure("stream", async () => {
			await page.evaluate(async () => {
				const host = document.createElement("div");
				document.body.append(host);
				for (let i = 0; i < 100; i++) {
					const p = document.createElement("p");
					p.innerHTML = "Example <strong>text</strong> <code>value</code> ".repeat(12);
					host.replaceChildren(p);
					await Promise.resolve();
				}
				host.remove();
			});
		});
		await client.send("HeapProfiler.collectGarbage");
		result.heapMiB = Math.round(((await metrics()).JSHeapUsedSize / 1048576) * 10) / 10;
		result.errors = errors;
		return result;
	} finally {
		await context.close();
	}
}
try {
	console.error(browser.version());
	for (let i = 0; i < +count; i++) console.log(JSON.stringify(await run()));
} finally {
	await browser.close();
}
