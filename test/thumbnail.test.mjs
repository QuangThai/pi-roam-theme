import assert from "node:assert/strict";
import { test } from "node:test";
import { draftThumbnail, sentThumbnail, thumbnail } from "../conversation/thumbnail.ts";

test("large pasted images decode one at a time, skipping removed files and keeping the original on failure", async (t) => {
	const original = globalThis.createImageBitmap;
	const canvas = globalThis.OffscreenCanvas;
	t.after(() => {
		if (original) globalThis.createImageBitmap = original;
		else Reflect.deleteProperty(globalThis, "createImageBitmap");
		if (canvas) globalThis.OffscreenCanvas = canvas;
		else Reflect.deleteProperty(globalThis, "OffscreenCanvas");
	});
	const decoded = [];
	globalThis.OffscreenCanvas = class {};
	globalThis.createImageBitmap = async (_file, options) => {
		decoded.push(options);
		throw new Error("decoder unavailable");
	};
	const png = (width, height) => {
		const data = new DataView(new ArrayBuffer(24));
		data.setUint32(0, 0x89504e47);
		data.setUint32(12, 0x49484452);
		data.setUint32(16, width);
		data.setUint32(20, height);
		return new Blob([data], { type: "image/png" });
	};
	const files = [png(3840, 2160), png(4096, 4096), png(2160, 3840), png(80, 80)];
	const results = await Promise.all(files.map((file, at) => thumbnail(file, 256, () => at !== 1)));
	assert.deepEqual(decoded, [{ resizeWidth: 256 }, { resizeHeight: 256 }]);
	for (const [at, file] of files.entries()) assert.equal(results[at], file);
});

test("sent previews reuse identical bytes only, even for two same-size screenshots", async (t) => {
	const original = globalThis.createImageBitmap;
	const canvas = globalThis.OffscreenCanvas;
	t.after(() => {
		if (original) globalThis.createImageBitmap = original;
		else Reflect.deleteProperty(globalThis, "createImageBitmap");
		if (canvas) globalThis.OffscreenCanvas = canvas;
		else Reflect.deleteProperty(globalThis, "OffscreenCanvas");
	});
	let decoded = 0;
	globalThis.createImageBitmap = async () => {
		decoded++;
		return { width: 1920, height: 1080, close() {} };
	};
	globalThis.OffscreenCanvas = class {
		getContext() {
			return { drawImage() {} };
		}
		convertToBlob() {
			return new Blob(["preview"]);
		}
	};
	const active = () => true;
	const bytes = new Uint8Array(70000);
	const file = () => new Blob([bytes], { type: "image/png" });
	const preview = await draftThumbnail(file(), active);
	// Wait for the background digest to populate the cache.
	await t.waitFor(async () => assert.equal(await sentThumbnail(file(), active), preview));
	const before = decoded;
	assert.equal(await sentThumbnail(file(), active), preview);
	assert.equal(decoded, before);
	bytes[bytes.length - 1] = 1;
	assert.notEqual(await sentThumbnail(file(), active), preview);
	assert.equal(decoded, before + 1);
});
