// Edge fixture, deliberately NOT a Pi E2E. No lab, session, storage state or network needed.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { chromium } from "playwright-core";
import { PALETTE_IDS } from "../palettes/seeds.ts";

const browser = await chromium.launch({ channel: "msedge" });
const report = [];
try {
	for (const [width, deviceScaleFactor] of [
		[320, 1],
		[390, 2],
		[768, 1.25],
		[1360, 1.5],
	]) {
		const page = await browser.newPage({
			viewport: { width, height: 820 },
			deviceScaleFactor,
			hasTouch: width < 768,
			reducedMotion: "reduce",
		});
		const cdp = await page.context().newCDPSession(page);
		const read = async () => {
			await cdp.send("HeapProfiler.collectGarbage");
			return cdp.send("Memory.getDOMCounters");
		};
		await page.setContent(
			`<!doctype html><style>*{box-sizing:border-box} [data-empty]::before{content:attr(aria-placeholder)}</style><div data-composer><div data-composer-field><div><div role="textbox" contenteditable="true" data-empty data-message aria-placeholder="Ask"></div></div></div><span hidden></span></div>`,
		);
		for (const path of [
			"styles/theme.css",
			"styles/palettes.css",
			"styles/appearance.css",
			"styles/chat.css",
			"styles/phone.css",
			"next-prompt/ghost/ghost.css",
		])
			await page.addStyleTag({ path });
		const code = stripTypeScriptTypes(readFileSync("next-prompt/ghost/index.ts", "utf8"));
		await page.addScriptTag({ type: "module", content: `${code}\nwindow.attachGhost=mount;` });
		await page.waitForFunction(() => window.attachGhost);
		const before = await read();
		const matrix = await page.evaluate((ids) => {
			const root = document.documentElement;
			const composer = document.querySelector("[data-composer]");
			const field = document.querySelector("[role=textbox]");
			const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
			function light(color) {
				ctx.fillStyle = color;
				ctx.fillRect(0, 0, 1, 1);
				const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (v) => v / 255).map((x) =>
					x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
				);
				return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
			}
			let count = 0,
				min = Infinity;
			for (const scheme of ["light", "dark"])
				for (const id of ids)
					for (const level of [80, 140])
						for (const size of [12, 18]) {
							root.dataset.colorScheme = scheme;
							root.style.colorScheme = scheme;
							root.setAttribute(`data-quangthai-${scheme}`, id);
							root.style.fontSize = `${size}px`;
							root.style.setProperty("--ink-fade", `${Math.max(0, 100 - level)}%`);
							root.style.setProperty("--ink-emphasis", `${Math.max(0, level - 100)}%`);
							const initial = composer.offsetHeight;
							const ghost = window.attachGhost(document.querySelector("[hidden]"), {}, () => {}, {
								accept: (s) => s,
								hint: (s) => s,
							});
							if (!ghost.eligible()) throw Error("Not eligible");
							ghost.show("Show me the updated screenshot. ".repeat(7));
							const button = document.querySelector("[data-quangthai-next-prompt]");
							const a = light(getComputedStyle(button).color),
								b = light(getComputedStyle(composer).backgroundColor);
							min = Math.min(min, a / b > b / a ? a / b : b / a);
							if (
								getComputedStyle(field, "::before").content !== "none" ||
								composer.offsetHeight !== initial ||
								button.getBoundingClientRect().right > composer.getBoundingClientRect().right ||
								field.textContent
							)
								throw Error("layout or draft");
							field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", cancelable: true }));
							if (button.isConnected) throw Error("dismiss");
							ghost.destroy();
							count++;
						}
			return { count, min };
		}, PALETTE_IDS);
		const after = await read();
		report.push({ width, deviceScaleFactor, before, after, ...matrix });
		assert(matrix.min >= 4.5);
		await page.close();
	}
} finally {
	await browser.close();
	mkdirSync("shots/next", { recursive: true });
	writeFileSync("shots/next/stress.json", JSON.stringify(report, null, 2));
	console.log(report);
}
