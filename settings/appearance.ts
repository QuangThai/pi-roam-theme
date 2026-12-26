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
export const Contrast = themePlugin.preference<number>("contrast", {
	version: 1,
	schema: int({ min: 80, max: 140 }),
	default: 100,
});
export const Glass = themePlugin.preference<number>("glass-opacity", {
	version: 1,
	schema: int({ min: 40, max: 100 }),
	default: 50,
});
export function dimensions(chat: Width, preview: Width) {
	const size = { comfortable: "46rem", wide: "68rem", full: "100%" };
	return { chat: size[chat], preview: widths.indexOf(preview) > widths.indexOf(chat) ? size[preview] : size[chat] };
}
