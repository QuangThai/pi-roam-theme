// Which picture is which chip's in a composer: a chip says its file's name alone, and several pasted are all
// "image.png". Pi draws a chip for each file in the order given, and another in its place once the file landed.

/** A chip as it stands: its id, and the name it says. */
export type Chip = { readonly id: string; readonly name: string; readonly owner?: symbol };

/** Longer than a file takes to get its chip: one still without was refused. */
const LATE = 5000;
const UNDO_LIMIT = 16;

export class AttachedFiles<F extends { readonly name: string }> {
	#given: readonly { readonly file: F; readonly at: number; readonly owner?: symbol }[] = [];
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
		if (now !== undefined) this.#given = this.#given.filter(({ at }) => now - at < LATE);
		const here = new Set(chips.map(({ id }) => id));
		const gone = this.#names.filter(({ id }) => !here.has(id));
		for (const { id, name, owner } of chips) {
			if (this.#files.has(id) || this.#names.some((one) => one.id === id)) continue;
			const before = gone.findIndex((one) => one.owner === owner && one.name === name && this.#files.has(one.id));
			const given = this.#given.findIndex((item) => item.owner === owner && item.file.name === name);
			const file = before === -1 ? this.#given[given]?.file : this.#files.get(gone.splice(before, 1)[0]?.id ?? "");
			if (before === -1 && given !== -1) this.#given = this.#given.filter((_, at) => at !== given);
			if (file !== undefined) this.#files.set(id, file);
		}
		// Keep recent removals for Undo without retaining every paste for the lifetime of the page.
		const inactive = [...this.#files.keys()].filter((id) => !here.has(id));
		for (const id of inactive.slice(0, -UNDO_LIMIT)) this.#files.delete(id);
		this.#names = chips;
		return new Map(chips.flatMap(({ id }) => (this.#files.has(id) ? [[id, this.#files.get(id) as F]] : [])));
	}
}
