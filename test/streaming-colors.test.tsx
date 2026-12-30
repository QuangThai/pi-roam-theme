import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { RightColors } from "../conversation/code-colors.tsx";

it("keeps ranges on untouched lines during streaming and removes obsolete ranges on structural changes", async (t) => {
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
	const block = document.createElement("div");
	const code = document.createElement("code");
	block.append(code);
	const tokens = Array.from({ length: 80 }, (_, i) => {
		const line = document.createElement("span");
		const token = document.createElement("span");
		token.textContent = `// row ${i}`;
		line.append(token);
		code.append(line);
		return token;
	});
	const ranges = () => [...(highlights.get("quangthai-code-comment") ?? [])];
	try {
		// A final newline counts an empty line even though it has no tokens.
		const source = tokens.map((token) => token.textContent).join("\n");
		page.render(<RightColors block={block} code={`${source}\n`} language="javascript" />);
		await waitFor(() => assert.equal(ranges().length, tokens.length));
		const first = ranges().find((range) => range.toString() === "// row 0");
		assert.ok(first);
		tokens[1]!.style.color = "var(--semantic-color-text-code-comment)";
		await waitFor(() => assert.equal(ranges().length, tokens.length - 1));
		assert.ok(ranges().includes(first));
		tokens[2]!.textContent = "incomplete";
		await waitFor(() => assert.equal(ranges().length, tokens.length - 2));
		assert.ok(ranges().includes(first));
		tokens[2]!.textContent = "// row 2";
		await waitFor(() => assert.equal(ranges().length, tokens.length - 1));
		assert.ok(ranges().includes(first));
		// One late block should leave the earlier ranges intact.
		for (const token of tokens.slice(-64)) token.style.color = "var(--semantic-color-text-code-comment)";
		await waitFor(() => assert.equal(ranges().length, tokens.length - 65));
		assert.ok(ranges().includes(first));
		// Two adjacent streaming chunks can land in one observer batch. Mutate in
		// reverse order to check that repairs still use the original line numbers.
		for (const token of tokens.slice(-65).reverse()) token.style.color = "red";
		await waitFor(() => assert.equal(ranges().length, tokens.length - 1));
		assert.ok(ranges().includes(first));
		assert.deepEqual(
			new Set(ranges().map((range) => range.toString())),
			new Set(tokens.filter((_, i) => i !== 1).map((token) => token.textContent)),
		);
		code.firstElementChild?.remove();
		await waitFor(() => assert.equal(highlights.size, 0));
		page.render(<p>Done</p>);
		await page.screen.findByText("Done");
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
