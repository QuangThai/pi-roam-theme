// Which picture is which chip's in a composer: a chip says its file's name alone, and several pasted are all
// "image.png". Pi draws a chip for each file in the order given, and another in its place once the file landed.

/** A chip as it stands: its id, and the name it says. */
export type Chip = { readonly id: string; readonly name: string; readonly owner?: symbol };

/** Longer than a file takes to get its chip: one still without was refused. */
const LATE = 5000;
const UNDO_LIMIT = 16;

export class AttachedFiles<F extends { readonly name: string }> {
	#given: { readonly file: F; readonly at: number; readonly owner?: symbol }[] = [];
	readonly #files = new Map<string, F>();
	#names: readonly Chip[] = [];

	/** Files given at `now`, their chips yet to come. */
	give(files: readonly F[], now: number, owner?: symbol): void {
		this.#given = [
			...this.#given.filter(({ at }) => now - at < LATE),
			...files.map((file) => ({ file, at: now, owner })),
		];
	}

	/** The file of each chip now on the page, by the chip's id; none for one not given here, as after a reload. */
	of(chips: readonly Chip[], now?: number): ReadonlyMap<string, F> {
		if (now !== undefined && this.#given.length) this.#given = this.#given.filter(({ at }) => now - at < LATE);
		// Restored drafts have chips but no local files. Remember their IDs so
		// a later paste cannot claim an existing chip with the same name.
		if (!this.#files.size && !this.#given.length) {
			this.#names = chips;
			return new Map<string, F>();
		}
		const here = new Set<string>();
		for (const chip of chips) here.add(chip.id);
		const gone = this.#names.filter(({ id }) => !here.has(id));
		for (const { id, name, owner } of chips) {
			if (this.#files.has(id) || this.#names.some((one) => one.id === id)) continue;
			const before = gone.findIndex((one) => one.owner === owner && one.name === name && this.#files.has(one.id));
			// A replacement keeps its previous file, even when another paste
			// with the same name is still waiting in this composer.
			let file: F | undefined;
			if (before !== -1) {
				file = this.#files.get(gone.splice(before, 1)[0].id);
			} else {
				const given = this.#given.findIndex((item) => item.owner === owner && item.file.name === name);
				if (given !== -1) file = this.#given.splice(given, 1)[0].file;
			}
			if (file !== undefined) this.#files.set(id, file);
		}
		// Keep recent removals for Undo without retaining every paste for the lifetime of the page.
		const inactive: string[] = [];
		for (const id of this.#files.keys()) if (!here.has(id)) inactive.push(id);
		for (let i = 0; i < inactive.length - UNDO_LIMIT; i++) this.#files.delete(inactive[i]);
		this.#names = chips;
		const visible = new Map<string, F>();
		for (const id of here) {
			const file = this.#files.get(id);
			if (file !== undefined) visible.set(id, file);
		}
		return visible;
	}
}
