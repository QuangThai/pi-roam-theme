// The reader's own last message out of a conversation's newest entries, as it was sent: to send it once more after its
// answer failed (failure-ways.tsx).

import { drawnInput, inputAuthor, inputMentions, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { SendPart } from "@earendil-works/pi-roam/v1/sessions";

type Stored = {
	readonly kind: string;
	readonly data?: unknown;
	readonly model?: readonly unknown[] | undefined;
};

/**
 * What `person` said last in `entries` (the newest first), its mentions with it; `undefined` where the newest input is
 * someone else's, a plugin's, or not among them.
 */
export function lastSaid(entries: readonly Stored[], person: string): readonly SendPart[] | undefined {
	const entry = entries.find((one) => inputAuthor(one) !== undefined);
	const author = inputAuthor(entry);
	if (entry === undefined || author?.kind !== "person" || author.person !== person) return undefined;
	if (drawnInput(entry) !== undefined) return undefined;
	const { content } = (entry.model?.[0] ?? {}) as { readonly content?: unknown };
	if (!Array.isArray(content)) return undefined;
	const said = saidParts(content as readonly { readonly type?: unknown; readonly text?: unknown }[], entry)
		.flatMap((part) => (part.type === "text" && typeof part.text === "string" ? [part.text] : []))
		.join("\n\n");
	const parts: SendPart[] = [];
	let from = 0;
	for (const { type, subject, label, at, end } of inputMentions(entry)) {
		if (at < from || said.slice(at, end) !== `@${label}`) continue;
		if (at > from) parts.push(said.slice(from, at));
		parts.push({ kind: "mention", type, subject, label });
		from = end;
	}
	if (from < said.length) parts.push(said.slice(from));
	return said.trim() === "" ? undefined : parts;
}
