import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { SentPictures } from "../conversation/sent-pictures.tsx";

it("leaves file-only bubbles free of portal listeners and sends each picture click to its own chip", async (t) => {
	const pi = ids.workspace("pi");
	const page = await pageStandIns(
		{ tree: { workspace: pi, kind: ids.kind("pi.things.pi"), name: "Root", children: [] } },
		context,
	);
	t.after(() => page.close(context));
	page.render(
		<>
			<SentPictures />
			<section data-coding-session={pi} data-testid="chat" />
		</>,
	);
	const chat = await page.screen.findByTestId("chat");
	function add(entry: number, name: string) {
		const row = document.createElement("div");
		row.dataset.rowKey = `e:${entry}`;
		row.innerHTML = `<article data-transcript-user="own"><div><p><button data-mention-look>
			<span data-file-chip="place">Upload</span><span data-file-chip="name"></span>
		</button></p></div></article>`;
		row.querySelector('[data-file-chip="name"]')!.textContent = name;
		chat.append(row);
		return row;
	}
	const file = add(1, "notes.txt");
	const bubble = file.querySelector("div")!;
	const listeners = t.mock.method(bubble, "addEventListener");
	const preview = '[data-quangthai-picture="coming"]';
	const first = add(2, "map.png");
	const second = add(3, "view.png");
	const open = t.mock.method(second.querySelector("button")!, "click");
	await waitFor(() => assert.equal(chat.querySelectorAll(preview).length, 2));
	assert.equal(bubble.querySelector("[data-quangthai-pictures]"), null);
	assert.equal(listeners.mock.callCount(), 0);
	const retained = second.querySelector<HTMLButtonElement>(preview)!;
	first.remove();
	await waitFor(() => assert.ok(!first.querySelector(preview)));
	assert.equal(second.querySelector(preview), retained);
	retained.click();
	assert.equal(open.mock.callCount(), 1);
	assert.deepEqual(page.errors, []);
});
