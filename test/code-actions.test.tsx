import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { CodeBlocks } from "../conversation/code-blocks.tsx";
import { TableTools } from "../conversation/table-tools.tsx";

it("attaches Wrap when Copy arrives late and keeps unkeyed snippets independent", async () => {
	const page = await pageStandIns({}, context);
	try {
		function Snippet({ header }: { header: number }) {
			return (
				<div data-code-snippet="">
					<code>unchanged</code>
					{header > 0 && (
						<span key={header}>
							<button type="button" data-copy-state="">
								Copy
							</button>
						</span>
					)}
				</div>
			);
		}
		const render = (header: number, second = false) =>
			page.render(
				<div data-transcript-markdown="">
					<CodeBlocks />
					<Snippet header={header} />
					{second && <Snippet header={1} />}
				</div>,
			);
		render(0);
		await page.screen.findByText("unchanged");
		render(1);
		const wrap = await page.screen.findByRole("button", { name: "Wrap lines" });
		await page.user.click(wrap);
		render(2, true);
		await waitFor(() =>
			assert.deepEqual(
				page.screen.getAllByRole("button", { name: "Wrap lines" }).map((b) => b.getAttribute("aria-pressed")),
				["true", "false"],
			),
		);
		const retained = page.screen.getAllByRole("button", { name: "Wrap lines" })[0]!;
		retained.focus();
		render(2);
		await waitFor(() => assert.equal(page.screen.getByRole("button", { name: "Wrap lines" }), retained));
		assert.equal(document.activeElement, retained);
		assert.equal(retained.getAttribute("aria-pressed"), "true");
		await page.user.keyboard("{Enter}");
		assert.equal(retained.getAttribute("aria-pressed"), "false");
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});

it("can reverse a table scroll from a disabled edge and keeps focus when the arrows leave", async () => {
	const page = await pageStandIns({}, context);
	try {
		page.render(
			<>
				<TableTools />
				<div data-transcript-markdown="">
					<div data-fade="">
						<table data-reveal="">
							<tbody>
								<tr>
									<td>text</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</>,
		);
		const copy = await page.screen.findByRole("button", { name: "Copy table" });
		const box = document.querySelector<HTMLElement>("[data-fade]");
		assert.ok(box);
		Object.defineProperties(box, {
			scrollWidth: { value: 180 },
			clientWidth: { value: 100, configurable: true },
			scrollBy: {
				value: ({ left }: { left: number }) => {
					box.scrollLeft += left;
					box.dispatchEvent(new window.Event("scroll"));
				},
			},
		});
		box.dispatchEvent(new window.Event("scroll"));
		const right = await page.screen.findByRole("button", { name: "Scroll table right" });
		right.focus();
		await page.user.keyboard("{ArrowRight}");
		assert.equal(box.scrollLeft, 80);
		await page.user.keyboard("{ArrowLeft}");
		assert.equal(box.scrollLeft, 0);
		Object.defineProperty(box, "clientWidth", { value: 180 });
		box.dispatchEvent(new window.Event("scroll"));
		await waitFor(() => assert.ok(document.activeElement === copy));
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});

it("puts Wrap and Copy table in before the new rows are first styled", async () => {
	const page = await pageStandIns({}, context);
	try {
		page.render(
			<>
				<CodeBlocks />
				<TableTools />
				<div data-transcript-markdown="" data-testid="answer" />
			</>,
		);
		const answer = await page.screen.findByTestId("answer");
		answer.innerHTML = `
			<div data-code-snippet=""><code>x</code><span><button data-copy-state="">Copy</button></span></div>
			<div data-fade=""><table data-reveal=""><tbody><tr><td>x</td></tr></tbody></table></div>`;
		// Mutation observers run in this turn, before any task or frame could style the page.
		await Promise.resolve();
		assert.equal(answer.querySelectorAll("[data-code-snippet] [aria-pressed]").length, 1);
		assert.equal(answer.querySelectorAll("[data-ink-copy-table]").length, 1);
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
