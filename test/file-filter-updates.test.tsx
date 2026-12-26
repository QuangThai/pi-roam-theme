import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { FileFilter } from "../panes/file-filter.tsx";

it("ignores text-only progress updates while filtering Files but tracks changed and replaced entries", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	page.render(
		<>
			<FileFilter />
			<section data-files-path="/root">
				<section data-files-rows="" data-files-drop="">
					<div role="tree" aria-label="Files">
						<div role="treeitem" tabIndex={0} aria-level={1} data-files-entry="a.js">
							a.js
						</div>
						<div role="treeitem" tabIndex={-1} aria-level={1}>
							<span>Uploading</span>
						</div>
					</div>
				</section>
			</section>
		</>,
	);
	const filter = await page.screen.findByPlaceholderText("Filter files");
	await page.user.type(filter, "b.js");
	const row = page.screen.getByText("a.js");
	const progress = page.screen.getByText("Uploading");
	const hidden = "data-quangthai-filtered";
	assert.ok(row.hasAttribute(hidden));
	const changes = t.mock.method(row, "toggleAttribute");
	progress.textContent = "50%";
	await Promise.resolve();
	assert.equal(changes.mock.callCount(), 0);
	row.dataset.filesEntry = "b.js";
	await waitFor(() => assert.ok(!row.hasAttribute(hidden)));
	const replacement = row.cloneNode(true) as HTMLElement;
	replacement.dataset.filesEntry = "a.js";
	row.replaceWith(replacement);
	await waitFor(() => assert.ok(replacement.hasAttribute(hidden)));
	assert.deepEqual(page.errors, []);
});

it("reuses an unchanged Files tree and refreshes parent paths, expansion and keyboard targets", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	page.render(
		<>
			<FileFilter />
			<section data-files-path="/root">
				<section data-files-rows="" data-files-drop="">
					<div role="tree" aria-label="Files">
						<div role="treeitem" tabIndex={-1} aria-level={1} aria-expanded="true" data-files-entry="src">
							src
						</div>
						<div role="treeitem" tabIndex={-1} aria-level={2} data-files-entry="app.ts">
							app.ts
						</div>
						<div role="treeitem" tabIndex={-1} aria-level={1} aria-expanded="false" data-files-entry="lib">
							lib
						</div>
					</div>
				</section>
			</section>
		</>,
	);
	const input = await page.screen.findByPlaceholderText("Filter files");
	const src = page.screen.getByText("src");
	const file = page.screen.getByText("app.ts");
	const lib = page.screen.getByText("lib");
	const hidden = "data-quangthai-filtered";
	const reads = t.mock.method(file, "getAttribute");
	await page.user.type(input, "./src/app");
	assert.equal(reads.mock.calls.filter((call) => call.arguments[0] === "aria-level").length, 1);
	assert.ok(!src.hasAttribute(hidden) && !file.hasAttribute(hidden));
	src.dataset.filesEntry = "old";
	await waitFor(() => assert.ok(file.hasAttribute(hidden)));
	src.dataset.filesEntry = "src";
	await waitFor(() => assert.ok(!file.hasAttribute(hidden)));
	file.setAttribute("aria-level", "1");
	await waitFor(() => assert.ok(file.hasAttribute(hidden)));
	file.setAttribute("aria-level", "2");
	await waitFor(() => assert.ok(!file.hasAttribute(hidden)));
	src.focus();
	await page.user.keyboard("{ArrowRight}");
	assert.equal(document.activeElement, file);
	await page.user.keyboard("{Escape}");
	await page.user.type(input, "./lib/app.ts");
	assert.ok(!lib.hasAttribute(hidden));
	lib.setAttribute("aria-expanded", "true");
	lib.after(file);
	await waitFor(() => assert.ok(!file.hasAttribute(hidden)));
	await page.user.keyboard("{ArrowDown}");
	assert.equal(document.activeElement, file);
	await page.user.keyboard("{Escape}");
	assert.equal(document.querySelectorAll("[data-quangthai-filtered]").length, 0);
	assert.deepEqual(page.errors, []);
});
