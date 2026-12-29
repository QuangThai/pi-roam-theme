// A whole palette (styles/theme.css's --th-* colours, and a terminal's 16) from its seed: steps of lightness in OKLCH at
// the seed's own hue, and every text moved just far enough to be read (WCAG AA, 4.5:1) on each ground it is drawn on.
// Run by scripts/palettes.mjs and the tests, never on the page.

import { contrast, READABLE, type Rgb } from "../terminal/terminal-palette.ts";
import type { Scheme, Seed } from "./seeds.ts";

type Lch = { readonly l: number; readonly c: number; readonly h: number };

const rgbOf = (hex: string): Rgb => {
	const value = Number.parseInt(hex.slice(1), 16);
	return [value >> 16, (value >> 8) & 255, value & 255];
};
const hexOf = (rgb: readonly number[]): string =>
	`#${rgb.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")}`;

const toLinear = (part: number) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4);
const fromLinear = (part: number) => (part <= 0.0031308 ? part * 12.92 : 1.055 * part ** (1 / 2.4) - 0.055);

function lchOf(hex: string): Lch {
	const [red, green, blue] = rgbOf(hex);
	const [r, g, b] = [toLinear(red / 255), toLinear(green / 255), toLinear(blue / 255)];
	const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
	const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
	const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
	const l = 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short;
	const a = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
	const bb = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;
	return { l, c: Math.hypot(a, bb), h: Math.atan2(bb, a) };
}

/** The colour as the screen has it: one it hasn't, with less chroma at the same lightness and hue. */
function hexAt({ l, c, h }: Lch): string {
	const lightness = Math.min(1, Math.max(0, l));
	for (let chroma = c; ; chroma -= 0.002) {
		const a = Math.max(0, chroma) * Math.cos(h);
		const b = Math.max(0, chroma) * Math.sin(h);
		const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
		const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
		const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
		const linear = [
			4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
			-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
			-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
		];
		if (chroma > 0 && linear.some((part) => part < -0.0005 || part > 1.0005)) continue;
		return hexOf(linear.map((part) => 255 * Math.min(1, Math.max(0, fromLinear(Math.max(0, part))))));
	}
}

const mix = (one: string, other: string, share: number): string => {
	const to = rgbOf(other);
	return hexOf(rgbOf(one).map((part, at) => part + ((to[at] ?? 0) - part) * share));
};

const worst = (ink: string, grounds: readonly string[]) =>
	Math.min(...grounds.map((ground) => contrast(rgbOf(ink), rgbOf(ground))));

/** `share` of the way from `one` to `other`, as CSS mixes them `in oklab`. */
function mixInOklab(one: string, other: string, share: number): string {
	const [from, to] = [lchOf(one), lchOf(other)];
	const at = (part: (of: Lch) => number) => part(from) + (part(to) - part(from)) * share;
	const [a, b] = [at(({ c, h }) => c * Math.cos(h)), at(({ c, h }) => c * Math.sin(h))];
	return hexAt({ l: at(({ l }) => l), c: Math.hypot(a, b), h: Math.atan2(b, a) });
}

/** What Pi writes a row's time in, on the sidebar: its secondary text with 12% of the canvas (coding's rail.module.css). */
export const dimmed = (muted: string, canvas: string): string => mixInOklab(muted, canvas, 0.12);

/** `ink`, moved away from the grounds in lightness until it stands `ratio` from each of them. */
function readableOn(ink: string, grounds: readonly string[], scheme: Scheme, ratio = READABLE): string {
	const from = lchOf(ink);
	let read = ink;
	for (let l = from.l; worst(read, grounds) < ratio && l > 0 && l < 1; l += scheme === "dark" ? 0.004 : -0.004)
		read = hexAt({ ...from, l });
	return read;
}

const rgbWith = (hex: string, alpha: number) => `rgb(${rgbOf(hex).join(" ")} / ${alpha})`;

// Budget for the Contrast slider. Prose already mixes in 8% canvas; allow for
// that and for browser channel rounding. Compute once when writing the CSS.
function fadeLimit(text: string, canvas: string, surface: string, grounds: readonly string[]) {
	for (let percent = 20; percent > 0; percent--) {
		const ink = mix(text, canvas, percent / 100);
		if (
			worst(ink, grounds) >= READABLE + 0.05 &&
			worst(mixInOklab(ink, canvas, 0.08), [canvas, surface]) >= READABLE + 0.05
		)
			return `${percent}%`;
	}
	return "0%";
}

/** Every --th-* colour of a palette, in the order theme.css names them. */
export function paletteOf(seed: Seed, scheme: Scheme): Readonly<Record<string, string>> {
	const dark = scheme === "dark";
	const { canvas } = seed;
	const ground = lchOf(canvas);
	const step = (by: number, chroma = 1) => hexAt({ ...ground, l: ground.l + by, c: ground.c * chroma });
	const steps = dark
		? { surface: 0.03, rail: 0.016, soft: 0.05, hover: 0.075, press: 0.105, open: 0.085, openEdge: 0.155 }
		: { surface: 0.014, rail: -0.014, soft: -0.026, hover: -0.05, press: -0.06, open: 0.014, openEdge: -0.12 };
	const surface = dark ? step(steps.surface) : step(steps.surface, 0.5);
	const rail = step(steps.rail, dark ? 1 : 1.2);
	const soft = step(steps.soft, 1.2);
	const softHover = step(steps.hover, 1.3);
	const softPress = step(steps.press, 1.3);
	const open = dark ? step(steps.open, 1.3) : surface;
	const grounds = [canvas, surface, rail, soft, softHover, open];
	const read = (ink: string, more: readonly string[] = []) => readableOn(ink, [...grounds, ...more], scheme);
	const text = read(seed.text);
	/** Quiet text, readable too where Pi dims it further, as a row's time in the sidebar. */
	const quiet = (ink: string) => {
		const from = lchOf(read(ink));
		let l = from.l;
		while (worst(dimmed(hexAt({ ...from, l }), canvas), [canvas, rail]) < READABLE && l > 0 && l < 1)
			l += dark ? 0.004 : -0.004;
		return l === from.l ? read(ink) : hexAt({ ...from, l });
	};
	/** A colour's quiet fill, and the colour as text on it. */
	const tone = (ink: string) => {
		// At its own hue: mixed into a coloured canvas, a red on blue comes out grey.
		const { h } = lchOf(ink);
		const fill = hexAt(dark ? { l: ground.l + 0.075, c: 0.05, h } : { l: ground.l - 0.022, c: 0.03, h });
		return { fill, ink: read(ink, [fill]) };
	};
	const [red, green, yellow, blue, magenta, cyan] = seed.hues;
	const [negative, positive, warning] = [tone(red), tone(green), tone(yellow)];
	const information = tone(seed.accent);

	// What is written on a filled button: white, or in the dark on a bright accent the canvas's own dark. On light an
	// accent too bright for white is deepened instead.
	const onAccent = !dark || worst("#ffffff", [seed.accent]) >= READABLE ? "#ffffff" : hexAt({ ...ground, l: 0.17 });
	const lit = onAccent !== "#ffffff";
	/** A fill its words can be read on, on every fill alike. */
	const fill = (color: string) => readableOn(color, [onAccent], lit ? "dark" : "light", 4.8);
	const accent = fill(seed.accent);
	const shaded = (by: number) => {
		const from = lchOf(accent);
		return hexAt({ ...from, l: from.l + (lit ? by : -by) });
	};
	return {
		canvas,
		surface,
		rail,
		text,
		"fade-limit": fadeLimit(text, canvas, surface, grounds),
		name: read(mix(text, canvas, 0.24)),
		muted: quiet(mix(text, canvas, 0.36)),
		edge: step(dark ? 0.075 : -0.065, 1.4),
		strong: step(dark ? 0.13 : -0.115, 1.5),
		open,
		"open-edge": step(steps.openEdge, 1.5),
		soft,
		"soft-hover": softHover,
		"soft-press": softPress,
		hover: rgbWith(text, dark ? 0.07 : 0.055),
		press: rgbWith(text, dark ? 0.11 : 0.095),
		inverse: text,
		"inverse-hover": readableOn(mix(text, canvas, 0.12), [canvas], scheme),
		"inverse-text": canvas,
		switch: readableOn(mix(text, canvas, 0.5), [canvas, surface], scheme, 3.1),
		accent,
		"accent-hover": shaded(0.035),
		"accent-press": shaded(0.07),
		"on-accent": onAccent,
		shade: lit ? "#ffffff" : "#000000",
		link: information.ink,
		red: negative.ink,
		"red-fill": fill(red),
		"red-soft": negative.fill,
		amber: warning.ink,
		"amber-fill": fill(yellow),
		"amber-soft": warning.fill,
		green: positive.ink,
		"green-fill": fill(green),
		"green-soft": positive.fill,
		"blue-soft": information.fill,
		"code-comment": read(mix(text, canvas, 0.42)),
		"code-function": read(blue),
		"code-keyword": read(magenta),
		"code-number": read(yellow),
		"code-punctuation": read(mix(text, canvas, 0.36)),
		"code-string": read(green),
		"code-type": read(cyan),
		"code-variable": read(mix(red, text, 0.35)),
		popup: dark ? "0 12px 32px rgb(0 0 0 / 0.5)" : `0 8px 28px ${rgbWith(text, 0.14)}`,
	};
}

/**
 * A terminal's 16 colours, as terminal-palette.ts names them: the seed's six, a step brighter for the bright ones (deeper
 * on light), between the palette's own greys.
 */
export function terminalOf(seed: Seed, scheme: Scheme): string {
	const dark = scheme === "dark";
	const own = paletteOf(seed, scheme);
	const plain = seed.hues.map((hue) => readableOn(hue, [seed.canvas], scheme, 4.6));
	const bright = plain.map((hue) => {
		const from = lchOf(hue);
		return hexAt({ ...from, l: from.l + (dark ? 0.07 : -0.08) });
	});
	const [black, white, brightBlack, brightWhite] = dark
		? [own["open-edge"], own.name, own.muted, mix(own.text ?? seed.text, "#ffffff", 0.5)]
		: [own.text, own.strong, own.muted, own.soft];
	return [black, ...plain, white, brightBlack, ...bright, brightWhite].map((hex) => (hex ?? "").slice(1)).join(" ");
}
