import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { useState } from "react";
import { TableGrid } from "../panes/table-viewer.tsx";
import theme from "../web.tsx";

let page: PageStandIns;
beforeEach(async () => {
	page = await pageStandIns(
		{
			tree: { workspace: ids.workspace("pi"), kind: ids.kind("pi.things.pi"), name: "Root", children: [] },
			workspaceKinds: [Project],
			builtIns: ["things", "chrome", "coding", "transcript", "mentions", "preferences", "sessions", "files"],
			facets: [{ name: "quangthai.theme", facet: theme }],
		},
		context,
	);
});
afterEach(() => page.close(context));

it("cancels a page edit before clearing the table filter on a second Escape", async () => {
	page.render(<TableGrid name="items.csv" table={[["ID"], ...Array.from({ length: 120 }, (_, i) => [`row ${i}`])]} />);
	const filter = (await page.screen.findByPlaceholderText("Filter rows")) as HTMLInputElement;
	await page.user.type(filter, "row");
	const field = page.screen.getByRole("textbox", { name: "Page number" }) as HTMLInputElement;
	await page.user.clear(field);
	await page.user.keyboard("2{Escape}");
	assert.equal(field.value, "1");
	assert.equal(filter.value, "row");
	assert.ok(document.activeElement === field);
	await page.user.keyboard("{Escape}");
	assert.equal(filter.value, "");
	assert.ok(document.activeElement === filter);
	assert.deepEqual(page.errors, []);
});

it("keeps a Files filter when an earlier split closes", async () => {
	function Files({ path }: { path: string }) {
		return (
			<section data-files-path={path}>
				<section data-files-rows="" data-files-drop="" />
			</section>
		);
	}
	function Splits() {
		const [first, setFirst] = useState(true);
		return (
			<>
				<button type="button" onClick={() => setFirst(false)}>
					Close first
				</button>
				{first && <Files path="/one" />}
				<Files path="/two" />
			</>
		);
	}
	page.render(<Splits />);
	const [, second] = await page.screen.findAllByPlaceholderText("Filter files");
	assert.ok(second);
	await page.user.type(second, "main");
	await page.user.click(page.screen.getByText("Close first"));
	const remaining = page.screen.getByPlaceholderText("Filter files") as HTMLInputElement;
	assert.equal(remaining.value, "main");
	assert.deepEqual(page.errors, []);
});

it("keeps the table keyboard reachable at the last page and clears a filter from a sorted header", async () => {
	page.render(
		<TableGrid name="items.csv" table={[["ID"], ...Array.from({ length: 120 }, (_, i) => [String(i + 1)])]} />,
	);
	const next = await page.screen.findByRole("button", { name: "Next page" });
	next.focus();
	await page.user.keyboard("{Enter}");
	assert.ok(document.activeElement === document.querySelector("table")?.parentElement);
	const filter = page.screen.getByPlaceholderText("Filter rows") as HTMLInputElement;
	await page.user.type(filter, "1");
	const header = page.screen.getByRole("button", { name: "ID" });
	await page.user.click(header);
	await page.user.keyboard("{Escape}");
	assert.ok(document.activeElement === filter);
	assert.equal(filter.value, "");
	assert.equal(document.querySelector("td")?.textContent, "101");
	assert.equal(document.querySelector("th")?.getAttribute("aria-sort"), "ascending");
	assert.deepEqual(page.errors, []);
});

it("reaches a filtered file by Tab when the native tree tab stop is hidden", async () => {
	page.render(
		<section data-files-path="/root">
			<section data-files-rows="" data-files-drop="">
				<div role="tree" aria-label="Files">
					<div role="treeitem" tabIndex={0} aria-level={1} data-files-entry="a.js">
						a.js
					</div>
					<div role="treeitem" tabIndex={-1} aria-level={1} data-files-entry="b.js">
						b.js
					</div>
				</div>
			</section>
		</section>,
	);
	const field = await page.screen.findByPlaceholderText("Filter files");
	await page.user.type(field, "b.js");
	await page.user.tab();
	assert.ok(document.activeElement === page.screen.getByText("b.js"));
	await page.user.keyboard("{Escape}");
	assert.ok(document.activeElement === field);
	assert.deepEqual(page.errors, []);
});
