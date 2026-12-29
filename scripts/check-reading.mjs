// Run with Node 26 and Edge. Exercise the composed CSS, not just the palette seeds.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { PALETTE_IDS } from "../palettes/seeds.ts";

const browser = await chromium.launch({ channel: "msedge" });
try {
	const page = await browser.newPage();
	await page.setContent(
		`<!doctype html><html data-ink-width="comfortable"><body><span></span><div data-transcript-markdown><div data-text-context="prose"><p>Đọc <code>thread_create</code> và <strong>kiểm tra kết quả</strong>.</p><pre><code>example</code></pre></div></div></body></html>`,
	);
	for (const name of ["theme", "palettes", "appearance", "markdown"])
		await page.addStyleTag({ path: `styles/${name}.css` });
	const results = await page.evaluate((ids) => {
		const root = document.documentElement;
		const probe = document.querySelector("span");
		const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
		const style = getComputedStyle(probe);
		const cache = new Map();
		function light(color) {
			if (cache.has(color)) return cache.get(color);
			ctx.fillStyle = color;
			ctx.fillRect(0, 0, 1, 1);
			const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (v) => v / 255).map((x) =>
				x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
			);
			const value = 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
			cache.set(color, value);
			return value;
		}
		const rows = [];
		for (const scheme of ["light", "dark"]) {
			root.dataset.colorScheme = scheme;
			root.style.colorScheme = scheme;
			for (const id of ids) {
				root.setAttribute(`data-quangthai-${scheme}`, id);
				for (let level = 80; level <= 140; level++) {
					root.style.setProperty("--ink-fade", `${Math.max(0, 100 - level)}%`);
					root.style.setProperty("--ink-emphasis", `${Math.max(0, level - 100)}%`);
					for (const [name, ink, grounds] of [
						["primary", "var(--th-text)", ["rail", "surface", "canvas", "soft", "soft-hover", "open"]],
						["muted", "var(--th-muted)", ["rail", "surface", "canvas", "soft", "soft-hover", "open"]],
						["time", "color-mix(in oklab,var(--th-muted) 88%,var(--th-canvas))", ["rail", "canvas"]],
						["prose", "color-mix(in oklab,var(--th-text) 92%,var(--th-canvas))", ["canvas", "surface"]],
					]) {
						probe.style.color = ink;
						const a = light(style.color);
						for (const ground of grounds) {
							probe.style.backgroundColor = `var(--th-${ground})`;
							const b = light(style.backgroundColor);
							rows.push({ scheme, id, level, name, ground, b, ratio: Math.max(a / b, b / a) });
						}
					}
				}
			}
			root.removeAttribute(`data-quangthai-${scheme}`);
		}
		return rows;
	}, PALETTE_IDS);
	assert.equal(results.length, 42 * 61 * 16);
	const low = results.filter((r) => r.ratio < 4.5);
	console.log(results.length, "pairs;", low.length, "below 4.5", low.slice(0, 2));
	for (const name of ["muted", "time", "prose"]) {
		const rows = results.filter(
			(r) => r.level === 80 && r.name === name && r.ground === (name === "prose" ? "canvas" : "rail"),
		);
		console.log(name, rows.length, rows.filter((r) => r.ratio < 4.5).length, Math.min(...rows.map((r) => r.ratio)));
	}
	assert.equal(new Set(results.filter((r) => r.ground === "canvas").map((r) => r.b)).size, 42);
	assert.equal(low.length, 0);
	for (const width of [320, 390, 1360]) {
		await page.setViewportSize({ width, height: 844 });
		const sizes = await page.evaluate(() => {
			const prose = document.querySelector("[data-text-context]");
			const p = prose.querySelector("p");
			p.style.fontSize = innerWidth < 768 ? "16px" : "14px";
			p.style.lineHeight = "1.625";
			const code = p.querySelector("code");
			const inline = parseFloat(getComputedStyle(code).fontSize);
			const height = p.offsetHeight;
			const text = document.createTextNode(code.textContent);
			code.replaceWith(text);
			const plain = p.offsetHeight;
			text.replaceWith(code);
			return {
				inline,
				plain,
				height,
				block: parseFloat(getComputedStyle(prose.querySelector("pre code")).fontSize),
			};
		});
		assert.equal(sizes.inline, width < 768 ? 14.4 : 12.6);
		assert.equal(sizes.height, sizes.plain);
		assert.equal(sizes.block, 13);
	}
} finally {
	await browser.close();
}
