// Keep large screenshots out of the page's paint pipeline. Pi still receives the original file.
let queue = Promise.resolve();

/** Concurrent views of the same upload can both finish decoding before React
 * commits either preview. Only one object URL should survive for that file. */
export function keepPreview(loaded: Map<string, string>, key: string, made: string): string {
	const existing = loaded.get(key);
	if (existing !== undefined) {
		URL.revokeObjectURL(made);
		return existing;
	}
	loaded.set(key, made);
	if (loaded.size > 60) {
		const oldest = loaded.entries().next().value;
		if (oldest) {
			loaded.delete(oldest[0]);
			URL.revokeObjectURL(oldest[1]);
		}
	}
	return made;
}

// Pi assigns the final path only after upload. Match the bytes, never the clipboard
// filename, and keep only a few reduced previews, not the full input buffers.
const recent = new Map<string, { readonly size: number; readonly preview: Blob }>();
const cacheable = (file: Blob) => file.size >= 65536 && file.size <= 16 * 1024 * 1024 && !!globalThis.crypto?.subtle;

async function fingerprint(file: Blob) {
	try {
		const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
		return new Uint8Array(hash).join(".");
	} catch {
		return undefined;
	}
}

export async function draftThumbnail(file: Blob, active: () => boolean) {
	const preview = await thumbnail(file, 512, active);
	if (active() && preview !== file && cacheable(file)) {
		void fingerprint(file).then((key) => {
			if (!key) return;
			recent.set(key, { size: file.size, preview });
			if (recent.size > 8) recent.delete(recent.keys().next().value ?? "");
		});
	}
	return preview;
}

export async function sentThumbnail(file: Blob, active: () => boolean) {
	if (cacheable(file) && [...recent.values()].some(({ size }) => size === file.size)) {
		const key = await fingerprint(file);
		const match = key && recent.get(key);
		if (match) return match.preview;
	}
	return thumbnail(file, 768, active);
}

export function thumbnail(file: Blob, edge: number, active: () => boolean): Promise<Blob> {
	// A burst of pastes should not allocate a full-size bitmap for every image at once.
	const result = queue.then(() => (active() ? resize(file, edge, active) : file));
	queue = result.then(
		() => undefined,
		() => undefined,
	);
	return result;
}

async function resize(file: Blob, edge: number, active: () => boolean): Promise<Blob> {
	if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas !== "function") return file;
	if (file.type && !/^(image\/(png|jpeg|bmp)|application\/octet-stream)$/.test(file.type)) return file;
	try {
		// Clipboard screenshots are normally PNG. Ask the decoder for the reduced size
		// and skip the canvas altogether when the original already fits.
		let options: ImageBitmapOptions = {};
		if (file.size >= 24) {
			const header = new DataView(await file.slice(0, 24).arrayBuffer());
			if (header.getUint32(0) === 0x89504e47 && header.getUint32(12) === 0x49484452) {
				const width = header.getUint32(16);
				const height = header.getUint32(20);
				if (Math.max(width, height) <= edge || !active()) return file;
				options = width >= height ? { resizeWidth: edge } : { resizeHeight: edge };
			}
		}
		const image = await createImageBitmap(file, options);
		try {
			const scale = Math.min(1, edge / Math.max(image.width, image.height));
			if (!active() || (scale === 1 && !options.resizeWidth && !options.resizeHeight)) return file;
			const canvas = new OffscreenCanvas(
				Math.max(1, Math.round(image.width * scale)),
				Math.max(1, Math.round(image.height * scale)),
			);
			const context = canvas.getContext("2d", { willReadFrequently: true });
			if (!context) return file;
			context.drawImage(image, 0, 0, canvas.width, canvas.height);
			return await canvas.convertToBlob();
		} finally {
			image.close();
		}
	} catch {
		return file;
	}
}
