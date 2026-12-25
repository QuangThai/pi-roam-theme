// Writes icons/file-icons.css and .svg: a coloured icon per file type, Pierre's (MIT, file-icons-LICENSE.txt), where
// Pi's page names the file on the element: the file tree, file tabs, Changes. A few types Pierre lacks are drawn here
// the same way. Run after changing the tables below: npm run file-icons

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Drawing to the endings it is for, longer endings after shorter ones they end with. */
const ENDINGS = [
	["lang-javascript-duo", "js mjs cjs"],
	["lang-typescript-duo", "ts mts cts"],
	["react", "jsx tsx"],
	["lang-markdown", "md mdx markdown"],
	["braces", "json jsonc json5"],
	["lang-html-duo", "html htm"],
	["lang-css-duo", "css"],
	["sass", "scss sass"],
	["php", "php phtml"],
	["database", "sql sqlite db"],
	["file-table-duo", "csv tsv xls xlsx"],
	["yml", "yml yaml"],
	["file-text-duo", "txt log pdf doc docx"],
	["image-duo", "png jpg jpeg gif webp avif bmp ico"],
	["svg-2", "svg"],
	["file-zip-duo", "zip gz tgz tar rar 7z"],
	["font", "woff woff2 ttf otf"],
	["bash-duo", "sh bash zsh ps1 bat cmd"],
	["lang-python", "py"],
	["lang-go", "go"],
	["lang-rust", "rs"],
	["lang-ruby", "rb"],
	["lang-swift", "swift"],
	["lang-kotlin", "kt kts"],
	["lang-c", "c h"],
	["lang-cpp", "cpp cc hpp"],
	["lang-csharp", "cs"],
	["vue", "vue"],
	["svelte", "svelte"],
	["astro", "astro"],
	["graphql", "graphql gql"],
	["prisma", "prisma"],
	["terraform", "tf"],
	["diff", "diff patch"],
	["lang-javascript-test-duo", "test.js spec.js test.mjs"],
	["lang-typescript-test-duo", "test.ts spec.ts test.tsx spec.tsx"],
];

/** Drawing to whole file names, over their endings. */
const NAMES = [
	["npm", "package.json package-lock.json .npmrc"],
	["git", ".gitignore .gitattributes .gitmodules"],
	["docker", "Dockerfile .dockerignore docker-compose.yml docker-compose.yaml compose.yml compose.yaml"],
	["biome", "biome.json"],
	["agents", "AGENTS.md"],
	["claude", "CLAUDE.md"],
	["vite", "vite.config.js vite.config.ts"],
	["tailwind", "tailwind.config.js tailwind.config.ts"],
	["pnpm", "pnpm-lock.yaml"],
];

/** Drawings of our own on Pierre's frame, in the colour of a drawing of theirs. */
const SQUIRCLE = "M8 1C2.24 1 1 2.24 1 8s1.24 7 7 7 7-1.24 7-7-1.24-7-7-7";
const OWN = {
	php: {
		light: "#6a4fc4",
		dark: "#a99bf5",
		draw: (ink) =>
			`<path fill="${ink}" d="${SQUIRCLE}" opacity=".2"/><path fill="none" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" d="M3 11.2V7h1.1a1.35 1.35 0 0 1 0 2.7H3M6.9 4.8v4.9M6.9 8.1c0-1.5 2.1-1.5 2.1 0v1.6M10.9 11.2V7H12a1.35 1.35 0 0 1 0 2.7h-1.1"/>`,
	},
	diff: {
		light: "#1a7f45",
		dark: "#5fce8a",
		draw: (ink) =>
			`<path fill="none" stroke="${ink}" stroke-width="1.500" stroke-linecap="round" d="M8 2v8M4 6h8M4 13.500h8"/>`,
	},
	database: {
		light: "#1a85d4",
		dark: "#69b1ff",
		draw: (ink) =>
			`<path fill="${ink}" opacity=".35" d="M2.5 3.5v9C2.5 13.9 5 15 8 15s5.500-1.100 5.500-2.500v-9z"/><ellipse cx="8" cy="3.500" rx="5.500" ry="2.500" fill="${ink}"/><path fill="none" stroke="${ink}" d="M2.500 8c0 1.400 2.500 2.500 5.500 2.500s5.500-1.100 5.500-2.500"/>`,
	},
};

/** What any other file shows. */
const OTHER = "file-duo";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pierre = join(root, "node_modules", "@pierre", "vscode-icons");

/** The inside of drawing `name` for `scheme`: in colour, or the plain one where Pierre draws no other. */
function drawing(name, scheme) {
	const own = OWN[name];
	if (own !== undefined) return own.draw(own[scheme]);
	const end = scheme === "light" ? "-light.svg" : ".svg";
	for (const kind of ["-color", ""]) {
		try {
			const svg = readFileSync(join(pierre, "icons", `${name}${kind}${end}`), "utf8");
			if (/\bid="/.test(svg)) throw new Error(`${name} has ids, which would clash in one file`);
			// A drawing's own style would colour every other one in the file: written on its parts instead.
			const background = /<style>\.bg\{fill:(#[0-9a-f]+)\}<\/style>/i.exec(svg)?.[1];
			const plain = /<svg[^>]*>([\s\S]*)<\/svg>/
				.exec(svg)[1]
				.replace(/<style>.*?<\/style>/g, "")
				.replace(/<[^>]*class="bg"[^>]*>/g, (part) =>
					background === undefined
						? part
						: part.replace(/ fill="[^"]*"/, "").replace("<path", `<path fill="${background}"`),
				)
				.replace(/ class="[^"]*"/g, "");
			if (plain.includes("<style")) throw new Error(`${name} has a style`);
			return plain.trim();
		} catch (error) {
			if (error.code !== "ENOENT") throw error;
		}
	}
	throw new Error(`Pierre has no ${name}`);
}

const across = 8;
const drawings = [...new Set([OTHER, ...ENDINGS.map(([name]) => name), ...NAMES.map(([name]) => name)])];
const down = Math.ceil(drawings.length / across);
// The light drawings, the dark ones below them.
const cells = ["light", "dark"].flatMap((scheme, half) =>
	drawings.map(
		(name, at) =>
			`<g transform="translate(${(at % across) * 16} ${(Math.floor(at / across) + half * down) * 16})">${drawing(name, scheme)}</g>`,
	),
);
writeFileSync(
	join(root, "icons", "file-icons.svg"),
	`<svg xmlns="http://www.w3.org/2000/svg" width="${across * 16}" height="${down * 32}" viewBox="0 0 ${across * 16} ${down * 32}" fill="none">\n${cells.join("\n")}\n</svg>\n`,
);

/** The attributes that name a file: its name alone, or a path it ends. */
const NAMED = ["data-files-entry"];
const PATHS = ["data-pane-tab", "data-vcs-tree-file", "data-vcs-file", "data-quangthai-file", "data-quangthai-chip"];
const ending = (end) => [...NAMED, ...PATHS].map((name) => `[${name}$=".${end}" i]`);
const whole = (file) => [
	...NAMED.map((name) => `[${name}="${file}" i]`),
	...PATHS.flatMap((name) => [`[${name}="${file}" i]`, `[${name}$="/${file}" i]`]),
];
function rule(name, tests) {
	const at = drawings.indexOf(name);
	// A plain list, not `:is(…)`: a browser keeps a selector by its attribute and tries it only on an element that has it.
	return `${tests.join(",\n")} {\n\t--th-file-x: ${-16 * (at % across)}px;\n\t--th-file-y: ${-16 * Math.floor(at / across)}px;\n}`;
}
const rules = [
	...ENDINGS.map(([name, ends]) => rule(name, ends.split(" ").flatMap(ending))),
	...NAMES.map(([name, files]) => rule(name, files.split(" ").flatMap(whole))),
];

/** Pi's own drawing of a file, which these cover: a link keeps its own. */
const drawn = readFileSync(join(root, "node_modules/@earendil-works/elanor-icons-react/dist/description.js"), "utf8");
const path = /createIcon\("[^"]+", "[^"]+", "([^"]+)"\)/.exec(drawn)[1];
const file = `svg:has(> path:first-child[d="${path}"])`;
const dark = `--th-file-dark: ${-16 * down}px;`;
const icon = `background: url("./file-icons.svg") var(--th-file-x, 0) calc(var(--th-file-y, 0px) + var(--th-file-dark)) / ${across * 16}px ${down * 32}px no-repeat;`;

writeFileSync(
	join(root, "icons", "file-icons.css"),
	`/* Written by scripts/file-icons.mjs: change that, not this.
 * Pierre's file icons (MIT License, file-icons-LICENSE.txt). With forced colours Pi's own show. */

:root {
	--th-file-dark: 0px;
}

@media (prefers-color-scheme: dark) {
	:root:not([data-color-scheme="light"]) {
		${dark}
	}
}

:root[data-color-scheme="dark"] {
	${dark}
}

${rules.join("\n\n")}

@media (forced-colors: none) {
	/* Where Pi draws a page: its rows and tabs of files, a file named in a message. */
	:is(
		[data-files-entry]:not([data-folder], [data-files-entry-kind="directory"]),
		[data-pane-tab^="side:pi.files.file/"],
		[data-quangthai-chip]
	) ${file} {
		width: 16px;
		height: 16px;
		mask: none;
		${icon}
	}

	:is([data-files-entry], [data-pane-tab^="side:pi.files.file/"], [data-quangthai-chip]) ${file} > path {
		visibility: hidden;
	}

	/* Where Pi draws none: a changed file, in the list, over its diff and under an answer. */
	[data-vcs-tree-file] > span:first-child,
	[data-vcs-file] [data-vcs-open-file]::before,
	[data-quangthai-file]::before {
		flex: none;
		width: 16px;
		height: 16px;
		${icon}
		content: "";
	}

	[data-vcs-file] [data-vcs-open-file]::before {
		margin-inline-end: 6px;
	}

	/* The name keeps to what the icon leaves, or it runs under the counts. */
	[data-vcs-file] [data-vcs-open-file] > :last-child {
		flex: 0 1 auto;
		min-inline-size: 0;
	}
}
`,
);
console.log(`${rules.length} types, ${drawings.length} drawings`);
