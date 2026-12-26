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
