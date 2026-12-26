// From the repository root, with theme-lab signed in via npm run shots:
// node scripts/visual-regression.mjs baseline "List the files"
// Add --palettes=ink,tide,moss or --palettes=all to both commands for explicit colour checks.
// Apply the candidate to the same lab, then run the same command with compare.
// Use an idle conversation. Browser version, time labels and lab data must stay fixed.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { attributeOf } from "../palettes/attribute.ts";
import { DEFAULT_PALETTE, PALETTE_IDS, PALETTES } from "../palettes/seeds.ts";

const [mode, title, flag, extra] = process.argv.slice(2);
if (
	!["baseline", "compare"].includes(mode) ||
	!title?.trim() ||
	(flag !== undefined && !flag.startsWith("--palettes=")) ||
	extra !== undefined
) {
	throw Error(
		'Usage: node scripts/visual-regression.mjs baseline|compare "session title fragment" [--palettes=all|ink,tide]',
	);
}
const selection = flag?.slice("--palettes=".length);
const palettes = selection === "all" ? PALETTE_IDS : selection?.split(",");
if (palettes && (palettes.some((id) => !PALETTE_IDS.includes(id)) || new Set(palettes).size !== palettes.length))
	throw Error(`Expected distinct palette IDs from ${PALETTE_IDS.join(", ")}`);
const root = "shots/visual-regression";
const manifest = join(root, "baseline", "session.json");
const widths = [1360, 940, 390];
const height = 820;
const browser = await chromium.launch({ channel: "msedge", ignoreDefaultArgs: ["--hide-scrollbars"] });
try {
	const saved = mode === "compare" ? JSON.parse(readFileSync(manifest, "utf8")) : undefined;
	const capturedAt = saved ? saved.capturedAt : Date.now();
	if (!Number.isFinite(capturedAt)) throw Error("Run baseline again to record the reference time");
	const session = { title, browser: browser.version(), widths, height, palettes, capturedAt };
	if (saved && JSON.stringify(saved) !== JSON.stringify(session)) {
		throw Error("Baseline session title, viewport sizes, palettes or browser version differ");
	}
	const captures = new Map();
	for (const scheme of ["light", "dark"]) {
		const page = await browser.newPage({
			storageState: "shots/signed-in.json",
			colorScheme: scheme,
			viewport: { width: widths[0], height },
			deviceScaleFactor: 2,
		});
		page.setDefaultTimeout(15000);
		// Keep relative time labels identical while animations and timers still run.
		await page.clock.setFixedTime(new Date(capturedAt));
		// Override Pi's saved scheme in this document only. No preference writes.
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
		const rows = page.locator("[data-coding-places] [data-coding-row]");
		await rows.first().waitFor({ state: "attached" });
		for (const project of ["Design notes", "School app"]) {
			const expand = page.getByRole("button", { name: `Show what is in ${project}` });
			if (await expand.count()) await expand.first().click();
		}
		await rows.filter({ hasText: title }).first().click();
		const transcript = page.locator("[data-coding-session] [data-transcript-scroller]");
		await transcript.locator("[data-transcript-user],[data-transcript-markdown]").first().waitFor();
		await page.mouse.move(0, 0);
		for (const width of widths) {
			await page.setViewportSize({ width, height });
			await transcript.first().waitFor();
			await page.evaluate(() => document.fonts.ready.then(() => true));
			await page.waitForTimeout(900);
			if (!(await page.evaluate(() => getComputedStyle(document.body).fontFamily.includes("Inter Variable"))))
				throw Error("Theme missing");
			for (const id of palettes ?? [undefined]) {
				if (id) {
					const canvas = await page.evaluate(
						async ({ key, value }) => {
							const root = document.documentElement;
							if (value === null) root.removeAttribute(key);
							else root.setAttribute(key, value);
							await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
							return getComputedStyle(root).getPropertyValue("--th-canvas").trim().toLowerCase();
						},
						{ key: attributeOf(scheme), value: id === DEFAULT_PALETTE ? null : id },
					);
					if (canvas !== PALETTES[id][scheme].canvas.toLowerCase())
						throw Error(`Unexpected canvas for ${id} ${scheme}: ${canvas}`);
				}
				const file = `${id ? `${id}-` : ""}${scheme}-${width}.png`;
				const png = await page.screenshot({ animations: "disabled", caret: "hide", scale: "css" });
				captures.set(file, png);
				if (mode === "baseline") continue;
				const before = readFileSync(join(root, "baseline", file));
				const count = before.equals(png) ? 0 : await differentPixels(page, before, png);
				console.log(`${file}: ${count} changed pixels`);
				if (count) process.exitCode = 1;
			}
		}
		await page.close();
	}
	const output = join(root, mode);
	mkdirSync(output, { recursive: true });
	for (const [name, data] of captures) writeFileSync(join(output, name), data);
	if (mode === "baseline") writeFileSync(manifest, JSON.stringify(session));
	console.log(`Saved ${captures.size} captures in ${output}`);
} finally {
	await browser.close();
}

// Different encodings of identical pixels should pass. Decode only mismatched PNGs.
async function differentPixels(page, before, after) {
	return page.evaluate(
		async (images) => {
			const [a, b] = await Promise.all(
				images.map(async (image) => {
					const bytes = Uint8Array.from(atob(image), (char) => char.charCodeAt(0));
					const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
					const { width, height } = bitmap;
					const ctx = new OffscreenCanvas(width, height).getContext("2d");
					ctx.drawImage(bitmap, 0, 0);
					bitmap.close();
					return { width, height, pixels: new Uint32Array(ctx.getImageData(0, 0, width, height).data.buffer) };
				}),
			);
			if (a.width !== b.width || a.height !== b.height) throw Error("Image dimensions differ");
			let count = 0;
			for (let i = 0; i < a.pixels.length; i++) if (a.pixels[i] !== b.pixels[i]) count++;
			return count;
		},
		[before.toString("base64"), after.toString("base64")],
	);
}
