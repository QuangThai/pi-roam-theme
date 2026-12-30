// Writes icons/icons.css: Lucide's icons over the ones Pi draws. Pi has no way to swap its icons, and draws each as one
// `<path>`, so each is known by how its path begins, and covered by a mask of Lucide's. An icon Pi changes or adds
// matches nothing here and shows as Pi draws it. Run after a Pi Roam update: npm run icons

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Pi's icon to Lucide's. */
const NAMES = {
	add: "plus",
	apps: "layout-grid",
	archive: "archive",
	"arrow-back": "arrow-left",
	"arrow-downward": "arrow-down",
	"arrow-upward": "arrow-up",
	"auto-awesome": "sparkles",
	bolt: "zap",
	"broken-image": "image-off",
	build: "wrench",
	"calendar-month": "calendar-days",
	"call-split": "git-branch",
	"chat-bubble": "message-square",
	check: "check",
	"chevron-left": "chevron-left",
	"chevron-right": "chevron-right",
	close: "x",
	"close-small": "x",
	cloud: "cloud",
	"cloud-off": "cloud-off",
	"cloud-sync": "refresh-cw",
	code: "code",
	compress: "minimize-2",
	computer: "laptop",
	"content-copy": "copy",
	"data-object": "braces",
	delete: "trash-2",
	description: "file-text",
	"dock-to-left": "panel-right",
	"dock-to-right": "panel-left",
	download: "download",
	draft: "file",
	draw: "pen-line",
	edit: "pencil",
	"edit-square": "square-pen",
	error: "circle-alert",
	"expand-less": "chevron-up",
	"expand-more": "chevron-down",
	"filter-list": "list-filter",
	"fit-screen": "maximize",
	folder: "folder",
	"folder-open": "folder-open",
	forum: "messages-square",
	group: "users",
	history: "history",
	home: "house",
	"how-to-vote": "vote",
	image: "image",
	inbox: "inbox",
	info: "info",
	"ink-eraser": "eraser",
	keep: "pin",
	"keep-off": "pin-off",
	key: "key-round",
	keyboard: "keyboard",
	"keyboard-arrow-down": "chevron-down",
	"keyboard-arrow-left": "chevron-left",
	"keyboard-arrow-right": "chevron-right",
	"keyboard-arrow-up": "chevron-up",
	"keyboard-command-key": "command",
	lan: "network",
	layers: "layers",
	link: "link",
	lock: "lock",
	logout: "log-out",
	memory: "cpu",
	menu: "menu",
	"menu-book": "book-open",
	monitoring: "chart-no-axes-column",
	"more-horiz": "ellipsis",
	"move-up": "folder-input",
	neurology: "brain",
	"open-in-full": "maximize-2",
	"open-in-new": "external-link",
	person: "user",
	"person-add": "user-plus",
	"person-remove": "user-minus",
	"plug-connect": "plug",
	policy: "shield",
	public: "globe",
	"published-with-changes": "refresh-ccw-dot",
	redo: "redo-2",
	refresh: "refresh-cw",
	reply: "reply",
	"restart-alt": "rotate-ccw",
	search: "search",
	settings: "settings",
	"settings-ethernet": "ethernet-port",
	shapes: "shapes",
	"smart-toy": "bot",
	steps: "footprints",
	stop: "square",
	"stop-circle": "circle-stop",
	"subdirectory-arrow-right": "corner-down-right",
	"task-alt": "circle-check",
	terminal: "square-terminal",
	title: "type",
	unarchive: "archive-restore",
	undo: "undo-2",
	"upload-file": "file-up",
	"view-agenda": "rows-2",
	"view-column-2": "columns-2",
	visibility: "eye",
	"visibility-off": "eye-off",
	warning: "triangle-alert",
	"zoom-in": "zoom-in",
	"zoom-out": "zoom-out",
};

/** Lucide's icon for one place, whatever Pi draws there: Changes has the top bar's sign on its tab and in the menu too. */
const PLACES = {
	"file-diff": ':is([data-pane-tab="side:pi.vcs.changes"] [role="tab"], [data-coding-add-item="pi.vcs.changes"])',
};

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const drawn = join(root, "node_modules", "@earendil-works", "elanor-icons-react", "dist");
const lucide = join(root, "node_modules", "lucide-static", "icons");

/** Every path of the library, by icon: a beginning is only taken where no other icon shares it. */
const paths = new Map();
for (const file of readdirSync(drawn).filter((name) => name.endsWith(".js"))) {
	const found = /createIcon\("[^"]+", "([^"]+)", "([^"]+)"\)/.exec(readFileSync(join(drawn, file), "utf8"));
	if (found !== null) paths.set(file.slice(0, -3), { box: found[1], d: found[2] });
}
const all = [...new Set([...paths.values()].map(({ d }) => d))];

/** The attribute test for `d`: its shortest beginning no other path has (at least 12 characters), else all of it. */
function test(d) {
	const others = all.filter((other) => other !== d);
	for (let length = 12; length < d.length; length += 4)
		if (!others.some((other) => other.startsWith(d.slice(0, length)))) return `[d^="${d.slice(0, length)}"]`;
	return `[d="${d}"]`;
}

/** Lucide's drawing `name`, without its frame. */
function drawing(name) {
	const file = join(lucide, `${name}.svg`);
	if (!existsSync(file)) throw new Error(`Lucide has no ${name}`);
	return /<svg[^>]*>([\s\S]*)<\/svg>/
		.exec(readFileSync(file, "utf8"))[1]
		.replace(/\s+/g, " ")
		.replaceAll("> <", "><")
		.trim();
}

const known = Object.entries(NAMES).filter(([name]) => paths.has(name));
const missing = Object.keys(NAMES).filter((name) => !paths.has(name));
if (missing.length > 0) console.warn(`Pi has these no longer: ${missing.join(", ")}`);

// One file with every drawing, 12 to a row: Pi's build takes a file beside the stylesheet, not one written into it.
const across = 12;
const drawings = [...new Set([...known.map(([, to]) => to), ...Object.keys(PLACES), "app-window"])];
const down = Math.ceil(drawings.length / across);
const cells = drawings.map(
	(name, at) => `<g transform="translate(${(at % across) * 24} ${Math.floor(at / across) * 24})">${drawing(name)}</g>`,
);
// Lines a little lighter than Lucide's own 2, as the text beside them is at 14px.
writeFileSync(
	join(root, "icons", "icons.svg"),
	`<svg xmlns="http://www.w3.org/2000/svg" width="${across * 24}" height="${down * 24}" viewBox="0 0 ${across * 24} ${down * 24}" fill="none" stroke="#000" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">\n${cells.join("\n")}\n</svg>\n`,
);

/** Where drawing `name` stands, as a mask's position. */
function place(name) {
	const at = drawings.indexOf(name);
	const percent = (index, count) => Number(((100 * index) / (count - 1)).toFixed(4));
	return `${percent(at % across, across)}% ${percent(Math.floor(at / across), down)}%`;
}

const rules = known.map(
	([name, to]) => `svg:has(> path:first-child${test(paths.get(name).d)}) {\n\t--th-icon: ${place(to)};\n}`,
);
for (const [name, at] of Object.entries(PLACES))
	rules.push(`${at} svg:has(> path:first-child) {\n\t--th-icon: ${place(name)};\n}`);
// CodeIcon is shared with scripts, Code mode and the coding app. Match the widget kind,
// or the Things mention picker (only mentionable kinds have entries), never CodeIcon globally.
const widget = "pi.html-widgets.widget";
const original = paths.get("code");
if (original) {
	const code = `:has(> path:first-child${test(original.d)})`;
	rules.push(`svg[data-ink-kind="${widget}"]${code},
:is([data-ink-kind="${widget}"], [data-things-make="${widget}"], [data-coding-group-item="${widget}"],
[data-things-kind-group="${widget}"], [data-mention-type="${widget}"], [data-mention-open="${widget}"],
[data-suggestion-group="things"]) svg${code} {
	--th-icon: ${place("app-window")};
}`);
}
writeFileSync(
	join(root, "icons", "icons.css"),
	`/* Written by scripts/icons.mjs: change that, not this.
 * Lucide's icons (ISC License, icons-LICENSE.txt), each covering one of Pi's. With forced colours Pi's own show. */

@media (forced-colors: none) {
svg:has(> path:first-child:is(${known.map(([name]) => test(paths.get(name).d)).join(", ")})) {
	background: currentColor;
	mask: url("./icons.svg") var(--th-icon) / ${across * 100}% ${down * 100}% no-repeat;
}

${rules.join("\n\n")}
}
`,
);
console.log(`${rules.length} icons, ${drawings.length} drawings`);
