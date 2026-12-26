import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { CutNames, givenName } from "../session-bar/cut-names.ts";

it("tracks inserted, edited and archived session names without touching rows moved outside the sidebar", async () => {
	const page = await pageStandIns({}, context);
	try {
		page.render(
			<>
				<CutNames />
				<nav data-coding-sidebar="">
					<span data-coding-row-name="">@old.pngTitle</span>
				</nav>
			</>,
		);
		const name = await page.screen.findByText("@old.png Title");
		const sidebar = page.screen.getByRole("navigation");
		const group = document.createElement("div");
		const archived = document.createElement("span");
		archived.setAttribute("data-coding-archived-name", "");
		archived.textContent = "@archive.jpgSaved";
		group.append(archived);
		sidebar.append(group);
		await page.screen.findByText("@archive.jpg Saved");
		assert.equal(givenName(archived), "@archive.jpgSaved");
		const text = name.firstChild;
		assert.ok(text instanceof Text);
		text.data = "@new.pngTitle";
		await page.screen.findByText("@new.png Title");
		assert.equal(givenName(name), "@new.pngTitle");
		const mark = document.createElement("i");
		name.replaceChildren("@next.pngTitle", mark);
		await Promise.resolve();
		assert.equal(name.textContent, "@next.pngTitle");
		mark.remove();
		await page.screen.findByText("@next.png Title");
		archived.textContent = "@outside.jpgSaved";
		sidebar.after(group);
		await Promise.resolve();
		assert.equal(archived.textContent, "@outside.jpgSaved");
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
