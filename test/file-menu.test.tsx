import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { listedOf } from "../panes/file-menu.tsx";

it("keeps a weak target for the Files menu and a stable path for its actions", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	const data = {
		origin: location.origin,
		from: "pi",
		mentions: [
			{ kind: "mention", type: "pi.files.file", label: "test.ts", subject: { machine: "dev", path: "/test.ts" } },
		],
	};
	class Transfer {
		getData() {
			return JSON.stringify(data);
		}
	}
	for (const [key, value] of Object.entries({ DataTransfer: Transfer, DragEvent: window.Event })) {
		const original = Object.getOwnPropertyDescriptor(globalThis, key);
		Object.defineProperty(globalThis, key, { configurable: true, value });
		t.after(() => {
			if (original) Object.defineProperty(globalThis, key, original);
			else Reflect.deleteProperty(globalThis, key);
		});
	}
	page.render(
		<button data-files-entry="test.ts" type="button">
			test.ts
		</button>,
	);
	const row = await page.screen.findByText("test.ts");
	const file = listedOf(row);
	assert.ok(file?.row instanceof WeakRef);
	assert.ok(file.row.deref() === row);
	assert.equal(file.name, "test.ts");
	assert.equal(file.folder, false);
	row.remove();
	assert.equal(file.path, "/test.ts");
	assert.deepEqual(page.errors, []);
});
