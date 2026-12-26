// A conversation's newest entries, asked of Pi once and shared by every answer on the page: older ones only as far back
// as an answer shown needs.

import type { Context } from "@earendil-works/pi-roam/v1";
import type { EntriesPage, EntriesQuery } from "@earendil-works/pi-roam/v1/sessions";
import { answerKey, answerTime, type Entry, entryTime, turnBefore } from "./turn-files.ts";

/** What of a conversation's feed this reads. */
export type EntriesReader = { entries(query: EntriesQuery, context: Context): Promise<EntriesPage> };

const PAGE = 60;
/** The most pages one answer asks for: a longer turn shows no card. */
const PAGES = 8;

export class TurnHistory {
	readonly #reader: EntriesReader;
	#entries: Entry[] = [];
	#whole = false;
	// Offsets from the end stay valid when an older page is prepended.
	readonly #offsets = new Map<string, number>();
	#scanned = 0;
	readonly #turns = new Map<string, readonly Entry[] | null>();
	#last: Promise<unknown> = Promise.resolve();

	constructor(reader: EntriesReader) {
		this.#reader = reader;
	}

	/** The turn of answer `key` once read; `null`: not to be had; `undefined`: not asked yet. */
	known(key: string): readonly Entry[] | null | undefined {
		return this.#turns.get(key);
	}

	/** Reads the turn of answer `key`, one read after another, so answers shown together share their pages. */
	read(key: string, context: Context): Promise<readonly Entry[] | null> {
		const next = this.#last.then(() => this.#read(key, context));
		this.#last = next.catch(() => undefined);
		return next;
	}

	async #read(key: string, context: Context): Promise<readonly Entry[] | null> {
		const kept = this.#turns.get(key);
		if (kept !== undefined) return kept;
		const newest = this.#entries.at(-1);
		if (newest === undefined || (entryTime(newest) ?? 0) < answerTime(key)) await this.#newest(context);
		for (let page = 0; page < PAGES; page++) {
			const turn = turnBefore(this.#entries, this.#answerIndex(key), this.#whole);
			if (turn !== undefined) return this.#keep(key, turn);
			const oldest = this.#entries[0];
			if (this.#whole || oldest === undefined) break;
			// Another conversation's answer (a subagent's): older entries hold it no more than these do.
			const past = this.#entries.some((entry) => (entryTime(entry) ?? Infinity) < answerTime(key));
			if (past && !this.#entries.some((entry) => entryTime(entry) === answerTime(key))) break;
			await this.#page({ maxEntry: (oldest.id - 1) as NonNullable<EntriesQuery["maxEntry"]> }, context);
		}
		return this.#keep(key, null);
	}

	#answerIndex(key: string): number {
		const entries = this.#entries;
		const known = this.#offsets.get(key);
		if (known !== undefined) return entries.length - known;
		while (this.#scanned < entries.length) {
			this.#scanned++;
			const index = entries.length - this.#scanned;
			const entry = entries[index];
			if (entry.kind !== "pi.assistant") continue;
			const name = answerKey(entry);
			// Like findLastIndex, prefer the latest entry for a repeated timestamp.
			if (!this.#offsets.has(name)) this.#offsets.set(name, this.#scanned);
			if (name === key) return index;
		}
		return -1;
	}

	#keep(key: string, turn: readonly Entry[] | null): readonly Entry[] | null {
		this.#turns.set(key, turn);
		return turn;
	}

	/** The newest page; what was held stays only where the page reaches it, so no gap goes unseen. */
	async #newest(context: Context): Promise<void> {
		const held = this.#entries;
		const whole = this.#whole;
		this.#entries = [];
		await this.#page({}, context);
		const first = this.#entries[0]?.id;
		if (first !== undefined && held.length && held[held.length - 1].id >= first) {
			this.#entries = refreshed(held, this.#entries);
			this.#whole ||= whole;
		}
	}

	async #page(bounds: Pick<EntriesQuery, "maxEntry">, context: Context): Promise<void> {
		const page = await this.#reader.entries({ ...bounds, order: "descending", limit: PAGE }, context);
		// Durable's entries, as the feed declares them.
		const items = page.items as readonly Entry[];
		const oldest = this.#entries[0];
		// Ordered pages can be copied directly. Only prepending preserves offsets.
		const ordered = items.every(
			(item, i) => (!oldest || item.id < oldest.id) && (i === 0 || items[i - 1].id < item.id),
		);
		this.#entries = ordered ? items.concat(this.#entries) : merged(this.#entries, items);
		if (!oldest || !ordered) {
			this.#offsets.clear();
			this.#scanned = 0;
		}
		this.#whole = !page.more;
	}
}

// A new answer usually replaces a short suffix with the same IDs and appends
// a few entries. Only discard that suffix if the new page covers every ID.
function refreshed(held: Entry[], page: readonly Entry[]): Entry[] {
	let start = held.length;
	while (start > 0 && held[start - 1].id >= page[0].id) start--;
	for (let i = start; i < held.length; i++) {
		if (held[i].id !== page[i - start]?.id) return merged(held, page);
	}
	// The history owns this array. Readers only receive slices from turnBefore.
	for (const entry of page) held[start++] = entry;
	return held;
}

function merged(a: readonly Entry[], b: readonly Entry[]): Entry[] {
	return [...new Map([...a, ...b].map((entry) => [entry.id, entry])).values()].sort((x, y) => x.id - y.id);
}
