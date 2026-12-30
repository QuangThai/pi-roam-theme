import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { moveTitle, newIn } from "../registration/dialog-titles.ts";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

test("dialog titles keep the existing length budget without splitting graphemes", () => {
	const full = "a".repeat(32);
	assert.equal(newIn(full), `New in ${full}`);
	assert.equal(newIn(`${full}!`), "New thing here");
	assert.equal(moveTitle(full), `Move ${full}`);
	assert.equal(moveTitle(`${full}漢`), `Move “${full}…”`);
	const prefix = "a".repeat(31);
	for (const tail of ["👩‍💻", "e\u0302\u0301", "🇻🇳", " 明"]) {
		assert.equal(moveTitle(prefix + tail), `Move “${prefix}…”`);
	}
});

test("each server preference has one picker or belongs to the palette section", () => {
	const server = /contribute\(Preferences, \[([^\]]+)\]/.exec(read("server.ts"))[1].match(/\w+/g);
	const pickers = [...read("registration/preferences.ts").matchAll(/preference: (\w+),/g)].map((m) => m[1]);
	assert.ok(pickers.length > 0);
	assert.equal(new Set(server).size, server.length);
	assert.deepEqual(server, [...pickers, "LightPalette", "DarkPalette"]);
});

test("global styles load in cascade order after feature modules", () => {
	const web = read("web.tsx");
	const sheets = [...web.matchAll(/^import "\.\/(.*)\.css";/gm)].map((m) => m[1]);
	assert.deepEqual(sheets, [
		"fonts/fonts",
		"styles/theme",
		"styles/palettes",
		"styles/touches",
		"styles/chat",
		"styles/rail-head",
		"styles/rail-groups",
		"styles/loading",
		"styles/markdown",
		"icons/icons",
		"icons/file-icons",
		"styles/panes",
		"styles/settings",
		"styles/requests",
		"styles/phone",
		"styles/tablet",
		"styles/appearance",
		"styles/print",
	]);
	assert.ok(web.lastIndexOf('from "./') < web.indexOf('import "./fonts/'));
});

test("manifest and lockfile agree with the theme package", () => {
	const pkg = JSON.parse(read("package.json"));
	const lock = JSON.parse(read("package-lock.json"));
	assert.equal(JSON.parse(read("plugin.json")).version, pkg.version);
	assert.equal(lock.version, pkg.version);
	assert.deepEqual(lock.packages[""].devDependencies, pkg.devDependencies);
});

test("the sidebar registers HTML widgets by kind alongside project status", () => {
	const sidebar = read("registration/sidebar.tsx");
	assert.match(read("web.tsx"), /registerSidebar\(self\)/);
	assert.match(
		sidebar,
		/CodingRailRows, \[\s*\{ kind: Project.name, mark: PlaceStatus \},\s*\{ kind: "pi\.html-widgets\.widget" as KindName, icon: WidgetRowIcon \}/,
	);
	assert.match(
		sidebar,
		/function WidgetRowIcon\(\) \{\s*return <CodeIcon data-ink-kind="pi\.html-widgets\.widget" \/>/,
	);
});
