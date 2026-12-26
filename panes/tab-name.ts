// What a tab's name is cut by. Names that start alike ("slack-events.ts", "slack-commands.ts") read the same once cut at
// their ends, so theirs give up what they share first.

/** Fewer letters in common than this, a name cut at its end still tells itself from the others. */
const SHARED = 4;

/** `name` in two, what it shares with one of `others` and what is its own; none where it shares too little. */
export function nameParts(name: string, others: readonly string[]): readonly [string, string] | undefined {
	let shared = 0;
	for (const other of others) {
		if (other === name) continue;
		let at = 0;
		while (at < name.length && name[at] === other[at]) at += 1;
		shared = Math.max(shared, at);
	}
	// Back to where a word starts: "slack-c|ommands" is cut before "commands".
	while (shared > 0 && isLetter(name[shared - 1]) && isLetter(name[shared]) && !startsWord(name, shared)) shared -= 1;
	return shared < SHARED || shared >= name.length ? undefined : [name.slice(0, shared), name.slice(shared)];
}

const isLetter = (one: string | undefined) => one !== undefined && /[\p{L}\p{N}]/u.test(one);

/** A capital after a small letter: "useMarks" has two words. */
const startsWord = (name: string, at: number) => /\p{Ll}\p{Lu}/u.test(name.slice(at - 1, at + 1));

/** Qualify only colliding file names. Compare encoded path components before
 * decoding so a separator in a display name cannot change the comparison. */
export function filePrefix(pane: string, peers: readonly string[]): string {
	if (!pane.startsWith("side:pi.files.file/")) return "";
	const parts = pane.split("/");
	const suffix = `/${parts.at(-1)}`;
	const parents = parts.slice(2, -1);
	let depth = 0;
	for (const other of peers) {
		if (other === pane || !other.endsWith(suffix) || !other.startsWith("side:pi.files.file/")) continue;
		const path = other.split("/");

		const folders = path.slice(2, -1);
		let shared = 0;
		while (shared < parents.length && parents.at(-1 - shared) === folders.at(-1 - shared)) shared++;
		if (shared === parents.length && shared === folders.length) {
			return `${peers.indexOf(pane) + 1} · `;
		}
		depth = Math.max(depth, shared + 1);
	}
	if (!depth) return "";
	try {
		const prefix = parents.slice(-depth).map(decodeURIComponent).join("/");
		return (depth > parents.length ? "/" : "") + prefix + (prefix ? "/" : "");
	} catch {
		return "";
	}
}

type Tab<T> = { readonly pane: T; readonly closable: boolean };
export function closeChoices<T>(tabs: readonly Tab<T>[], index: number) {
	const targets = (list: readonly Tab<T>[]) => list.filter((item) => item.closable).map((item) => item.pane);
	const all = targets(tabs);
	const here = tabs[index];
	const left = targets(tabs.slice(0, index));
	const right = targets(tabs.slice(index + 1));
	// At either edge, Close others already covers the entire opposite side.
	return {
		closeTab: here?.closable ? [here.pane] : [],
		closeOthers: here?.closable ? [...left, ...right] : [],
		closeLeft: left.length && right.length ? left : [],
		closeRight: left.length && right.length ? right : [],
		closeAll: here?.closable && all.length === 1 ? [] : all,
	};
}
