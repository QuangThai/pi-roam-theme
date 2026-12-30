import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { AnswerFootNamingCode, CodeBlocks } from "../conversation/code-blocks.tsx";
import { TableTools } from "../conversation/table-tools.tsx";

it("releases code highlights when the same answer changes to plain text", async (t) => {
	const page = await pageStandIns({}, context);
	const highlights = new Map<string, Set<Range>>();
	for (const [name, value] of Object.entries({
		CSS: { escape: String, supports: () => true, highlights },
		Highlight: Set,
	})) {
		const previous = Object.getOwnPropertyDescriptor(globalThis, name);
		Object.defineProperty(globalThis, name, { configurable: true, value, writable: true });
		t.after(() => {
			if (previous) Object.defineProperty(globalThis, name, previous);
			else Reflect.deleteProperty(globalThis, name);
		});
	}
	try {
		const code = "// example";
		const BuiltIn = () => <span>Foot</span>;
		const render = (withCode: boolean) =>
			page.render(
				<div data-transcript-answer="">
					<div data-transcript-markdown="">
						{withCode ? (
							<div data-code-snippet="">
								<code>
									<span>
										<span>{code}</span>
									</span>
								</code>
							</div>
						) : (
							"Plain text"
						)}
					</div>
					<AnswerFootNamingCode
						answer={{ key: "answer", markdown: withCode ? `~~~javascript\n${code}\n~~~` : "Plain text" }}
						arrived={false}
						BuiltIn={BuiltIn}
						copy={null}
						quote={null}
						quoteButton={null}
						time={null}
						timeNode={null}
					/>
				</div>,
			);
		render(true);
		await waitFor(() => assert.equal(highlights.get("quangthai-code-comment")?.size, 1));
		const foot = page.screen.getByText("Foot");
		render(false);
		await page.screen.findByText("Plain text");
		assert.equal(page.screen.getByText("Foot"), foot);
		assert.equal(highlights.size, 0);
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});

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
