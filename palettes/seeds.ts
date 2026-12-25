// The theme's palettes by the few colours each is made of. palettes/derive.ts works the rest out and `npm run palettes`
// writes it down (styles/palettes.css, palettes/terminal-table.ts): change a colour here, then run that.
// Ink, the palette the theme starts with, is written by hand in styles/theme.css and terminal/terminal-palette.ts.

/** The colours of code and terminals: red, green, yellow, blue, magenta, cyan. */
export type Hues = readonly [red: string, green: string, yellow: string, blue: string, magenta: string, cyan: string];

export type Seed = {
	/** Its own name in this scheme, where its author gave it one ("Alucard" is Dracula's light). */
	readonly name?: string;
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
	// Well-known ones, by the colours their authors publish (palettes-LICENSE.txt).
	dracula: {
		name: "Dracula",
		light: {
			name: "Alucard",
			canvas: "#fffbeb",
			text: "#1f1f1f",
			accent: "#644ac9",
			hues: ["#cb3a2a", "#14710a", "#846e15", "#644ac9", "#a3144d", "#036a96"],
		},
		dark: {
			canvas: "#282a36",
			text: "#f8f8f2",
			accent: "#bd93f9",
			hues: ["#ff5555", "#50fa7b", "#f1fa8c", "#bd93f9", "#ff79c6", "#8be9fd"],
		},
	},
	catppuccin: {
		name: "Catppuccin",
		light: {
			name: "Catppuccin Latte",
			canvas: "#eff1f5",
			text: "#4c4f69",
			accent: "#8839ef",
			hues: ["#d20f39", "#40a02b", "#df8e1d", "#1e66f5", "#8839ef", "#179299"],
		},
		dark: {
			name: "Catppuccin Mocha",
			canvas: "#1e1e2e",
			text: "#cdd6f4",
			accent: "#cba6f7",
			hues: ["#f38ba8", "#a6e3a1", "#f9e2af", "#89b4fa", "#cba6f7", "#94e2d5"],
		},
	},
	tokyonight: {
		name: "Tokyo Night",
		light: {
			name: "Tokyo Night Day",
			canvas: "#e1e2e7",
			text: "#3760bf",
			accent: "#2e7de9",
			hues: ["#f52a65", "#587539", "#8c6c3e", "#2e7de9", "#9854f1", "#007197"],
		},
		dark: {
			canvas: "#1a1b26",
			text: "#c0caf5",
			accent: "#7aa2f7",
			hues: ["#f7768e", "#9ece6a", "#e0af68", "#7aa2f7", "#bb9af7", "#7dcfff"],
		},
	},
	gruvbox: {
		name: "Gruvbox",
		light: {
			canvas: "#fbf1c7",
			text: "#3c3836",
			accent: "#af3a03",
			hues: ["#9d0006", "#79740e", "#b57614", "#076678", "#8f3f71", "#427b58"],
		},
		dark: {
			canvas: "#282828",
			text: "#ebdbb2",
			accent: "#fe8019",
			hues: ["#fb4934", "#b8bb26", "#fabd2f", "#83a598", "#d3869b", "#8ec07c"],
		},
	},
	nord: {
		name: "Nord",
		light: {
			canvas: "#eceff4",
			text: "#2e3440",
			accent: "#5e81ac",
			hues: ["#bf616a", "#a3be8c", "#ebcb8b", "#5e81ac", "#b48ead", "#8fbcbb"],
		},
		dark: {
			canvas: "#2e3440",
			text: "#d8dee9",
			accent: "#88c0d0",
			hues: ["#bf616a", "#a3be8c", "#ebcb8b", "#81a1c1", "#b48ead", "#88c0d0"],
		},
	},
	solarized: {
		name: "Solarized",
		light: {
			canvas: "#fdf6e3",
			text: "#657b83",
			accent: "#268bd2",
			hues: ["#dc322f", "#859900", "#b58900", "#268bd2", "#d33682", "#2aa198"],
		},
		dark: {
			canvas: "#002b36",
			text: "#839496",
			accent: "#268bd2",
			hues: ["#dc322f", "#859900", "#b58900", "#268bd2", "#d33682", "#2aa198"],
		},
	},
	one: {
		name: "One",
		light: {
			name: "One Light",
			canvas: "#fafafa",
			text: "#383a42",
			accent: "#4078f2",
			hues: ["#e45649", "#50a14f", "#cb7701", "#4078f2", "#a626a4", "#0184bc"],
		},
		dark: {
			name: "One Dark",
			canvas: "#282c34",
			text: "#abb2bf",
			accent: "#528bff",
			hues: ["#e06c75", "#98c379", "#e5c07b", "#61afef", "#c678dd", "#56b6c2"],
		},
	},
	rosepine: {
		name: "Rosé Pine",
		light: {
			name: "Rosé Pine Dawn",
			canvas: "#faf4ed",
			text: "#464261",
			accent: "#907aa9",
			hues: ["#b4637a", "#286983", "#ea9d34", "#56949f", "#907aa9", "#d7827e"],
		},
		dark: {
			canvas: "#191724",
			text: "#e0def4",
			accent: "#c4a7e7",
			hues: ["#eb6f92", "#31748f", "#f6c177", "#9ccfd8", "#c4a7e7", "#ebbcba"],
		},
	},
	everforest: {
		name: "Everforest",
		light: {
			canvas: "#fffbef",
			text: "#5c6a72",
			accent: "#8da101",
			hues: ["#f85552", "#8da101", "#dfa000", "#3a94c5", "#df69ba", "#35a77c"],
		},
		dark: {
			canvas: "#2d353b",
			text: "#d3c6aa",
			accent: "#a7c080",
			hues: ["#e67e80", "#a7c080", "#dbbc7f", "#7fbbb3", "#d699b6", "#83c092"],
		},
	},
	kanagawa: {
		name: "Kanagawa",
		light: {
			name: "Kanagawa Lotus",
			canvas: "#f2ecbc",
			text: "#545464",
			accent: "#4d699b",
			hues: ["#c84053", "#6f894e", "#77713f", "#4d699b", "#624c83", "#597b75"],
		},
		dark: {
			name: "Kanagawa Wave",
			canvas: "#1f1f28",
			text: "#dcd7ba",
			accent: "#7e9cd8",
			hues: ["#e46876", "#98bb6c", "#e6c384", "#7e9cd8", "#957fb8", "#7aa89f"],
		},
	},
	ayu: {
		name: "Ayu",
		light: {
			canvas: "#f8f9fa",
			text: "#5c6166",
			accent: "#f29718",
			hues: ["#f07171", "#86b300", "#eba400", "#22a4e6", "#a37acc", "#4cbf99"],
		},
		dark: {
			canvas: "#0d1017",
			text: "#bebcb5",
			accent: "#e6b450",
			hues: ["#f07178", "#aad94c", "#ffb454", "#59c2ff", "#d2a6ff", "#95e6cb"],
		},
	},
	github: {
		name: "GitHub",
		light: {
			canvas: "#ffffff",
			text: "#1f2328",
			accent: "#0969da",
			hues: ["#cf222e", "#116329", "#4d2d00", "#0969da", "#8250df", "#1b7c83"],
		},
		dark: {
			canvas: "#0d1117",
			text: "#f0f6fc",
			accent: "#2f81f7",
			hues: ["#ff7b72", "#3fb950", "#d29922", "#58a6ff", "#be8fff", "#39c5cf"],
		},
	},
	nightowl: {
		name: "Night Owl",
		light: {
			name: "Light Owl",
			canvas: "#fbfbfb",
			text: "#403f53",
			accent: "#2aa298",
			hues: ["#de3d3b", "#08916a", "#e0af02", "#288ed7", "#d6438a", "#2aa298"],
		},
		dark: {
			canvas: "#011627",
			text: "#d6deeb",
			accent: "#7e57c2",
			hues: ["#ef5350", "#22da6e", "#c5e478", "#82aaff", "#c792ea", "#21c7a8"],
		},
	},
} as const satisfies Readonly<Record<string, Palette>>;

export type PaletteId = keyof typeof PALETTES;

export const PALETTE_IDS = Object.keys(PALETTES) as readonly PaletteId[];

/** What a palette is called in one of its schemes. */
export function nameOf(id: PaletteId, scheme: Scheme): string {
	const palette: Palette = PALETTES[id];
	return palette[scheme].name ?? palette.name;
}
