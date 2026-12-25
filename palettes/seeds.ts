// The theme's palettes by the few colours each is made of. palettes/derive.ts works the rest out and `npm run palettes`
// writes it down (styles/palettes.css, palettes/terminal-table.ts): change a colour here, then run that.
// Ink, the palette the theme starts with, is written by hand in styles/theme.css and terminal/terminal-palette.ts.

/** The colours of code and terminals: red, green, yellow, blue, magenta, cyan. */
export type Hues = readonly [red: string, green: string, yellow: string, blue: string, magenta: string, cyan: string];

export type Seed = {
	/** The page's ground. No two palettes share one: a terminal's palette is known by it (terminal-palette.ts). */
	readonly canvas: string;
	readonly text: string;
	readonly accent: string;
	readonly hues: Hues;
};

export type Scheme = "light" | "dark";

export type Palette = { readonly name: string } & Readonly<Record<Scheme, Seed>>;

export const DEFAULT_PALETTE = "ink";

export const PALETTES = {
	ink: {
		name: "Ink",
		light: {
			canvas: "#fcfcfc",
			text: "#18181b",
			accent: "#2453d6",
			hues: ["#b42318", "#04714f", "#8a5300", "#2453d6", "#8132c2", "#0b6b78"],
		},
		dark: {
			canvas: "#000000",
			text: "#f2f2f2",
			accent: "#3563e9",
			hues: ["#ff7b7b", "#5fd38d", "#f0c060", "#7cb0ff", "#c9a2ff", "#5fd4dc"],
		},
	},
	tide: {
		name: "Tide",
		light: {
			canvas: "#f0f8fa",
			text: "#10303a",
			accent: "#0b7285",
			hues: ["#c0362c", "#12775a", "#8a5a00", "#1a62b8", "#6d4bc4", "#0b7285"],
		},
		dark: {
			canvas: "#07151d",
			text: "#d9ecf0",
			accent: "#3fd0c9",
			hues: ["#ff8080", "#6fdca6", "#f2cf7a", "#6cb8ff", "#b7a1ff", "#4fdcd6"],
		},
	},
	moss: {
		name: "Moss",
		light: {
			canvas: "#f2f8f0",
			text: "#1c2f22",
			accent: "#2f7a3c",
			hues: ["#b5382a", "#2f7a3c", "#7d5f00", "#2a689c", "#8a4593", "#13756a"],
		},
		dark: {
			canvas: "#0d1711",
			text: "#dfeadd",
			accent: "#7ecb6f",
			hues: ["#f08a7c", "#8fd47e", "#e3c56b", "#82b8e0", "#cfa3d8", "#74cfb4"],
		},
	},
	ember: {
		name: "Ember",
		light: {
			canvas: "#fdf6e7",
			text: "#3d2a18",
			accent: "#b5480f",
			hues: ["#b8321f", "#5f7012", "#946000", "#32659a", "#a03d68", "#2b7266"],
		},
		dark: {
			canvas: "#17100a",
			text: "#f4e3cd",
			accent: "#ffab40",
			hues: ["#ff7a59", "#b5c95a", "#ffc857", "#8fb3d9", "#e79ab0", "#8cc9b0"],
		},
	},
	clay: {
		name: "Clay",
		light: {
			canvas: "#f9f5f0",
			text: "#33302c",
			accent: "#b04a2f",
			hues: ["#b3372d", "#566f2f", "#8a5f12", "#3c6690", "#8a4a78", "#2c7069"],
		},
		dark: {
			canvas: "#1c1917",
			text: "#ebe4dd",
			accent: "#e0795a",
			hues: ["#ee7f6d", "#a3b982", "#dcb36a", "#93afd0", "#c79dbd", "#87bdb4"],
		},
	},
	rose: {
		name: "Rose",
		light: {
			canvas: "#fdf3f7",
			text: "#431a30",
			accent: "#c02a70",
			hues: ["#bf2a3c", "#1f7450", "#8f5a0a", "#2f5fbd", "#a32e93", "#177080"],
		},
		dark: {
			canvas: "#1b0f18",
			text: "#f5e1ec",
			accent: "#ff7eb6",
			hues: ["#ff7d8a", "#86d6a5", "#f3c983", "#8fb8ff", "#f29ae0", "#7fd6dc"],
		},
	},
	dusk: {
		name: "Dusk",
		light: {
			canvas: "#f6f4fe",
			text: "#272149",
			accent: "#6540d6",
			hues: ["#c02b4a", "#14734f", "#875b00", "#2c5bd0", "#8434c4", "#0c6d8a"],
		},
		dark: {
			canvas: "#131129",
			text: "#e5e3fa",
			accent: "#a48bff",
			hues: ["#ff8098", "#7fe0b0", "#f7cf85", "#82aaff", "#c69bff", "#7ad9f5"],
		},
	},
	slate: {
		name: "Slate",
		light: {
			canvas: "#f1f5f8",
			text: "#253241",
			accent: "#2d6396",
			hues: ["#b03542", "#3c7036", "#80600f", "#2d6396", "#7f4b94", "#1c6f7c"],
		},
		dark: {
			canvas: "#1a212b",
			text: "#dde5ee",
			accent: "#88b9e6",
			hues: ["#e98a92", "#a3c995", "#e8cb8b", "#86b4e8", "#bf9fd0", "#8accd6"],
		},
	},
} as const satisfies Readonly<Record<string, Palette>>;

export type PaletteId = keyof typeof PALETTES;

export const PALETTE_IDS = Object.keys(PALETTES) as readonly PaletteId[];
