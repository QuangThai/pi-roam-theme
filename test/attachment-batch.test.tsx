import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import theme from "../web.tsx";

it("keeps 50 previews through IME typing and staggered uploads, releasing each URL on removal", async (t) => {
	const page = await pageStandIns(
		{
			builtIns: ["things", "chrome", "coding", "transcript", "mentions", "preferences", "sessions", "files"],
			facets: [{ name: "quangthai.theme", facet: theme }],
		},
		context,
	);
	t.after(() => page.close(context));
	const files = Array.from({ length: 50 }, () => ({ name: "image.png", type: "image/png" }));
	const released: string[] = [];
	const original = globalThis.URL;
	globalThis.URL = class extends original {
		static override createObjectURL(value: Blob | MediaSource) {
			const index = files.findIndex((file) => Object.is(file, value));
			return index < 0 ? original.createObjectURL(value) : `blob:test-${index}`;
		}
		static override revokeObjectURL(url: string) {
			if (url.startsWith("blob:test-")) released.push(url);
			else original.revokeObjectURL(url);
		}
	};
	t.after(() => {
		globalThis.URL = original;
	});
	page.render(
		<div data-attach-drop="">
			<div data-composer="">
				<div data-message="" />
			</div>
		</div>,
	);
	const field = await waitFor(() => {
		const node = document.querySelector("[data-message]");
		assert.ok(node);
		return node;
	});
	const paste = new Event("paste", { bubbles: true });
	Object.defineProperty(paste, "clipboardData", { value: { files } });
	field.dispatchEvent(paste);
	field.innerHTML = files
		.map(
			(_, i) =>
				`<span data-chip-id="pending-${i}"><span data-chip-kind="upload"><i></i><i></i><i></i><span>image.png</span></span></span>`,
		)
		.join("");
	const images = () => [...document.querySelectorAll<HTMLImageElement>("[data-preview-for] img[src]")];
	await waitFor(() => assert.equal(images().length, files.length));
	const initial = images();
	field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", isComposing: true, bubbles: true }));
	field.append("Hà Nội");
	assert.equal(field.closest("[data-composer]")?.hasAttribute("data-quangthai-sending-picture"), false);
	for (const i of [49, 0, 24]) {
		field.children[i]!.outerHTML =
			`<span data-chip-id="done-${i}"><span data-file-chip="place">Upload</span><span data-file-chip="name">image.png</span></span>`;
		await waitFor(() => assert.equal(initial[i]?.parentElement?.dataset.previewFor, `done-${i}`));
	}
	const landed = images();
	for (const [i, image] of initial.entries()) {
		assert.ok(image === landed[i]);
		assert.equal(image.src, `blob:test-${i}`);
	}
	assert.deepEqual(released, []);
	field.children[24]!.remove();
	await waitFor(() => assert.deepEqual(released, ["blob:test-24"]));
	field.replaceChildren();
	await waitFor(() => assert.equal(released.length, files.length));
	assert.equal(new Set(released).size, files.length);
	assert.equal(images().length, 0);
	assert.deepEqual(page.errors, []);
});
