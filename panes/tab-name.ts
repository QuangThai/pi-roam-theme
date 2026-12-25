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
