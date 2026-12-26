import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { waitFor } from "@testing-library/dom";
import { ThemeRow } from "../settings/theme-row.ts";

it("captures the preference only while its row exists and still opens Themes on a nested click", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	page.render(
		<>
			<ThemeRow />
			<button type="button">Chat</button>
		</>,
	);
	const chat = await page.screen.findByText("Chat");
	const closest = t.mock.method(chat, "closest");
	const press = (target: Element) => {
		for (const type of ["pointerdown", "mousedown", "click"])
			target.dispatchEvent(new window.Event(type, { bubbles: true }));
		target.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
	};
	const lookups = () => closest.mock.calls.filter(({ arguments: [s] }) => s.includes("data-preference-choice")).length;
	press(chat);
	assert.equal(lookups(), 0);
	const settings = document.createElement("section");
	settings.dataset.preferences = "";
	const row = document.createElement("button");
	row.dataset.preferenceChoice = Theme.name;
	const nested = document.createElement("span");
	row.append(nested);
	settings.append(row);
	const delivered: string[] = [];
	for (const type of ["pointerdown", "mousedown", "click", "keydown"])
		row.addEventListener(type, () => delivered.push(type));
	for (let i = 0; i < 2; i++) {
		row.setAttribute("aria-haspopup", "menu");
		row.setAttribute("aria-expanded", "false");
		chat.after(settings);
		await waitFor(() => assert.ok(!row.hasAttribute("aria-haspopup")));
		assert.ok(!row.hasAttribute("aria-expanded"));
		nested.dispatchEvent(new window.KeyboardEvent("keydown", { key: "ArrowUp", shiftKey: true, bubbles: true }));
		assert.deepEqual(delivered.splice(0), ["keydown"]);
		if (i === 1) {
			press(nested);
			assert.deepEqual(delivered, []);
			await waitFor(() =>
				assert.equal(new URL(window.location.href).searchParams.get("modal"), "pi.chrome.me/themes"),
			);
		}
		settings.remove();
		await Promise.resolve();
		press(chat);
		assert.equal(lookups(), 0);
	}
	assert.deepEqual(page.errors, []);
});
