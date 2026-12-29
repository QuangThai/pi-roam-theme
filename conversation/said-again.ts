// The reader's own last message out of a conversation's newest entries, as it was sent: to send it once more after its
// answer failed (failure-ways.tsx). And all they said, for ↑ in the composer (recall.tsx).

import type { JsonValue } from "@earendil-works/pi-roam/v1";
import { drawnInput, inputAuthor, inputMentions, saidParts } from "@earendil-works/pi-roam/v1/harness";
import type { EntriesQuery, SendPart } from "@earendil-works/pi-roam/v1/sessions";
import type { ComposerSegment } from "@earendil-works/pi-roam/v1/web/transcript";
import { keepDrafted, pictureOf } from "./sent-pictures.ts";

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
export function everSaid(entries: readonly Omit<Entry, "id">[], person: string): ComposerSegment[][] {
	return entries.flatMap((entry) => {
		const parts = saidIn(entry, person);
		return parts
			? [
					parts.map((part) => {
						if (typeof part === "string") return part;
						const id = crypto.randomUUID();
						const picture = pictureOf(part);
						if (picture) keepDrafted(id, picture);
						return { ...part, subject: part.subject as JsonValue, id };
					}),
				]
			: [];
	});
}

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

/** Both recall and retry see ascending entries within each descending page.
 * A long run can have hundreds of tool entries since the last human input.
 */
type ReadPage = (query: EntriesQuery) => Promise<{ items: readonly unknown[]; more: boolean }>;
async function* history(read: ReadPage) {
	let before: Entry["id"] | undefined;
	for (let page = 0; page < 5; page++) {
		const { items, more } = await read({
			order: "descending",
			limit: 100,
			...(before === undefined ? {} : { maxEntry: before }),
		});
		const entries = items as readonly Entry[];
		yield entries;
		const first = entries[0]?.id;
		if (!more || first === undefined || first <= 1 || (before !== undefined && first > before)) return;
		before = (first - 1) as Entry["id"];
	}
}

export async function retryInput(read: ReadPage, person: string) {
	for await (const entries of history(read)) {
		// Stop even if the newest input cannot be repeated. Never send an earlier one instead.
		const newest = entries.findLast((entry) => inputAuthor(entry) !== undefined);
		if (newest) return saidIn(newest, person);
	}
	return undefined;
}

export async function recallInputs(read: ReadPage, person: string) {
	let inputs: ComposerSegment[][] = [];
	for await (const entries of history(read)) {
		inputs = [...everSaid(entries, person), ...inputs];
		if (inputs.length >= 20) break;
	}
	return inputs;
}
