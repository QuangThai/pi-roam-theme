// node scripts/bench-bundle.mjs shots/series-base39b.json [candidate.json ...]
// Each private capture contains the full plugins JS and just this theme's CSS.
// Emit counts only, in argument order. Gzip estimates exclude HTTP overhead and external assets.
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const size = (text) => ({ bytes: Buffer.byteLength(text), gzip9: gzipSync(text, { level: 9 }).length });

function measure({ js, css }) {
	if (typeof js !== "string" || typeof css !== "string" || !css.includes("--th-canvas")) return;
	// Match Pi's facet wrapper, independent of the plugin that happens to follow it.
	const starts = [...js.matchAll(/^chordFacet\("quangthai-theme",/gm)];
	if (starts.length !== 1) return;
	const start = starts[0].index;
	const end = /\r?\n\}\)\r?\n\r?\n\);(?:\r?\n|$)/g;
	end.lastIndex = start;
	if (!end.test(js)) return;
	const facet = js.slice(start, end.lastIndex);
	if (/\nchordFacet\(/.test(facet)) return;
	const themeJs = size(facet);
	const themeCss = size(css);
	const rules = size(css.replace(/\/\*# sourceMappingURL=data:application\/json;base64,[\w+/=]+ \*\/\s*$/, ""));
	return {
		themeJs,
		themeCss,
		inlineMapCost: { bytes: themeCss.bytes - rules.bytes, gzip9: themeCss.gzip9 - rules.gzip9 },
		total: { bytes: themeJs.bytes + themeCss.bytes, gzip9: themeJs.gzip9 + themeCss.gzip9 },
	};
}

const files = process.argv.slice(2);
if (!files.length) {
	console.error("Usage: node scripts/bench-bundle.mjs capture.json [capture.json ...]");
	process.exitCode = 1;
}
for (const [index, file] of files.entries()) {
	let result;
	try {
		result = measure(JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, "")));
	} catch {
		// JSON parser errors can include private fragments from the capture.
	}
	if (!result) {
		console.error(
			`Capture ${index + 1}: expected Pi plugins JS and theme CSS in a JSON object with js and css fields`,
		);
		process.exitCode = 1;
	} else console.log(JSON.stringify({ capture: index + 1, ...result }));
}
