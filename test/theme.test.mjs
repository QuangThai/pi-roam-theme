// What a stylesheet can promise without a page: every token it sets exists in this Pi Roam, both dark blocks agree, and
// text stays readable (WCAG AA) on what it is drawn on, in light and dark.

import assert from "node:assert/strict";
import { globSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dimmed, paletteOf } from "../palettes/derive.ts";
import { DEFAULT_PALETTE, PALETTE_IDS, PALETTES } from "../palettes/seeds.ts";
import { stylesheet } from "../palettes/written.ts";

const touches = [
	"styles/touches.css",
	"styles/chat.css",
	"styles/panes.css",
	"styles/settings.css",
	"icons/file-icons.css",
	"styles/requests.css",
	"styles/phone.css",
	"styles/tablet.css",
	"styles/print.css",
]
	.map((name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8"))
	.join("\n");
const css = readFileSync(new URL("../styles/theme.css", import.meta.url), "utf8");
const pi = readFileSync(
	new URL("../node_modules/@earendil-works/design-tokens/dist/elanor/tokens.css", import.meta.url),
	"utf8",
);
/** The palettes in the order written: light, the device's dark, the person's dark. */
const [light, device, dark] = css
	.split(/:root[^{]*\{/)
	.slice(1)
	.map((block) =>
		Object.fromEntries([...block.split("}")[0].matchAll(/--th-([a-z-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]])),
	);

const luminance = (hex) => {
	const [r, g, b] = [1, 3, 5]
		.map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
		.map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
	const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (high + 0.05) / (low + 0.05);
};

test("sets only tokens this Pi Roam has", () => {
	const known = new Set([...pi.matchAll(/^\s*(--semantic-[a-z0-9-]+):/gm)].map((m) => m[1]));
	const set = [...css.matchAll(/^\s*(--semantic-[a-z0-9-]+):/gm)].map((m) => m[1]);
	assert.ok(set.length > 80);
	assert.deepEqual(
		set.filter((name) => !known.has(name)),
		[],
	);
});

test("uses only palette colours that exist, in light and dark", () => {
	const used = new Set([...css.matchAll(/var\(--th-([a-z-]+)\)/g)].map((m) => m[1]));
	assert.deepEqual(
		[...used].filter((name) => !(name in light) || !(name in dark)),
		[],
	);
	assert.deepEqual(Object.keys(light), Object.keys(dark));
});

test("the device's dark and the person's dark are the same", () => assert.deepEqual(device, dark));

/** The palettes a person may choose instead of Ink, each as `<name>, <scheme>`. */
const others = PALETTE_IDS.filter((id) => id !== DEFAULT_PALETTE).flatMap((id) =>
	["light", "dark"].map((scheme) => [`${id}, ${scheme}`, scheme, paletteOf(PALETTES[id][scheme], scheme)]),
);

test("every palette is written down as its seed has it (else: npm run palettes)", () =>
	assert.equal(readFileSync(new URL("../styles/palettes.css", import.meta.url), "utf8"), stylesheet()));

test("every palette sets each of Ink's colours, is as light or dark as its place says, and has a canvas of its own", () => {
	for (const [name, scheme, p] of others) {
		assert.deepEqual(Object.keys(p).sort(), Object.keys(light).sort(), name);
		assert.ok(scheme === "light" ? luminance(p.canvas) > 0.7 : luminance(p.canvas) < 0.05, name);
	}
	const canvases = [light, dark, ...others.map(([, , p]) => p)].map((p) => p.canvas);
	assert.equal(new Set(canvases).size, canvases.length, "a terminal's colours are found by it");
	for (const [scheme, p] of Object.entries({ light, dark })) {
		const { canvas, text, accent } = PALETTES[DEFAULT_PALETTE][scheme];
		assert.deepEqual([canvas, text, accent], [p.canvas, p.text, p.accent], "Ink's card shows Ink");
	}
});

test("code keeps Pi's colours in Ink, and can be read in every other palette", () => {
	for (const [, token] of css.matchAll(/--th-code-[a-z]+: var\((--primitive-[a-z0-9-]+)\)/g))
		assert.ok(pi.includes(`${token}:`), token);
	const poor = others.flatMap(([name, , p]) =>
		Object.keys(p)
			.filter((key) => key.startsWith("code-"))
			.flatMap((key) =>
				["canvas", "surface", "rail", "soft", "soft-hover"]
					.filter((ground) => contrast(p[key], p[ground]) < 4.5)
					.map((ground) => `${name}: ${key} on ${ground}`),
			),
	);
	assert.deepEqual(poor, []);
});

for (const [name, p] of [["light", light], ["dark", dark], ...others.map(([name, , p]) => [name, p])])
	test(`${name}: text is readable`, () => {
		const grounds = ["canvas", "surface", "rail", "soft", "soft-hover", "open"];
		const pairs = [
			...["text", "name", "muted", "link"].flatMap((ink) =>
				grounds.map((ground) => [p[ink], p[ground], `${ink} on ${ground}`]),
			),
			...["red", "amber", "green"].flatMap((ink) =>
				["canvas", "surface", `${ink}-soft`].map((ground) => [p[ink], p[ground], `${ink} on ${ground}`]),
			),
			[p.link, p["blue-soft"], "link on blue-soft"],
			...["rail", "soft", "soft-hover"].map((ground) => [p.red, p[ground], `red on ${ground}`]),
			...["accent", "accent-hover", "accent-press", "red-fill", "amber-fill", "green-fill"].map((fill) => [
				p["on-accent"],
				p[fill],
				`the words on ${fill}`,
			]),
			...["inverse", "inverse-hover"].map((fill) => [p["inverse-text"], p[fill], `inverse text on ${fill}`]),
		];
		const poor = pairs.map(([a, b, what]) => [contrast(a, b), what]).filter(([ratio]) => ratio < 4.5);
		assert.deepEqual(
			poor.map(([ratio, what]) => `${what}: ${ratio.toFixed(2)}`),
			[],
		);
		for (const ground of ["canvas", "surface"])
			assert.ok(contrast(p.switch, p[ground]) >= 3, `the switch on ${ground}`);
	});

test("quiet text is readable where Pi dims it further: a row's time in the sidebar", () => {
	const poor = [["light", light], ["dark", dark], ...others.map(([name, , p]) => [name, p])].flatMap(([name, p]) =>
		["canvas", "rail"]
			.filter((ground) => contrast(dimmed(p.muted, p.canvas), p[ground]) < 4.5)
			.map((ground) => `${name} on ${ground}`),
	);
	assert.deepEqual(poor, []);
});

test("the touches name only attributes this Pi Roam draws", () => {
	const folder = new URL("../node_modules/@earendil-works/", import.meta.url);
	const code = ["pi-roam/plugins", "pi-roam/src", "elanor-react/dist", "elanor-markdown/dist"]
		.flatMap((part) =>
			readdirSync(new URL(part, folder), { recursive: true, withFileTypes: true })
				.filter((file) => file.isFile() && /\.(tsx?|js)$/.test(file.name))
				.map((file) => readFileSync(join(file.parentPath, file.name), "utf8")),
		)
		.join("\n");
	const names = new Set([...touches.matchAll(/\[(data-[a-z-]+)/g)].map((m) => m[1]));
	// This theme's own, drawn by its parts.
	const mine = globSync(["*.{ts,tsx}", "!(node_modules|shots)/*.{ts,tsx}"], {
		cwd: fileURLToPath(new URL("..", import.meta.url)),
	})
		.map((file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8"))
		.join("\n");
	// Both Pi and the theme also create attributes with DOMStringMap assignments.
	const written = (name) => `dataset.${name.slice(5).replace(/-(.)/g, (_, letter) => letter.toUpperCase())} =`;
	for (const name of names)
		if (name.startsWith("data-quangthai-") && (mine.includes(name) || mine.includes(written(name))))
			names.delete(name);
	// The pending first prompt belongs to this plugin too. Check its actual JSX declaration.
	if (mine.includes('data-first-send=""')) names.delete("data-first-send");
	// Set on the page by Pi's own script, not in a component.
	names.delete("data-color-scheme");
	// Set on the page by its server (`dist/main.js`), not in a component.
	names.delete("data-pi-roam-signed-out");
	assert.ok(names.size > 0);
	assert.deepEqual(
		[...names].filter((name) => !code.includes(name) && !code.includes(written(name))),
		[],
	);
	assert.doesNotMatch(touches, /_module|module_|chord_/, "a generated class name");
});

test("every Lucide icon still covers exactly one of Pi's (else: npm run icons)", () => {
	const icons = readFileSync(new URL("../icons/icons.css", import.meta.url), "utf8");
	const folder = new URL("../node_modules/@earendil-works/elanor-icons-react/dist/", import.meta.url);
	const drawn = new Set(
		readdirSync(folder)
			.filter((name) => name.endsWith(".js"))
			.map(
				(name) =>
					/createIcon\("[^"]+", "[^"]+", "([^"]+)"\)/.exec(readFileSync(new URL(name, folder), "utf8"))?.[1],
			),
	);
	drawn.delete(undefined);
	const tests = new Set([...icons.matchAll(/\[d(\^?)="([^"]+)"\]/g)].map((m) => `${m[1]}${m[2]}`));
	assert.ok(tests.size > 100);
	const wrong = [...tests].filter((test) => {
		const start = test.startsWith("^");
		const path = start ? test.slice(1) : test;
		return [...drawn].filter((d) => (start ? d.startsWith(path) : d === path)).length !== 1;
	});
	assert.deepEqual(wrong, []);
});

test("every file icon stands on a drawing, and no drawing styles another (else: npm run file-icons)", () => {
	const icons = readFileSync(new URL("../icons/file-icons.css", import.meta.url), "utf8");
	const svg = readFileSync(new URL("../icons/file-icons.svg", import.meta.url), "utf8");
	const at = new Set([...svg.matchAll(/translate\((\d+) (\d+)\)/g)].map((m) => `${m[1]} ${m[2]}`));
	const half = Number(/--th-file-dark: -(\d+)px/.exec(icons)[1]);
	const used = [...icons.matchAll(/--th-file-x: -?(\d+)(?:px)?;\s*--th-file-y: -?(\d+)(?:px)?;/g)];
	assert.ok(used.length > 40);
	for (const [, x, y] of used)
		assert.ok(at.has(`${x} ${y}`) && at.has(`${x} ${Number(y) + half}`), `a drawing at ${x} ${y}`);
	assert.doesNotMatch(svg, /<style|class=|id=/);
	const page = readFileSync(
		new URL("../node_modules/@earendil-works/elanor-icons-react/dist/description.js", import.meta.url),
		"utf8",
	);
	assert.ok(page.includes(/\[d="([^"]+)"\]/.exec(icons)[1]), "Pi's own drawing of a file");
});

test("the card and the bar use only tokens and colours that exist", () => {
	const card = ["conversation/answer-files", "session-bar/session-bar", "conversation/conversation-notes"]
		.map((name) => readFileSync(new URL(`../${name}.module.css`, import.meta.url), "utf8"))
		.join("\n");
	for (const [, name] of card.matchAll(/var\((--[a-z0-9-]+)/g))
		assert.ok(name.startsWith("--th-") ? name.slice(5) in light : pi.includes(`${name}:`), name);
});

test("Failed is said in every language of Pi's, in its own word", () => {
	const folder = new URL("../node_modules/@earendil-works/pi-roam/plugins/translations/catalogs/", import.meta.url);
	const languages = readdirSync(folder, { withFileTypes: true }).filter((entry) => entry.isDirectory());
	assert.ok(languages.length > 0);
	for (const { name } of languages) {
		const word = /markFailed: "([^"]+)"/.exec(readFileSync(new URL(`${name}/sessions.ts`, folder), "utf8"))[1];
		assert.match(touches, new RegExp(`:lang\\(${name}\\) \\[data-session-mark="failed"\\][^}]*content: "${word}"`));
	}
});

test("the bar opens views Pi still has", () => {
	const bar = readFileSync(new URL("../session-bar/session-bar.tsx", import.meta.url), "utf8");
	for (const [, plugin, part] of bar.matchAll(/= "pi\.([a-z]+)\.([a-z]+)";/g)) {
		const contract = new URL(
			`../node_modules/@earendil-works/pi-roam/plugins/${plugin}/contract.web.ts`,
			import.meta.url,
		);
		assert.match(readFileSync(contract, "utf8"), new RegExp(`sidePart<.*>\\("${part}"\\)`));
	}
});

test("code and terminal defaults render without inline properties on the page root", () => {
	const sheets = ["theme", "markdown", "panes"]
		.map((name) => readFileSync(new URL(`../styles/${name}.css`, import.meta.url), "utf8"))
		.join("\n");
	for (const [key, fallback] of [
		["--th-code-font", '"SF Mono"'],
		["--th-code-size", "0.8125rem"],
		["--th-terminal-size", "0.75rem"],
	]) {
		const uses = [...sheets.matchAll(new RegExp(`var\\(${key}([^)]*)\\)`, "g"))];
		assert.ok(uses.length > 0, key);
		for (const use of uses) assert.equal(use[1], `, ${fallback}`, key);
	}
});

test("every font and size offered is one the server takes, and every setting has its words", async () => {
	const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
	const type = read("settings/code-type.ts");
	const [fonts, sizes] = [...type.matchAll(/schema: oneOf\(([^)]+)\)/g)].map((m) => m[1].split(/,\s*/));
	const offered = [.../CODE_FONTS = \{([^}]+)\}/.exec(type)[1].matchAll(/^\s*"?([A-Za-z ]+?)"?:/gm)].map((m) => m[1]);
	assert.deepEqual(
		fonts.map((name) => name.replaceAll('"', "")),
		offered,
	);
	assert.deepEqual(sizes, /TERMINAL_SIZES = \[([^\]]+)\]/.exec(type)[1].split(", "));
	assert.match(
		read("registration/translations.ts"),
		/contribute\(Translations, \[\s+\.\.\.messages\.translations/,
		"else a title shows as its key",
	);
});

test("words are 12 or 14px, never the step between: 13px is code's alone", () => {
	const root = fileURLToPath(new URL("..", import.meta.url));
	const odd = globSync(["styles/*.css", "!(node_modules|shots)/*.module.css"], { cwd: root }).flatMap((file) =>
		[...readFileSync(join(root, file), "utf8").matchAll(/font-size: (0\.8125rem|13px);/g)].map(() => file),
	);
	assert.deepEqual(odd, []);
	const markdown = readFileSync(join(root, "styles/markdown.css"), "utf8");
	const inline = /:not\(pre\) > code \{([^}]+)\}/.exec(markdown)[1];
	assert.match(inline, /font-size: 0\.9em;/, "code among words follows its sentence");
});

test("no selector makes every change on the page count for all of it (docs/how-it-is-made.md, Fast)", () => {
	const root = fileURLToPath(new URL("..", import.meta.url));
	for (const file of globSync("{styles,icons}/*.css", { cwd: root }).filter((name) => !name.endsWith("print.css"))) {
		const css = readFileSync(join(root, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
		assert.doesNotMatch(css, /(?:^|[\s,}])(?::root|html|body|main)(?::not\([^)]*\)|\[[^\]]*\])*:has\(/, file);
		assert.doesNotMatch(css, /(?:^|[\s,}])::highlight\(/, file);
		assert.doesNotMatch(css, /\[style\b/, file);
	}
});

test("returning to the end has no post-scroll hold and respects reduced motion", () => {
	const chat = readFileSync(new URL("../styles/chat.css", import.meta.url), "utf8");
	for (const phase of ["press", "release"]) {
		assert.ok(chat.includes(`--semantic-transition-movement-${phase}-duration: 0ms;`));
	}
	assert.match(
		chat,
		/@media \(prefers-reduced-motion: no-preference\)\s*\{\s*\[data-transcript-scroller\]\s*\{\s*--semantic-transition-movement-scroll-duration:/,
	);
	assert.match(chat, /\[data-transcript-to-end\] \{[^}]*transition: none;/);
});

test("the way back to the end wears the chevron icons.css draws", () => {
	const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
	const chevron = read("../icons/icons.css").match(/\[d\^="M480-333 240"\]\) \{\s*--th-icon: ([^;]+);/)?.[1];
	assert.ok(chevron);
	const button = read("../styles/chat.css").split("[data-transcript-to-end] > [data-icon-button]")[1];
	assert.ok(button.includes(`--th-icon: ${chevron};`));
});

test("only a solo tab with its own close control can drop the group menu", () => {
	const rules = touches.match(
		/\[data-pane-tabs\]\[data-pane-solo\]:has\(\[data-pane-close\]\) > \[data-pane-group-menu\],[^{]+\{[^}]+\}/,
	)?.[0];
	assert.ok(rules);
	assert.ok(
		rules.includes("[data-pane-chips]:has(> [data-pane-chip]:only-child [data-pane-close]) ~ [data-pane-group-menu]"),
	);
	assert.match(rules, /display: none/);
});

test("an active phone tab fits its scrollport and keeps a 44px close target", () => {
	const strip = readFileSync(new URL("../session-bar/session-strip.module.css", import.meta.url), "utf8");
	assert.ok(strip.includes("max-inline-size: min(12rem, calc(100% - 0.375rem))"), "reserve the gap after Chat");
	assert.ok(strip.includes("--fade: 0.25rem"), "large text leaves space for the file name");
	assert.ok(strip.includes("min-inline-size: 44px"), "compact controls stay tappable");
	assert.ok(strip.includes("calc(100% - 2 * var(--fade))"));
	const close = strip.split(".tab .close {")[1].split("}")[0];
	assert.ok(close.includes("min-inline-size: 2.75rem"));
	assert.ok(close.includes("min-block-size: 2.75rem"));
});

test("typing keeps the resting border and preserves button, invalid and forced-colour focus", () => {
	assert.doesNotMatch(
		touches,
		/\[data-composer\]\[data-composer\]:focus-within|\[data-composer\][^{]*:has\(\[role="textbox"\]:focus-visible\)/,
	);
	const fields = touches.split("/* Keep the resting edge")[1].split("textarea[rows]")[0];
	assert.ok(fields.includes("@media (forced-colors: none)"));
	assert.ok(fields.includes("textarea:not([data-terminal-input])"));
	assert.ok(fields.includes("--semantic-color-focus-ring: var(--semantic-color-border-edge)"));
	assert.ok(fields.includes("box-shadow: none"));
	assert.doesNotMatch(fields, /border-color:|var\(--th-strong\)/);
	assert.match(fields, /:focus:not\(\[aria-invalid="true"\], \[data-invalid\]\)/);
	assert.match(touches, /\[data-composer-send\][^{]*:focus-visible/);
});
