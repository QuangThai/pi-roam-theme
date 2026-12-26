// Different encodings of identical pixels should pass. Decode only mismatched PNGs.
export async function differentPixels(page, before, after) {
	return page.evaluate(
		async (images) => {
			const [a, b] = await Promise.all(
				images.map(async (image) => {
					const bytes = Uint8Array.from(atob(image), (char) => char.charCodeAt(0));
					const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
					const { width, height } = bitmap;
					const ctx = new OffscreenCanvas(width, height).getContext("2d");
					ctx.drawImage(bitmap, 0, 0);
					bitmap.close();
					return { width, height, pixels: new Uint32Array(ctx.getImageData(0, 0, width, height).data.buffer) };
				}),
			);
			if (a.width !== b.width || a.height !== b.height) throw Error("Image dimensions differ");
			let count = 0;
			for (let i = 0; i < a.pixels.length; i++) if (a.pixels[i] !== b.pixels[i]) count++;
			return count;
		},
		[before.toString("base64"), after.toString("base64")],
	);
}
