// What a file is, in a word people use, from the type Pi has it by ("application/json").

const KINDS = new Map(
	Object.entries({
		"application/gzip": "GZIP archive",
		"application/javascript": "JavaScript",
		"application/json": "JSON",
		"application/pdf": "PDF",
		"application/toml": "TOML",
		"application/wasm": "WebAssembly",
		"application/x-tar": "TAR archive",
		"application/xml": "XML",
		"application/yaml": "YAML",
		"application/zip": "ZIP archive",
		"audio/mpeg": "MP3 audio",
		"audio/mp4": "M4A audio",
		"image/svg+xml": "SVG image",
		"image/x-icon": "Icon",
		"text/css": "CSS",
		"text/csv": "CSV",
		"text/html": "HTML",
		"text/javascript": "JavaScript",
		"text/markdown": "Markdown",
		"text/plain": "Text",
		"video/quicktime": "QuickTime video",
	}),
);

/** `type` in a word; a picture, sound or video by its format; as it is where there is no better one. */
export function kindOfFile(type: string): string {
	const known = KINDS.get(type);
	if (known !== undefined) return known;
	const [, media, format] = /^(audio|image|video)\/([a-z0-9]+)$/.exec(type) ?? [];
	if (media === undefined || format === undefined) return type;
	return `${format === "webp" ? "WebP" : format === "webm" ? "WebM" : format.toUpperCase()} ${media}`;
}
