import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { SearchGroups } from "../page/search-groups.ts";

it("regroups moved, removed and inserted hits without rescanning excerpt edits", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	page.render(
		<>
			<SearchGroups />
			<div data-command-menu="">
				<a data-search-hit="" href="/a/~entry/1">
					First
				</a>
				<a data-search-hit="" href="/b/~entry/2">
					Other
				</a>
				<a data-search-hit="" href="/a/~entry/3">
					Last
				</a>
				<a data-search-hit="" href="/a/~entry/4">
					Again
				</a>
			</div>
		</>,
	);
	const again = "data-quangthai-again";
	const last = await page.screen.findByText("Last");
	const other = page.screen.getByText("Other");
	const menu = last.parentElement;
	assert.ok(menu);
	await waitFor(() => assert.ok(page.screen.getByText("Again").hasAttribute(again)));
	assert.ok(!last.hasAttribute(again));
	const queries = t.mock.method(menu, "querySelectorAll");
	last.replaceChildren(document.createElement("strong"));
	await Promise.resolve();
	assert.equal(queries.mock.calls.length, 0);
	other.remove();
	await waitFor(() => assert.ok(last.hasAttribute(again)));
	last.before(other);
	await waitFor(() => assert.ok(!last.hasAttribute(again)));
	menu.append(other);
	await waitFor(() => assert.ok(last.hasAttribute(again)));
	assert.deepEqual(page.errors, []);
});
