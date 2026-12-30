// node scripts/bench-css.mjs "chat title fragment" [--surfaces=home,chat,settings] [--top=12]
// Force one full restyle of each settled lab page. Tracing inflates the times. Compare
// selector attempts, then validate changes with untraced runs of bench-switch.mjs.
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { labRow } from "./bench-session.mjs";

const paths = {
	home: "/",
	chat: "/?app=pi.coding.app",
	settings: "/?app=pi.coding.app&modal=pi.chrome.me/preferences",
};
const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: { "switch-to": { type: "string" }, surfaces: { type: "string" }, top: { type: "string" } },
});
const [title] = positionals;
const destination = values["switch-to"];
const surfaces = values.surfaces?.split(",") ?? (destination ? ["chat"] : Object.keys(paths));
const limit = Number(values.top ?? 12);
if (
	positionals.length > 1 ||
	(destination !== undefined && (!destination.trim() || destination === title || surfaces.join() !== "chat")) ||
	(surfaces.includes("chat") && !title?.trim()) ||
	surfaces.some((s) => !Object.hasOwn(paths, s)) ||
	new Set(surfaces).size !== surfaces.length ||
	!Number.isSafeInteger(limit) ||
	limit < 1
)
	throw Error(
		'Expected "chat title fragment" [--surfaces=home,chat,settings] [--top=12] [--switch-to="another session"]',
	);

const browser = await chromium.launch({ channel: "msedge" });
try {
	for (const surface of surfaces) {
		const page = await browser.newPage({
			storageState: "shots/signed-in.json",
			viewport: { width: 1360, height: 820 },
			colorScheme: "dark",
		});
		try {
			await page.goto(`http://127.0.0.1:8840${paths[surface]}`);
			if (surface === "chat") {
				await (await labRow(page, title)).click();
				const chat = page.locator("[data-coding-session] [data-transcript-scroller]").first();
				await chat.locator("[data-transcript-user],[data-transcript-markdown]").first().waitFor();
			} else
				await page
					.locator(surface === "home" ? "[data-app-tile]" : "[data-me]")
					.first()
					.waitFor();
			await page.mouse.move(0, 0);
			await page.evaluate(() => document.fonts.ready.then(() => true));
			await page.waitForTimeout(2500);
			const selectors = await page.evaluate(themeSelectors);
			if (!selectors.length) throw Error("Theme missing");
			const target = destination ? await labRow(page, destination) : undefined;
			const sample = await profile(page, new Set(selectors), target);
			console.log(JSON.stringify({ surface, ...(target ? { interaction: "switch" } : {}), ...sample }));
		} catch (error) {
			// Playwright call logs can include private titles, locators and page content.
			throw Error(
				`CSS profile failed for ${surface} (${error.name}). Check the lab, theme, session and Edge version.`,
			);
		} finally {
			await page.close();
		}
	}
} finally {
	await browser.close();
}

// Only report static selector text present in the compiled theme. Pi and Ink can
// share a selector, so these totals are a candidate list, not exclusive attribution.
function themeSelectors() {
	const selectors = new Set();
	function visit(rules) {
		for (const rule of rules) {
			if (rule.selectorText) selectors.add(rule.selectorText);
			if (rule.cssRules) visit(rule.cssRules);
		}
	}
	for (const sheet of document.styleSheets) {
		if (sheet.href && /\/quangthai-theme\.[\w.]+\.css$/.test(sheet.href)) visit(sheet.cssRules);
	}
	return [...selectors];
}

async function profile(page, selectors, target) {
	const session = page.locator("[data-coding-session]").first();
	const previous = target ? await session.getAttribute("data-coding-session") : null;
	let point;
	if (target) {
		await target.scrollIntoViewIfNeeded();
		await target.click({ trial: true });
		const box = await target.boundingBox();
		if (!box) throw Error("Target row not visible");
		point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
	}
	const client = await page.context().newCDPSession(page);
	const rows = new Map();
	client.on("Tracing.dataCollected", ({ value }) => {
		for (const event of value) {
			if (event.name !== "SelectorStats") continue;
			for (const entry of event.args?.selector_stats?.selector_timings ?? []) {
				const selector = entry.selector;
				if (!selectors.has(selector)) continue;
				const row = rows.get(selector) ?? { selector, attempts: 0, matches: 0, us: 0 };
				row.attempts += entry.match_attempts;
				row.matches += entry.match_count;
				row.us += entry["elapsed (us)"];
				rows.set(selector, row);
			}
		}
	});
	await client.send("Tracing.start", {
		transferMode: "ReportEvents",
		traceConfig: {
			includedCategories: [
				"devtools.timeline",
				"disabled-by-default-devtools.timeline",
				"disabled-by-default-blink.debug",
				"blink.debug",
				...(target ? [] : ["blink"]),
				"disabled-by-default-devtools.timeline.selectorStats",
			],
		},
	});
	// The page is closed after the trace. No theme attributes or saved settings change.
	let elements;
	if (point) {
		// Avoid Playwright's locator tracing while CDP is collecting selector statistics.
		await page.mouse.click(point.x, point.y);
		// Keep the window fixed. Check the result after CDP releases the trace.
		await page.waitForTimeout(2500);
	} else
		elements = await page.evaluate(() => {
			const probe = new CSSStyleSheet();
			probe.replaceSync("* { --ink-restyle-probe: 1; }");
			document.adoptedStyleSheets = [...document.adoptedStyleSheets, probe];
			document.body.getBoundingClientRect();
			return document.querySelectorAll("*").length;
		});
	const complete = new Promise((resolve) => client.once("Tracing.tracingComplete", resolve));
	await client.send("Tracing.end");
	await complete;
	if (point) {
		const changed = await session.evaluate(
			(el, old) =>
				el.dataset.codingSession !== old &&
				!el.querySelector("[data-transcript-loading]") &&
				!!el.querySelector("[data-transcript-scroller] :is([data-transcript-user],[data-transcript-markdown])"),
			previous,
		);
		if (!changed) throw Error("No new transcript");
		elements = await page.locator("*").count();
	}
	if (!rows.size) throw Error("No selector timings");
	const all = [...rows.values()].sort((a, b) => b.us - a.us);
	const sum = (key) => all.reduce((total, row) => total + row[key], 0);
	return {
		elements,
		attempts: sum("attempts"),
		matches: sum("matches"),
		selectorUs: sum("us"),
		top: all.slice(0, limit),
	};
}
