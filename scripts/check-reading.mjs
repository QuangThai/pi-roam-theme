// Run with Node 26 and Edge. Exercise the composed CSS, not just the palette seeds.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { PALETTE_IDS } from "../palettes/seeds.ts";

const browser = await chromium.launch({ channel: "msedge" });
try {
	const page = await browser.newPage();
	await page.setContent(
		`<!doctype html><html data-ink-width="comfortable"><body>
 <span></span>
 <div data-composer><div data-composer-field>
 <div contenteditable="true" role="textbox" aria-placeholder="Ask"></div>
 </div></div>
 <div data-transcript-markdown><div data-text-context="prose">
 <p>Đọc <code>thread_create</code> và <strong>kiểm tra kết quả</strong>.</p>
 <pre><code>example</code></pre>
 </div></div>
 </body></html>`,
	);
	for (const name of ["theme", "palettes", "appearance", "markdown", "chat", "phone"])
		await page.addStyleTag({ path: `styles/${name}.css` });
	const results = await page.evaluate((ids) => {
		const root = document.documentElement;
		const probe = document.querySelector("span");
		const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
		const style = getComputedStyle(probe);
		const cache = new Map();
		function light(color, overlay) {
			const key = overlay ? `${color}/${overlay}` : color;
			if (cache.has(key)) return cache.get(key);
			ctx.fillStyle = color;
			ctx.fillRect(0, 0, 1, 1);
			if (overlay) {
				ctx.fillStyle = overlay;
				ctx.fillRect(0, 0, 1, 1);
			}
			const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, (v) => v / 255).map((x) =>
				x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
			);
			const value = 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
			cache.set(key, value);
			return value;
		}
		const code = getComputedStyle(document.querySelector("p code"));
		const hint = getComputedStyle(document.querySelector("[role=textbox]"), "::before");
		const rows = [];
		for (const scheme of ["light", "dark"]) {
			root.dataset.colorScheme = scheme;
			root.style.colorScheme = scheme;
			for (const id of ids) {
				root.setAttribute(`data-quangthai-${scheme}`, id);
				for (let level = 80; level <= 140; level++) {
					root.style.setProperty("--ink-fade", `${Math.max(0, 100 - level)}%`);
					root.style.setProperty("--ink-emphasis", `${Math.max(0, level - 100)}%`);
					for (const [name, ink, grounds, overlay] of [
						["inline", code.color, ["canvas", "surface"], code.backgroundColor],
						["placeholder", hint.color, ["surface"]],
						["primary", "var(--th-text)", ["rail", "surface", "canvas", "soft", "soft-hover", "open"]],
						["muted", "var(--th-muted)", ["rail", "surface", "canvas", "soft", "soft-hover", "open"]],
						["time", "color-mix(in oklab,var(--th-muted) 88%,var(--th-canvas))", ["rail", "canvas"]],
						["prose", "color-mix(in oklab,var(--th-text) 92%,var(--th-canvas))", ["canvas", "surface"]],
					]) {
						probe.style.color = ink;
						const a = light(style.color);
						for (const ground of grounds) {
							probe.style.backgroundColor = `var(--th-${ground})`;
							const b = light(style.backgroundColor, overlay);
							rows.push({ scheme, id, level, name, ground, b, ratio: Math.max(a / b, b / a) });
						}
					}
				}
			}
			root.removeAttribute(`data-quangthai-${scheme}`);
		}
		return rows;
	}, PALETTE_IDS);
	assert.equal(results.length, 42 * 61 * 19);
	const low = results.filter((r) => r.ratio < 4.5);
	console.log(results.length, "pairs;", low.length, "below 4.5", low.slice(0, 2));
	for (const [name, ground] of Object.entries({
		muted: "rail",
		time: "rail",
		prose: "canvas",
		inline: "canvas",
		placeholder: "surface",
	})) {
		const rows = results.filter((r) => r.level === 80 && r.name === name && r.ground === ground);
		assert.equal(rows.length, 42);
		console.log(`${name} on ${ground} at 80%: minimum ${Math.min(...rows.map((r) => r.ratio)).toFixed(3)}:1`);
	}
	assert.equal(new Set(results.filter((r) => r.ground === "canvas" && r.name === "primary").map((r) => r.b)).size, 42);
	assert.equal(low.length, 0);
	const input = page.getByRole("textbox");
	const marker = () => input.evaluate((el) => getComputedStyle(el).backgroundImage);
	const frame = () => page.locator("[data-composer]").evaluate((el) => getComputedStyle(el).border);
	const idle = await frame();
	assert.equal(await marker(), "none");
	await page.keyboard.press("Tab");
	assert.ok(await input.evaluate((e) => e.matches(":focus-visible")));
	assert.match(await marker(), /linear-gradient/);
	assert.equal(await frame(), idle);
	await input.fill("Gõ tiếng Việt");
	assert.match(await marker(), /linear-gradient/);
	await input.evaluate((el) => el.setAttribute("aria-invalid", "true"));
	assert.equal(await marker(), "none");
	await input.evaluate((el) => el.removeAttribute("aria-invalid"));
	await page.emulateMedia({ forcedColors: "active" });
	assert.equal(await marker(), "none");
	await page.emulateMedia({ forcedColors: "none" });
	await input.blur();
	assert.equal(await marker(), "none");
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
	await page.close();
	// Force the file to fit at the right edge, but not its punctuation.
	for (const deviceScaleFactor of [1, 1.25, 1.5, 2]) {
		const phone = await browser.newPage({ viewport: { width: 320, height: 844 }, hasTouch: true, deviceScaleFactor });
		await phone.setContent(`<!doctype html><style>button {font:inherit;border:0;padding:0}button::before {content:"";position:absolute} [data-icon-button]{position:relative;display:block}</style>
 <div data-transcript-answer><p>Agent B cũng đang sửa <button data-mention-open="pi.files.file">Sidebar.tsx</button>.</p></div>
 <div data-transcript-to-end><button data-icon-button aria-label="End"></button></div>`);
		await phone.addStyleTag({ path: "styles/phone.css" });
		const result = await phone.evaluate(() => {
			const p = document.querySelector("p");
			const file = p.querySelector("button");
			p.style.width = "max-content";
			p.style.width = `${file.getBoundingClientRect().right - p.getBoundingClientRect().left + 1}px`;
			const stop = document.createRange();
			stop.selectNodeContents(p.lastChild);
			const btn = document.querySelector("[data-icon-button]");
			return {
				wrapped: file.offsetTop > p.offsetTop,
				aligned: Math.abs(file.getBoundingClientRect().top - stop.getBoundingClientRect().top) < 2,
				overflow: p.scrollWidth - p.clientWidth,
				button: btn.offsetWidth,
				disk: parseFloat(getComputedStyle(btn, "::before").width),
			};
		});
		assert.deepEqual(
			result,
			{ wrapped: true, aligned: true, overflow: 0, button: 40, disk: 32 },
			`deviceScaleFactor ${deviceScaleFactor}`,
		);
		await phone.close();
	}
} finally {
	await browser.close();
}
