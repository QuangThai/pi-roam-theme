import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { AppearanceHold, ContrastPicker, GlassPicker } from "../settings/appearance-settings.tsx";

it("updates only changed appearance values and releases the root on unmount", async (t) => {
	const page = await pageStandIns({ builtIns: ["preferences"] }, context);
	t.after(() => page.close(context));
	page.render(
		<ul>
			<AppearanceHold />
			<ContrastPicker label="Contrast" description="Contrast" />
			<GlassPicker label="Glass" description="Surface" />
		</ul>,
	);
	const root = document.documentElement;
	await page.screen.findByRole("textbox", { name: "Glass (%)" });
	assert.equal(root.style.getPropertyValue("--ink-fade"), "");
	assert.equal(root.style.getPropertyValue("--ink-emphasis"), "");
	assert.equal(root.dataset.inkWidth, "comfortable");
	const changes: string[] = [];
	const observer = new MutationObserver((records) => {
		for (const change of records) changes.push(change.attributeName!);
	});
	t.after(() => observer.disconnect());
	observer.observe(root, { attributeFilter: ["style", "data-ink-width", "data-ink-preview"] });
	for (const [name, value, fade, emphasis, count] of [
		["Glass", "74", "", "", 1],
		["Contrast", "90", "10%", "", 1],
		["Contrast", "115", "", "15%", 2],
		["Contrast", "100", "", "", 1],
	] as const) {
		await page.user.clear(page.screen.getByRole("textbox", { name: `${name} (%)` }));
		await page.user.keyboard(value);
		changes.length = 0;
		await page.user.keyboard("{Enter}");
		await waitFor(() => assert.equal((page.screen.getByRole("slider", { name }) as HTMLInputElement).value, value));
		assert.equal(root.style.getPropertyValue("--ink-glass"), "74%");
		assert.equal(root.style.getPropertyValue("--ink-fade"), fade);
		assert.equal(root.style.getPropertyValue("--ink-emphasis"), emphasis);
		assert.equal(changes.splice(0).length, count);
	}
	page.render(<p>Gone</p>);
	await page.screen.findByText("Gone");
	assert.equal(root.dataset.inkWidth, undefined);
	assert.equal(root.dataset.inkPreview, undefined);
	for (const name of ["chat", "preview", "fade", "emphasis", "glass"])
		assert.equal(root.style.getPropertyValue(`--ink-${name}`), "");
	assert.deepEqual(page.errors, []);
});
