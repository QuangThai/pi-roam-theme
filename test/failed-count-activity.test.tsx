import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { useFailed } from "../sidebar/failed-sessions.ts";

function Counts() {
	const { sessions, projects } = useFailed();
	return <output>{`${sessions} ${projects}`}</output>;
}

it("only recounts affected failures when switching sessions, including copies and folded projects", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	page.render(
		<>
			<Counts />
			<div data-coding-places="">
				<div data-coding-level="">
					<ul>
						<li data-coding-item-of="session">
							<span data-coding-row="broken" />
							<span data-coding-status="">
								<span data-session-mark="failed" />
							</span>
						</li>
						<li data-coding-item-of="place">
							<span data-coding-row="project">Project</span>
							<button data-coding-fold="" aria-expanded="false" type="button" />
							<span data-quangthai-failed-sessions="nested" />
						</li>
					</ul>
				</div>
			</div>
			<span data-coding-row="healthy">Other</span>
			<span data-coding-row="broken">Copy</span>
		</>,
	);
	await page.screen.findByText("1 1");
	const other = page.screen.getByText("Other");
	const copy = page.screen.getByText("Copy");
	const project = page.screen.getByText("Project");
	const queries = t.mock.method(document, "querySelectorAll");
	other.setAttribute("data-active", "");
	await Promise.resolve();
	assert.ok(!queries.mock.calls.some(({ arguments: [selector] }) => selector.includes("data-session-mark")));
	other.removeAttribute("data-active");
	copy.setAttribute("data-active", "");
	await page.screen.findByText("0 1");
	copy.dataset.codingRow = "nested";
	await page.screen.findByText("1 0");
	copy.removeAttribute("data-active");
	await page.screen.findByText("1 1");
	project.setAttribute("data-active", "");
	await page.screen.findByText("1 0");
	project.removeAttribute("data-active");
	await page.screen.findByText("1 1");
	assert.deepEqual(page.errors, []);
});
