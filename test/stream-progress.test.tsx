import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { CodeBlocks } from "../conversation/code-blocks.tsx";
import { RightColors } from "../conversation/code-colors.tsx";

it("waits for complete text across streamed tokens without replacing Wrap or earlier repairs", async (t) => {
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
		const block = document.createElement("div");
		block.dataset.codeSnippet = "";
		block.innerHTML = `<code><span></span><span></span></code><span><button data-copy-state="">Copy</button></span>`;
		const code = block.querySelector("code")!;
		const source = "// first\n// second";
		page.render(
			<>
				<CodeBlocks />
				<div data-transcript-markdown="" data-testid="answer" />
				<RightColors block={block} code={source} language="javascript" />
			</>,
		);
		(await page.screen.findByTestId("answer")).append(block);
		const wrap = await page.screen.findByRole("button", { name: "Wrap lines" });
		await page.user.click(wrap);
		wrap.focus();
		const ranges = () => [...(highlights.get("quangthai-code-comment") ?? [])];
		code.firstElementChild!.innerHTML = "<span>// first</span>";
		await waitFor(() => assert.equal(ranges().length, 1));
		const first = ranges()[0]!;
		const last = code.lastElementChild!;
		last.innerHTML = "<span>// </span><span>sec</span>";
		await Promise.resolve();
		assert.equal(ranges().length, 1);
		const tail = last.lastElementChild!.firstChild as Text;
		tail.appendData("ond");
		await Promise.resolve();
		assert.equal(ranges().length, 2);
		assert.ok(ranges().includes(first));
		assert.equal(
			ranges()
				.find((range) => range !== first)
				?.toString(),
			"// second",
		);
		assert.equal(document.activeElement, wrap);
		assert.equal(wrap.getAttribute("aria-pressed"), "true");
		assert.equal([...code.children].map((line) => line.textContent).join("\n"), source);
		page.render(<p>Done</p>);
		await waitFor(() => assert.equal(highlights.size, 0));
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
