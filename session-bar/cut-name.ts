// A session's name as people read it: Pi takes it from the first message, with nothing to say where it cut it or where a
// file's name ends and the words begin.

/** How long a name Pi takes from a session's first message is at most (its sessions/naming.ts). */
const LONGEST = 100;

/** How names of files end; the longer before those they start with. */
const ENDS =
	"tsx?|jsx|jsonl|json|js|mjs|cjs|mdx?|css|scss|html?|svg|png|jpe?g|gif|webp|avif|bmp|ico|heic|pdf|csv|tsv|txt|log|docx?|xlsx?|pptx?|ya?ml|toml|xml|sql|sh|ps1|py|rb|rs|go|java|kt|swift|cpp|cs|php|vue|zip|mp[34]|wav|mov|diff|patch";

/**
 * A file with a word right after it, "@marks.jsWhich": the word starts with a capital or a letter no file's ending has.
 * A small one could be the ending's own (".jsonl", ".json line"), but for the endings nothing longer starts with.
 */
const GROWN = new RegExp(
	`(@[^\\s@]*\\.(?:(?:${ENDS})(?=[\\p{Lu}\\p{Lo}@]|(?![a-z])\\p{Ll})|(?:png|jpe?g|gif|webp|avif|pdf|csv)(?=[a-z])))`,
	"gu",
);

/** `name` with a space after each file its first message mentioned, where the words began at once. */
export const apart = (name: string): string => (name.includes("@") ? name.replace(GROWN, "$1 ") : name);

/**
 * Whether Pi cut `name`, as it gave it: it stops at 100 characters, in the middle of a word or a sentence, and says
 * nothing of it. A space at the cut is dropped too, so 99 are a cut name as well. One that ends as a sentence does is whole.
 */
export const isCut = (name: string): boolean =>
	(name.length === LONGEST || name.length === LONGEST - 1) && !/[.!?…。！？]["'”’)\]]*$/u.test(name);

/** `name`, as Pi gave it, as it is read: its files apart from its words, "…" where it was cut. */
export const cutName = (name: string): string => `${apart(name)}${isCut(name) ? "…" : ""}`;
