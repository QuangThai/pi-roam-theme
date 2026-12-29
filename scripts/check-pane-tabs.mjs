// Run with node scripts/check-pane-tabs.mjs. No Pi server or signed-in state needed.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "msedge" });
try {
	const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
	const names = ["Chat", "Changes", "Files", "Browser", "Document", "Terminals", "very-long-name-".repeat(6)];
	const tabs = names.map(
		(name, i) => `
		<span class="tab" data-pane-tab="${i ? i : "transcript"}" ${i === 1 ? "data-active" : ""}>
			<button class="button" role="tab">
				<span class="icon"><svg></svg></span><span class="title" data-pane-title>${name}</span>
			</button>
			${
				i
					? `<span class="trail">
				${i === 4 ? '<span class="unseen"></span>' : ""}
				<button class="close" data-icon-button data-pane-close>×</button>
			</span>`
					: ""
			}
		</span>`,
	);
	await page.setContent(`<!doctype html><style>
		* { box-sizing: border-box }
		button { border: 0; font: 14px Arial }
		.close { width: 24px }
		[data-pane-tabs] { display: flex; overflow: auto }
	</style><div data-pane-tabs><div role="tablist">${tabs.join("")}</div></div>`);
	for (const path of ["styles/touches.css", "panes/pane-tab.module.css"]) await page.addStyleTag({ path });

	for (const width of [1200, 320]) {
		await page.locator("[data-pane-tabs]").evaluate((el, w) => {
			el.style.width = `${w}px`;
		}, width);
		for (const [i, name] of names.entries()) {
			const tab = page.locator(".tab").nth(i);
			const button = tab.locator(".button");
			await page.mouse.move(0, 300);
			const initial = await tab.evaluate((el) => el.offsetWidth);
			for (const state of ["hover", "focus"]) {
				if (state === "hover") await button.hover();
				else {
					await page.mouse.move(0, 300);
					await button.focus();
				}
				const label = `${width}px ${name} ${state}`;
				const result = await tab.evaluate((el) => {
					const title = el.querySelector(".title");
					const close = el.querySelector(".close");
					const a = title.getBoundingClientRect();
					const b = close?.getBoundingClientRect();
					return {
						width: el.offsetWidth,
						mask: getComputedStyle(title).maskImage,
						clipped: title.scrollWidth > title.clientWidth,
						visible: a.width > 0 && (!b || (a.right <= b.left && getComputedStyle(close).opacity === "1")),
					};
				});
				assert.equal(result.width, initial, label);
				assert.equal(result.mask, "none", label);
				assert.ok(result.visible, label);
				if (name.length < 10 && (width === 1200 || name === "Files" || name === "Chat"))
					assert.ok(!result.clipped, label);
			}
		}
	}
	console.log("Passed 28 desktop tab checks");
} finally {
	await browser.close();
}
