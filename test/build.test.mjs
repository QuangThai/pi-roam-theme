// What Pi's build refuses, found before a Pi is asked: with one such line the whole plugin doesn't load, and nothing else
// here would tell (`npm run lab -- apply` says "web failed").

import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (file) => readFileSync(join(root, file), "utf8");
// Next Prompt has its own manifest and facets. Keep checking imports *from* Inkwell into it.
const list = (pattern) =>
	globSync(pattern, { cwd: root, exclude: (name) => /^(node_modules|shots|next-prompt)$/.test(name) }).map((file) =>
		file.replaceAll("\\", "/"),
	);
const styles = list("**/*.css");
/** The page's and the server's code: what the build starts from and all it can reach. */
const code = list("**/*.{ts,tsx}").filter((file) => !file.startsWith("test/"));

/** The files Pi's build is given: scripts/lab.mjs copies these folders and what stands beside plugin.json. */
const copied = /const FOLDERS = \[([^\]]+)\]/.exec(read("scripts/lab.mjs"))[1].match(/[a-z-]+/g);
const isCopied = (path) => !path.includes("/") || copied.includes(path.split("/")[0]);

/** Why `from` can't take `target`, a file beside it; nothing where it can. */
function refused(from, target) {
	if (!/^\.\.?\//.test(target)) return `${from}: ${target.slice(0, 40)} is no file beside it`;
	const path = relative(root, join(root, dirname(from), target)).replaceAll("\\", "/");
	if (path.startsWith("..")) return `${from}: ${target} is outside the plugin`;
	if (!existsSync(join(root, path)) || !statSync(join(root, path)).isFile()) return `${from}: ${target} doesn't exist`;
	return isCopied(path) ? undefined : `${from}: ${target} is in a folder scripts/lab.mjs doesn't copy`;
}

/** What a stylesheet takes from elsewhere, `data:` and the web included; `url(#…)` stays in the page. */
function taken(css) {
	const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
	return [
		...[...plain.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)/g)].map((m) => m[1] ?? m[2] ?? m[3]),
		...[...plain.matchAll(/@import\s+(?:"([^"]*)"|'([^']*)')/g)].map((m) => m[1] ?? m[2]),
	]
		.filter((target) => !target.startsWith("#"))
		.map((target) => target.replace(/[?#].*$/, (tail) => (target.startsWith("data:") ? tail : "")));
}

test("a stylesheet takes only files beside it: Pi's build refuses data: and the web", () => {
	assert.ok(styles.length > 8);
	assert.deepEqual(
		styles.flatMap((file) => taken(read(file)).flatMap((target) => refused(file, target) ?? [])),
		[],
	);
	// The line that once kept the plugin from loading, and its kin.
	for (const target of taken(
		`a { mask: url("data:image/svg+xml,%3Csvg/%3E"); b: url(https://a.b/c.png) } @import "x.css";`,
	))
		assert.ok(refused("styles/chat.css", target), target);
});

test("the code imports only files that are copied, and packages Pi has or package.json names", () => {
	const { dependencies = {}, peerDependencies = {} } = JSON.parse(read("package.json"));
	const design = ["@earendil-works/elanor-react", "@earendil-works/elanor-markdown"];
	const packages = [...Object.keys({ ...dependencies, ...peerDependencies }), ...design, "react", "react-dom"];
	const known = (name) =>
		name.startsWith("node:") || packages.some((one) => name === one || name.startsWith(`${one}/`));
	const imports = code.flatMap((file) =>
		[...read(file).matchAll(/^(?:import|export)\s(?:[^"';]*?\sfrom\s+)?"([^"]+)";/gm)].map((m) => [file, m[1]]),
	);
	assert.ok(imports.length > 80);
	assert.deepEqual(
		imports.flatMap(([file, name]) =>
			name.startsWith(".") ? (refused(file, name) ?? []) : known(name) ? [] : `${file}: ${name} isn't Pi's`,
		),
		[],
	);
});

test("Next Prompt is an independent plugin, never copied with Inkwell", () => {
	assert.equal(JSON.parse(read("next-prompt/plugin.json")).name, "quangthai.next-prompt");
	assert.equal(isCopied("next-prompt/web.tsx"), false);
	assert.ok(refused("web.tsx", "./next-prompt/web.tsx"));
});

test("every folder with code or styles of the page is copied", () => {
	assert.deepEqual(
		[...styles, ...code].filter((file) => !isCopied(file)),
		[],
	);
});

test("only English words of Pi's are overridden: an override stands for a language's whole catalog", () => {
	const overrides = read("registration/translations.ts").match(/\{[^{}]*override: true/g) ?? [];
	assert.ok(overrides.length > 0);
	assert.deepEqual(
		overrides.filter((one) => !one.includes('locale: "en"')),
		[],
	);
});
