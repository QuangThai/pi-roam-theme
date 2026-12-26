// The terminal's colours, worked out without a page (terminal-colors.ts puts them on it): the theme's 16 ANSI colours for
// those Pi derives from the page's text and canvas, and enough contrast for any text, whatever colours a program or a
// shell's prompt picks.

import { TERMINALS } from "../palettes/terminal-table.ts";

export type Rgb = readonly [red: number, green: number, blue: number];

/**
 * Black, red, green, yellow, blue, magenta, cyan, white, then the same bright. `pi`: what Pi draws on this theme's canvas
 * (test/terminal-palette.test.mjs computes them with Pi's own code). On light, white and bright white stay near the
 * canvas, for the programs that fill with them; as text they are made readable like any other.
 */
export const PALETTES = {
	dark: {
		pi: "414649 ec6067 52a97c bd8c10 529fc5 9a86d3 46a5ad a1a9ad 6f787e ea8788 6ebb91 d39e28 71b1d2 ab9dd8 63b7be dadcdd",
		ours: "3f3f46 ff7b7b 5fd38d f0c060 7cb0ff c9a2ff 5fd4dc c4c4c8 85858f ffa3a3 8be8b0 ffd98a a8caff dcc4ff 93e8ee fafafa",
	},
	light: {
		pi: "4e5458 eb4655 469f72 b18206 4495bb 917acf 3a9ba2 a2aaae 828c92 d22740 37875f 976e00 337fa2 7d61be 2b848a e8e9ea",
		ours: "18181b b42318 04714f 8a5300 2453d6 8132c2 0b6b78 d6d6db 6a6a73 93190f 035c40 6f4300 1d3fae 6a24a3 08555f f3f3f5",
	},
} as const;

/** WCAG AA for text. */
export const READABLE = 4.5;

const DARK_INK: Rgb = [24, 24, 27];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];

const channels = (hex: string): Rgb => {
	const value = Number.parseInt(hex, 16);
	return [value >> 16, (value >> 8) & 255, value & 255];
};

export const css = ([red, green, blue]: Rgb): string => `rgb(${red}, ${green}, ${blue})`;

/** `rgb(…)` or `#rrggbb` as channels; `undefined` for anything else (a gradient, a colour with alpha). */
export function parse(color: string): Rgb | undefined {
	const hex = /^#([\da-f]{6})$/i.exec(color.trim());
	if (hex !== null) return channels(hex[1] ?? "");
	const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color.trim());
	return rgb === null ? undefined : [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
}

// Most pages never show a terminal. Expand only the ANSI tables used by a screen.
function lazyMap({ pi, ours }: { readonly pi: string; readonly ours: string }) {
	let table: ReadonlyMap<string, string> | undefined;
	return () => {
		if (table) return table;
		const to = ours.split(" ");
		table = new Map(pi.split(" ").map((hex, at) => [css(channels(hex)), css(channels(to[at] ?? hex))]));
		return table;
	};
}
const LIGHT = lazyMap(PALETTES.light);
const DARK = lazyMap(PALETTES.dark);
/** The palettes a person may choose instead, by their canvas. */
const OTHERS = new Map(TERMINALS.map((terminal) => [css(channels(terminal.canvas.slice(1))), lazyMap(terminal)]));

/**
 * `value` (a colour, or the layers a block element is drawn with, whose colours stay as Pi wrote them: `#rrggbb`) with
 * Pi's ANSI colours as the theme's.
 */
export function themed(value: string, background: Rgb): string {
	const palette = (OTHERS.get(css(background)) ?? (luminance(background) < 0.18 ? DARK : LIGHT))();
	return value.replace(/rgb\(\d+, \d+, \d+\)|#[\da-f]{6}\b/gi, (color) => {
		const channelsOf = parse(color);
		return (channelsOf === undefined ? undefined : palette.get(css(channelsOf))) ?? color;
	});
}

function luminance([red, green, blue]: Rgb): number {
	const linear = (channel: number) => {
		const part = channel / 255;
		return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
}

export function contrast(one: Rgb, other: Rgb): number {
	const [a, b] = [luminance(one), luminance(other)];
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/**
 * `ink` as it can be read on `ground`: itself where it can, else moved toward white or black, the way it already goes,
 * just far enough. White on a light fill has no further to go: it turns to the theme's dark ink (and black on a dark
 * one to white).
 */
export function readable(ink: Rgb, ground: Rgb): Rgb {
	if (contrast(ink, ground) >= READABLE) return ink;
	const lighter = luminance(ink) > luminance(ground);
	const end = lighter ? WHITE : BLACK;
	if (contrast(end, ground) < READABLE) return lighter ? darkInkOn(ground) : WHITE;
	for (let step = 1; step < 20; step++) {
		const moved = ink.map((channel, at) => Math.round(channel + (((end[at] ?? 0) - channel) * step) / 20));
		const candidate: Rgb = [moved[0] ?? 0, moved[1] ?? 0, moved[2] ?? 0];
		if (contrast(candidate, ground) >= READABLE) return candidate;
	}
	return end;
}

const darkInkOn = (ground: Rgb): Rgb => (contrast(DARK_INK, ground) >= READABLE ? DARK_INK : BLACK);
