// The reader's own last message out of a conversation's newest entries, as it was sent: to send it once more after its
// answer failed (failure-ways.tsx). And all they said, for ↑ in the composer (recall.tsx).

import { drawnInput, inputAuthor, inputMentions, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { EntriesQuery, SendPart } from "@earendil-works/pi-roam/v1/sessions";

export type Entry = {
	readonly id: NonNullable<EntriesQuery["maxEntry"]>;
	readonly kind: string;
	readonly data?: unknown;
	readonly model?: readonly unknown[] | undefined;
};

/**
 * What `person` said last in `entries` (the newest first), its mentions with it; `undefined` where the newest input is
 * someone else's, a plugin's, or not among them.
 */
export function lastSaid(entries: readonly Omit<Entry, "id">[], person: string): readonly SendPart[] | undefined {
	const entry = entries.find((one) => inputAuthor(one) !== undefined);
	return entry && saidIn(entry, person);
}

/** All `person` said in `entries`, in their order, as a composer takes it: each mention a chip. */
export function everSaid(entries: readonly Omit<Entry, "id">[], person: string): Said[] {
	return entries.flatMap((entry) => {
		const parts = saidIn(entry, person);
		return parts
			? [parts.map((part) => (typeof part === "string" ? part : { ...part, id: crypto.randomUUID() }))]
			: [];
	});
}

type Said = (string | (Exclude<SendPart, string> & { readonly id: string }))[];

/** What `person` said in `entry`; `undefined` for an entry of anyone else's, or no message. */
function saidIn(entry: Omit<Entry, "id">, person: string): readonly SendPart[] | undefined {
	const author = inputAuthor(entry);
	if (author?.kind !== "person" || author.person !== person) return undefined;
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
