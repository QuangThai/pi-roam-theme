import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { PaletteSection } from "../palettes/palette-section.tsx";
import { PALETTE_IDS, PALETTES } from "../palettes/seeds.ts";
import theme from "../web.tsx";

it("keeps both sets of palette samples intact when the selection and active mode change", async (t) => {
	const page = await pageStandIns(
		{
			builtIns: ["things", "chrome", "coding", "transcript", "mentions", "preferences", "sessions", "files"],
			facets: [{ name: "quangthai.theme", facet: theme }],
		},
		context,
	);
	t.after(() => page.close(context));
	page.render(<PaletteSection />);
	await page.screen.findByText("Light mode");
	const root = document.documentElement;
	const samples = () => [...document.querySelectorAll<HTMLElement>("[data-quangthai-scheme] input + span")];
	const original = samples();
	assert.equal(original.length, PALETTE_IDS.length * 2);
	const markup = original.map((sample) => sample.outerHTML);
	for (const scheme of ["dark", "light"] as const) {
		root.dataset.colorScheme = scheme;
		const row = document.querySelector(`[data-quangthai-scheme="${scheme}"]`);
		assert.ok(row);
		await waitFor(() => assert.match(row.querySelector("legend")?.textContent ?? "", /Active/));
		const card = row.querySelector<HTMLInputElement>('input[value="ember"]');
		assert.ok(card);
		await page.user.click(card);
		await waitFor(() => assert.equal(root.getAttribute(`data-quangthai-${scheme}`), "ember"));
		assert.ok(card.checked);
		const sample = card.nextElementSibling as HTMLElement;
		assert.equal(sample.style.getPropertyValue("--canvas"), PALETTES.ember[scheme].canvas);
		const current = samples();
		assert.ok(current.every((node, index) => node === original[index]));
		assert.deepEqual(
			current.map((node) => node.outerHTML),
			markup,
		);
	}
	assert.deepEqual(page.errors, []);
});
