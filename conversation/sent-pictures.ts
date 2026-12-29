// Which pictures a message was sent with, out of its entry in the conversation's record: a stored value, checked and never
// trusted. The same ones Pi shows as "Upload › name" with a viewer: a file in a session's uploads folder.

import { pathParts } from "@earendil-works/pi-roam/v1";
import { inputMentions } from "@earendil-works/pi-roam/v1/harness";

/** A picture sent: where it is, and the name its sender gave it. */
export type Sent = { readonly machine: string; readonly path: string; readonly label: string };

const FILE = "pi.files.file";
/** What Pi's viewer opens (its files/file-type.ts). */
const PICTURE = /\.(png|jpe?g|gif|webp|avif|bmp|ico)$/i;

export const pictureName = (name: string) => PICTURE.test(name);

export function picturesOf(entry: unknown): readonly Sent[] {
	return inputMentions(entry as Parameters<typeof inputMentions>[0]).flatMap((mention) => pictureOf(mention) ?? []);
}

/** The picture a mention stands for, if it is one uploaded. */
export function pictureOf(mention: {
	readonly type: string;
	readonly subject: unknown;
	readonly label: string;
}): Sent | undefined {
	const { machine, path } = (mention.subject ?? {}) as { readonly machine?: unknown; readonly path?: unknown };
	if (mention.type !== FILE || typeof machine !== "string" || typeof path !== "string") return undefined;
	return PICTURE.test(path) && isUpload(path) ? { machine, path, label: mention.label } : undefined;
}

/** The pictures of messages taken back into a composer, by the chip made for each: a chip says only its name. */
const drafted = new Map<string, Sent>();
const DRAFTED = 200;

export function keepDrafted(chip: string, sent: Sent): void {
	drafted.set(chip, sent);
	const oldest = drafted.size > DRAFTED ? drafted.keys().next().value : undefined;
	if (oldest !== undefined) drafted.delete(oldest);
}

export const draftedPicture = (chip: string): Sent | undefined => drafted.get(chip);

/** Whether `path` is right in `Pi/uploads/<place>`, as Pi tells an upload from a file named (its files/file-chip.tsx). */
function isUpload(path: string): boolean {
	const names = pathParts(path)?.names ?? [];
	return /^pi$/i.test(names.at(-4) ?? "") && names.at(-3) === "uploads";
}
