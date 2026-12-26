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
	return inputMentions(entry as Parameters<typeof inputMentions>[0]).flatMap(({ type, subject, label }) => {
		const { machine, path } = (subject ?? {}) as { readonly machine?: unknown; readonly path?: unknown };
		if (type !== FILE || typeof machine !== "string" || typeof path !== "string") return [];
		return PICTURE.test(path) && isUpload(path) ? [{ machine, path, label }] : [];
	});
}

/** Whether `path` is right in `Pi/uploads/<place>`, as Pi tells an upload from a file named (its files/file-chip.tsx). */
function isUpload(path: string): boolean {
	const names = pathParts(path)?.names ?? [];
	return /^pi$/i.test(names.at(-4) ?? "") && names.at(-3) === "uploads";
}
