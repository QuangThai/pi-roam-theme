// Run with node scripts/check-rail-spacing.mjs. Exercise actual CSS without changing saved folds.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const browser = await chromium.launch({ channel: "msedge" });
try {
	const page = await browser.newPage();
	await page.setContent(`<!doctype html><style>
		[data-coding-browse], [role=group], ul { display:flex; flex-direction:column; margin:0; padding:0 }
		li { list-style:none }
		li > div { height:32px }
	</style>
	<nav data-coding-rail><div data-coding-browse>
		<section data-coding-section><nav data-coding-pinned><div role="group">
			<span data-quangthai-group="pinned"><button>Pinned</button></span>
			<ul><li data-coding-pinned-item><div><a data-coding-row></a></div></li></ul>
		</div></nav></section>
		<section data-coding-section><nav data-coding-places><nav data-coding-level><ul>
			<li data-coding-item-of="session">
				<span data-quangthai-group="sessions"><button>Sessions</button></span>
				<div><a data-coding-row></a></div>
			</li>
			<li data-coding-item-of="session"><div><a data-coding-row></a><span><span id="status"></span></span></div></li>
			<li data-coding-item-of="place"><span data-quangthai-group="projects"><button>Projects</button></span>
				<div><a data-coding-row></a></div>
			</li>
		</ul></nav></nav></section>
	</div></nav>`);
	for (const path of ["styles/touches.css", "styles/rail-groups.css"]) await page.addStyleTag({ path });
	for (const width of [320, 390, 1024]) {
		await page.setViewportSize({ width, height: 740 });
		for (const state of ["open", "folded", "active", "listed"]) {
			const gaps = await page.evaluate((mode) => {
				const buttons = [...document.querySelectorAll("[data-quangthai-group] > button")];
				for (const button of buttons) {
					const group = button.parentElement.dataset.quangthaiGroup;
					const folded = group !== "projects" && mode !== "open";
					document.documentElement.toggleAttribute(`data-quangthai-folded-${group}`, folded);
					button.setAttribute("aria-expanded", String(!folded));
				}
				const rows = document.querySelectorAll("[data-coding-row]");
				rows[0].toggleAttribute("data-active", mode === "active");
				rows[2].toggleAttribute("data-active", mode === "active" || mode === "listed");
				document.querySelector("#status").toggleAttribute("data-quangthai-listed", mode === "listed");
				const [p, s, projects] = buttons.map((button) => button.getBoundingClientRect());
				return [
					s.top - p.bottom,
					projects.top - s.bottom,
					rows[3].parentElement.getBoundingClientRect().top - projects.bottom,
				];
			}, state);
			const expected = state === "open" ? [48, 84, 4] : state === "active" ? [48, 52, 4] : [8, 8, 4];
			assert.deepEqual(gaps, expected, `${width}px ${state}`);
		}
	}
	// Exercise the CSS side of ArchiveFoot's contract with real scroll boxes. On a phone,
	// the list and expanded archive scroll independently above a possibly wrapped footer.
	await page.evaluate(() => {
		document.body.innerHTML = `<aside data-coding-drawer data-coding-rail data-quangthai-archive
			style="position:fixed;inset:0;display:flex;flex-direction:column">
			<nav data-coding-rail-scroll style="overflow:auto;flex:auto"><div data-coding-level>
				<div style="height:2000px"></div>
				<section data-coding-archive><button data-coding-archive-fold>Archive</button>
					<div data-coding-archived><div style="height:1000px"></div></div>
				</section>
			</div></nav>
			<footer data-coding-rail-foot style="flex:none"></footer>
		</aside>`;
	});
	for (const layout of ["level", "section"]) {
		if (layout === "section")
			await page.evaluate(() => {
				const section = document.createElement("section");
				section.dataset.codingSection = "pi.coding.archive-section";
				const archive = document.querySelector("[data-coding-archive]");
				archive.parentElement.after(section);
				section.append(archive);
			});
		for (const width of [320, 390, 430]) {
			await page.setViewportSize({ width, height: 740 });
			for (const height of [48, 96]) {
				const result = await page.evaluate((footHeight) => {
					const drawer = document.querySelector("[data-coding-drawer]");
					const list = drawer.querySelector("[data-coding-rail-scroll]");
					const archive = drawer.querySelector("[data-coding-archive]");
					const items = archive.querySelector("[data-coding-archived]");
					const foot = drawer.querySelector("[data-coding-rail-foot]");
					foot.style.height = `${footHeight}px`;
					drawer.style.setProperty("--quangthai-archive-end", `${foot.offsetHeight}px`);
					drawer.style.setProperty("--quangthai-archive", `${archive.offsetHeight}px`);
					list.scrollTop = list.scrollHeight;
					items.scrollTop = items.scrollHeight;
					const box = archive.getBoundingClientRect();
					return {
						scrolled: list.scrollTop > 0 && items.scrollTop > 0,
						above: box.top - list.getBoundingClientRect().bottom,
						below: foot.getBoundingClientRect().top - box.bottom,
						overflow: drawer.scrollWidth - drawer.clientWidth,
					};
				}, height);
				assert.deepEqual(
					result,
					{ scrolled: true, above: 0, below: 0, overflow: 0 },
					`${layout}, ${width}px, footer ${height}px`,
				);
			}
		}
	}
	console.log("Passed sidebar spacing and mobile drawer checks");
} finally {
	await browser.close();
}
