// node scripts/visual-surfaces.mjs baseline "idle session" "--pane-title=project session"
// Repeat with compare after applying the candidate. Use a disposable lab with no active
// shells or pending prompts. Only navigate, scroll and open existing views. Keep shots private.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "playwright-core";
import { differentPixels } from "./visual-pixels.mjs";

const targets = {
	settings: "[data-me]",
	files: "[data-files-drop], [data-files-rows], [data-files-path], [data-files-outside]",
	terminal: "[data-terminals-list], [data-terminals-empty], [data-terminals-nowhere], [data-terminals-pane]",
	inbox: "[data-coding-inbox]",
	code: "[data-transcript-markdown] [data-code-snippet] pre",
	composer: "[data-composer] [role=textbox]",
};
const { positionals, values } = parseArgs({
	allowPositionals: true,
	options: {
		"pane-title": { type: "string" },
		surfaces: { type: "string" },
		widths: { type: "string" },
	},
});
const [mode, title] = positionals;
const paneTitle = values["pane-title"] ?? title;
const surfaces = values.surfaces?.split(",") ?? Object.keys(targets);
const widths = (values.widths ?? "1360").split(",").map(Number);
if (
	positionals.length !== 2 ||
	!["baseline", "compare"].includes(mode) ||
	!title.trim() ||
	!paneTitle.trim() ||
	surfaces.some((s) => !Object.hasOwn(targets, s)) ||
	widths.some((w) => ![1360, 940, 390].includes(w)) ||
	new Set(surfaces).size !== surfaces.length ||
	new Set(widths).size !== widths.length
)
	throw Error(
		'Expected baseline|compare "session title" [--pane-title=...] [--surfaces=settings,files,terminal,inbox,code,composer] [--widths=1360,940,390]',
	);

const root = "shots/visual-surfaces";
const manifest = join(root, "baseline", "session.json");
const saved = mode === "compare" ? JSON.parse(readFileSync(manifest, "utf8")) : undefined;
const height = 820;
const browser = await chromium.launch({ channel: "msedge", ignoreDefaultArgs: ["--hide-scrollbars"] });
try {
	const capturedAt = saved?.capturedAt ?? Date.now();
	const run = { title, paneTitle, surfaces, widths, height, browser: browser.version(), capturedAt };
	if (saved && JSON.stringify(run) !== JSON.stringify(saved)) throw Error("Baseline parameters differ");
	const captures = new Map();
	for (const scheme of ["light", "dark"]) {
		for (const surface of surfaces) {
			console.log(`Opening ${surface} (${scheme})`);
			const page = await browser.newPage({
				storageState: "shots/signed-in.json",
				colorScheme: scheme,
				viewport: { width: 1360, height },
				deviceScaleFactor: 2,
			});
			page.setDefaultTimeout(15000);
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
			const modal = surface === "settings" ? "&modal=pi.chrome.me/preferences" : "";
			await page.goto(`http://127.0.0.1:8840/?app=pi.coding.app${modal}`);
			const origin = await page.evaluate(() => performance.timeOrigin);
			await openSurface(page, surface);
			await page.mouse.move(0, 0);
			// Session controls and the project diff arrive after the transcript and can shift the title.
			if (surface !== "settings" && surface !== "inbox") await page.waitForTimeout(3000);
			for (const width of widths) {
				await page.setViewportSize({ width, height });
				const target = page.locator(targets[surface]).first();
				await target.waitFor();
				await page.evaluate(() => document.fonts.ready.then(() => true));
				if (surface === "code")
					await target.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
				await page.waitForTimeout(900);
				if ((await page.evaluate(() => performance.timeOrigin)) !== origin)
					throw Error("Lab reloaded during capture");
				if (!(await page.evaluate(() => getComputedStyle(document.body).fontFamily.includes("Inter Variable"))))
					throw Error("Theme missing");
				const file = `${surface}-${scheme}-${width}.png`;
				const box = await target.boundingBox();
				if (!box || box.y >= height || box.y + box.height <= 0 || box.x >= width || box.x + box.width <= 0)
					throw Error(`Target outside viewport for ${file}`);
				const png = await page.screenshot({ animations: "disabled", caret: "hide", scale: "css" });
				captures.set(file, png);
				if (!saved) continue;
				const before = readFileSync(join(root, "baseline", file));
				const count = before.equals(png) ? 0 : await differentPixels(page, before, png);
				console.log(`${file}: ${count} changed pixels`);
				if (count) process.exitCode = 1;
			}
			await page.close();
		}
	}
	const output = join(root, mode);
	mkdirSync(output, { recursive: true });
	for (const [name, data] of captures) writeFileSync(join(output, name), data);
	if (!saved) writeFileSync(manifest, JSON.stringify(run));
	console.log(`Saved ${captures.size} captures in ${output}`);
} finally {
	await browser.close();
}

async function openSurface(page, surface) {
	if (surface === "settings") return;
	if (surface === "inbox") return page.locator("[data-coding-inbox-entry]").first().click();
	const rows = page.locator("[data-coding-places] [data-coding-row]");
	await rows.first().waitFor({ state: "attached" });
	for (const project of ["Design notes", "School app"]) {
		const expand = page.getByRole("button", { name: `Show what is in ${project}` });
		if (await expand.count()) await expand.first().click();
	}
	const part = surface === "terminal" ? "pi.terminals.pane" : surface === "files" ? "pi.files.pane" : undefined;
	await rows
		.filter({ hasText: part ? paneTitle : title })
		.first()
		.click();
	await page.locator("[data-coding-session] [data-transcript-scroller]").first().waitFor();
	if (!part || (await page.locator(targets[surface]).first().isVisible())) return;
	// Open only the pane. Never press New terminal, open a file, or type in a composer.
	await page.locator("[data-coding-add]").first().click();
	await page.locator(`[data-coding-add-menu] [data-coding-add-item="${part}"]`).click();
}
