import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { MessageCopy } from "../conversation/message-copy.tsx";
import { TableTools } from "../conversation/table-tools.tsx";

function rows(start: number, count: number) {
	return Array.from({ length: count }, (_, i) => {
		const id = start + i;
		return `<div data-row-key="e:${id}">
			<article data-time data-transcript-user="own">
				<div><div id="m${id}">message ${id}</div><div><time>11:00</time></div></div>
			</article>
			<div data-transcript-markdown>
				<div data-fade><table data-reveal><tbody><tr><td>table ${id}</td></tr></tbody></table></div>
			</div>
		</div>`;
	}).join("");
}

it("keeps controls on surviving history rows and stops measuring evicted tables", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	const measured = new Map<Element, ResizeObserver>();
	const original = window.ResizeObserver;
	window.ResizeObserver = class extends original {
		override observe(element: Element, options?: ResizeObserverOptions) {
			if (element.matches("[data-fade], table[data-reveal]")) measured.set(element, this);
			super.observe(element, options);
		}
		override unobserve(element: Element) {
			if (measured.get(element) === this) measured.delete(element);
			super.unobserve(element);
		}
		override disconnect() {
			for (const [element, owner] of measured) if (owner === this) measured.delete(element);
			super.disconnect();
		}
	};
	t.after(() => {
		window.ResizeObserver = original;
	});
	page.render(
		<>
			<MessageCopy />
			<TableTools />
			<section data-attach-drop="" data-testid="chat" />
		</>,
	);
	const chat = await page.screen.findByTestId("chat");
	const count = 48;
	const step = 12;
	const ready = async () => {
		await waitFor(
			() => {
				assert.equal(chat.querySelectorAll("[data-quangthai-copy]").length, count);
				assert.equal(chat.querySelectorAll("[data-ink-copy-table]").length, count);
			},
			{ timeout: 5000 },
		);
		assert.equal(measured.size, count * 2);
		assert.ok([...measured.keys()].every((element) => element.isConnected));
	};
	chat.innerHTML = rows(1, count);
	await ready();
	for (let offset = 0; offset < count; offset += step) {
		const retained = chat.children[step]!;
		const buttons = [...retained.querySelectorAll("button")];
		for (let i = 0; i < step; i++) chat.firstElementChild!.remove();
		chat.insertAdjacentHTML("beforeend", rows(count + offset + 1, step));
		await ready();
		assert.ok(buttons.length > 0 && buttons.every((button) => retained.contains(button)));
	}
	const hosts = [...chat.querySelectorAll("[data-quangthai-copy], [data-ink-table-tools]")];
	page.render(<p>Closed</p>);
	await waitFor(() => assert.equal(measured.size, 0));
	assert.ok(hosts.every((host) => !host.isConnected && !host.childElementCount));
	assert.deepEqual(page.errors, []);
});
