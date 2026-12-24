// What a person may choose for the size of type, and for code and terminals. Each choice follows them to every browser they sign in on.

import { oneOf } from "@earendil-works/pi-roam/v1";
import { themePlugin } from "../plugin.ts";

/** The fonts offered, by the name a computer knows them by; only JetBrains Mono comes with the theme. */
export const CODE_FONTS = {
	"SF Mono": '"SF Mono"',
	"JetBrains Mono": '"JetBrains Mono Variable"',
	"Cascadia Code": '"Cascadia Code"',
	Consolas: "Consolas",
	Menlo: "Menlo",
} as const;

export type CodeFontName = keyof typeof CODE_FONTS;

/** In pixels at the browser's normal text size. */
export const TERMINAL_SIZES = [11, 12, 13, 14, 15, 16] as const;

export type TerminalSizeValue = (typeof TERMINAL_SIZES)[number];

export const CodeFont = themePlugin.preference<CodeFontName>("code-font", {
	version: 1,
	schema: oneOf("SF Mono", "JetBrains Mono", "Cascadia Code", "Consolas", "Menlo"),
	default: "SF Mono",
});

export const TerminalSize = themePlugin.preference<TerminalSizeValue>("terminal-size", {
	version: 1,
	schema: oneOf(11, 12, 13, 14, 15, 16),
	default: 12,
});

/** The page's words, in pixels; everything else keeps its proportion to them. */
export const TEXT_SIZES = [12, 13, 14, 15, 16, 17, 18] as const;

/** What the theme is drawn at. */
export const TEXT_SIZE = 14;

export type TextSizeValue = (typeof TEXT_SIZES)[number];

export const TextSize = themePlugin.preference<TextSizeValue>("text-size", {
	version: 1,
	schema: oneOf(12, 13, 14, 15, 16, 17, 18),
	default: TEXT_SIZE,
});

export const CodeSize = themePlugin.preference<TerminalSizeValue>("code-size", {
	version: 1,
	schema: oneOf(11, 12, 13, 14, 15, 16),
	default: 13,
});
