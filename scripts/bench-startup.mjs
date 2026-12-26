// node scripts/bench-startup.mjs [--runs=1] [--profiles=desktop,laptop,mobile,fast3g,slow4g]
// A cold page per sample, sharing only the browser process and the lab sign-in.
// Network profiles are explicit test budgets. Keep the desktop viewport and CPU for them.
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";

const budgets = {
	desktop: { cpu: 1 },
	laptop: { cpu: 4 },
	mobile: { cpu: 6 },
	fast3g: { cpu: 1, latencyMs: 400, downKbps: 1600, upKbps: 750 },
	slow4g: { cpu: 1, latencyMs: 150, downKbps: 3000, upKbps: 1000 },
};
const { values } = parseArgs({ options: { runs: { type: "string" }, profiles: { type: "string" } } });
const runs = Number(values.runs ?? 1);
const profiles = values.profiles?.split(",") ?? Object.keys(budgets);
if (
	!Number.isSafeInteger(runs) ||
	runs < 1 ||
	profiles.some((key) => !Object.hasOwn(budgets, key)) ||
	new Set(profiles).size !== profiles.length
)
	throw Error("Expected positive --runs and distinct --profiles=desktop,laptop,mobile,fast3g,slow4g");

const browser = await chromium.launch({ channel: "msedge" });
try {
	console.error(browser.version());
	for (let run = 1; run <= runs; run++) {
		for (const profile of run % 2 ? profiles : profiles.toReversed()) {
			console.error(`Cold startup: ${profile} (${run}/${runs})`);
			const result = await sample(profile);
			console.log(JSON.stringify({ profile, run, ...budgets[profile], ...result }));
			if (result.errors) process.exitCode = 1;
		}
	}
} finally {
	await browser.close();
}

async function sample(profile) {
	const mobile = profile === "mobile";
	const viewport = mobile ? { width: 390, height: 844 } : { width: 1360, height: 820 };
	const context = await browser.newContext({
		storageState: "shots/signed-in.json",
		serviceWorkers: "block",
		viewport,
		isMobile: mobile,
		hasTouch: mobile,
		deviceScaleFactor: mobile ? 2 : 1,
		colorScheme: "dark",
	});
	try {
		const page = await context.newPage();
		page.setDefaultTimeout(120000);
		let errors = 0;
		page.on("pageerror", () => errors++);
		const client = await context.newCDPSession(page);
		const { cpu, latencyMs, downKbps, upKbps } = budgets[profile];
		await client.send("Emulation.setCPUThrottlingRate", { rate: cpu });
		if (latencyMs) {
			await client.send("Network.enable");
			await client.send("Network.emulateNetworkConditionsByRule", {
				matchedNetworkConditions: [
					{
						urlPattern: "",
						latency: latencyMs,
						downloadThroughput: (downKbps * 1000) / 8,
						uploadThroughput: (upKbps * 1000) / 8,
					},
				],
			});
		}
		await client.send("Performance.enable");
		const metrics = async () =>
			Object.fromEntries(
				(await client.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value]),
			);
		const before = await metrics();
		await page.goto("http://127.0.0.1:8840/?app=pi.coding.app", { waitUntil: "domcontentloaded" });
		await page.locator("[data-composer] [role=textbox]").first().waitFor();
		const readyMs = await page.evaluate(() => Math.round(performance.now()));
		await page.waitForTimeout(600);
		const after = await metrics();
		const delta = (name) => Math.round(1000 * (after[name] - before[name]));
		const timing = await page.evaluate(() => {
			if (!getComputedStyle(document.body).fontFamily.includes("Inter Variable")) throw Error("Theme missing");
			const fcp = performance.getEntriesByName("first-contentful-paint")[0];
			return {
				width: innerWidth,
				height: innerHeight,
				fcpMs: fcp ? Math.round(fcp.startTime) : null,
				resourceKiB: Math.round(
					performance.getEntriesByType("resource").reduce((n, e) => n + e.transferSize, 0) / 1024,
				),
			};
		});
		return {
			...timing,
			readyMs,
			taskMs: delta("TaskDuration"),
			scriptMs: delta("ScriptDuration"),
			styleMs: delta("RecalcStyleDuration"),
			layoutMs: delta("LayoutDuration"),
			errors,
		};
	} finally {
		await context.close();
	}
}
