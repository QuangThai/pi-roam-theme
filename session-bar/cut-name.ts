/** How long a name Pi takes from a session's first message is at most (its sessions/naming.ts). */
const LONGEST = 100;

/**
 * `name` with "…" where Pi cut it: it stops at 100 characters, in the middle of a word or a sentence, and says nothing
 * of it. A space at the cut is dropped too, so 99 are a cut name as well. One that ends as a sentence does is whole.
 */
export function cutName(name: string): string {
	const cut = (name.length === LONGEST || name.length === LONGEST - 1) && !/[.!?…。！？]["'”’)\]]*$/u.test(name);
	return cut ? `${name}…` : name;
}
