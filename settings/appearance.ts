import { int, oneOf } from "@earendil-works/pi-roam/v1";
import { themePlugin } from "../plugin.ts";

export const widths = ["comfortable", "wide", "full"] as const;
export type Width = (typeof widths)[number];
export const ChatWidth = themePlugin.preference<Width>("chat-width", {
	version: 1,
	schema: oneOf(...widths),
	default: "comfortable",
});
export const PreviewWidth = themePlugin.preference<Width>("preview-width", {
	version: 1,
	schema: oneOf(...widths),
	default: "comfortable",
});
export const ranges = {
	contrast: { min: 80, max: 140, initial: 100 },
	glass: { min: 40, max: 100, initial: 50 },
} as const;
export type Level = keyof typeof ranges;

export function percent(text: string, kind: Level) {
	const digits = text.trim().replace(/%$/, "").trim();
	if (!/^[0-9]{1,3}$/.test(digits)) return undefined;
	const n = Number(digits);
	const { min, max } = ranges[kind];
	return n >= min && n <= max ? n : undefined;
}

export const Contrast = themePlugin.preference<number>("contrast", {
	version: 1,
	schema: int({ min: ranges.contrast.min, max: ranges.contrast.max }),
	default: ranges.contrast.initial,
});
export const Glass = themePlugin.preference<number>("glass-opacity", {
	version: 1,
	schema: int({ min: ranges.glass.min, max: ranges.glass.max }),
	default: ranges.glass.initial,
});
export function dimensions(chat: Width, preview: Width) {
	const size = { comfortable: "46rem", wide: "68rem", full: "100%" };
	return { chat: size[chat], preview: widths.indexOf(preview) > widths.indexOf(chat) ? size[preview] : size[chat] };
}
