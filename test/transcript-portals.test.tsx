import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { CodeBlocks } from "../conversation/code-blocks.tsx";
import { MessageCopy } from "../conversation/message-copy.tsx";
import { TableTools } from "../conversation/table-tools.tsx";

it("reuses detached portal hosts without carrying wrap, copy or draft actions into a replacement row", async () => {
	const page = await pageStandIns({}, context);
	const clipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
	const command = Object.getOwnPropertyDescriptor(document, "execCommand");
	const copies: string[] = [];
	try {
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: { writeText: async (value: string) => copies.push(value) },
		});
		Object.defineProperty(document, "execCommand", {
			configurable: true,
			value: () => {
				copies.push(document.getSelection()?.toString() ?? "");
				return true;
			},
		});
		page.render(
			<>
				<MessageCopy />
				<CodeBlocks />
				<TableTools />
				<section data-attach-drop="" data-testid="chat" />
			</>,
		);
		const chat = await page.screen.findByTestId("chat");
		const replace = async (id: number, author: string) => {
			chat.innerHTML = `<div data-row-key="e:${id}">
				<article data-time data-transcript-user="${author}">
					<div><div id="m${id}">message ${id}</div><div><time>11:00</time></div></div>
				</article>
				<div data-transcript-markdown>
					<div data-code-snippet><code>x</code><span><button data-copy-state>Copy</button></span></div>
					<div data-fade><table data-reveal><tbody><tr><td>table ${id}</td></tr></tbody></table></div>
				</div>
			</div>`;
			const copy = await page.screen.findByRole("button", { name: "Copy message" });
			const table = page.screen.getByRole("button", { name: "Copy table" });
			const wrap = page.screen.getByRole("button", { name: "Wrap lines" });
			return { copy, table, wrap };
		};
		const before = await replace(1, "own");
		const hosts = [before.copy.parentElement, before.table.parentElement, before.wrap.parentElement];
		assert.ok(page.screen.getByRole("button", { name: "Use as draft" }));
		await page.user.click(before.copy);
		await page.user.click(before.table);
		await page.user.click(before.wrap);
		assert.equal(before.wrap.getAttribute("aria-pressed"), "true");
		assert.deepEqual(copies, ["message 1", "table 1"]);

		const after = await replace(2, "person");
		for (const [index, button] of [after.copy, after.table, after.wrap].entries()) {
			assert.equal(button.parentElement, hosts[index]);
		}
		assert.equal(page.screen.queryByRole("button", { name: "Use as draft" }), null);
		assert.equal(after.wrap.getAttribute("aria-pressed"), "false");
		assert.equal(chat.querySelector("[data-quangthai-copied]")?.textContent, "");
		after.copy.focus();
		await page.user.keyboard("{Enter}");
		await page.user.click(after.table);
		await waitFor(() => assert.deepEqual(copies, ["message 1", "table 1", "message 2", "table 2"]));
		await page.user.click(after.wrap);
		assert.ok(chat.querySelector("[data-quangthai-wrapped]"));
		page.render(<p>Closed</p>);
		await page.screen.findByText("Closed");
		assert.ok(hosts.every((host) => host && !host.isConnected && !host.childElementCount));
		assert.deepEqual(page.errors, []);
	} finally {
		if (clipboard) Object.defineProperty(navigator, "clipboard", clipboard);
		else Reflect.deleteProperty(navigator, "clipboard");
		if (command) Object.defineProperty(document, "execCommand", command);
		else Reflect.deleteProperty(document, "execCommand");
		await page.close(context);
	}
});
