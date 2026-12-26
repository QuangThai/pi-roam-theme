// The files Pi edited for one answer, read from the conversation's own record: each `edit` and `write` call since the
// answer before it, also those a script made. What a shell command changed is recorded nowhere, so it is not here.
// Everything read is a stored or a model's value: checked, never trusted.

/** One file: its path as the agent named it, how many lines its edits added and removed (`undefined`: not recorded). */
export type TurnFile = { readonly path: string; readonly lines: Lines | undefined };

/** Lines added and removed. */
export type Lines = { readonly added: number; readonly removed: number };

/** A conversation's entry, as far as this reads it. */
export type Entry = { readonly id: number; readonly kind: string; readonly model?: readonly unknown[] | undefined };

type Fields = Readonly<Record<string, unknown>>;
const fields = (value: unknown): Fields =>
	typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : {};
const list = (value: unknown): readonly unknown[] => (Array.isArray(value) ? value : []);
const message = (entry: Entry): Fields => fields(entry.model?.[0]);

/** The key Pi gives an answer: its message's time. */
export const answerKey = (entry: Entry): string => `a:${String(message(entry).timestamp)}`;

/** The time in an answer's key. */
export const answerTime = (key: string): number => Number(key.slice(2));

/** When `entry`'s message was written; `undefined` for an entry without one. */
export function entryTime(entry: Entry): number | undefined {
	const { timestamp } = message(entry);
	return typeof timestamp === "number" ? timestamp : undefined;
}

/** Whether `entry` ends a turn: an answer that calls nothing. */
export const endsTurn = (entry: Entry): boolean =>
	entry.kind === "pi.assistant" && !list(message(entry).content).some((part) => fields(part).type === "toolCall");

/**
 * Where in `entries` (oldest first) the turn of answer `key` starts and ends; `undefined` when the answer, or the one
 * before it, is not among them (`whole`: they reach the conversation's start).
 */
export function turnOf(entries: readonly Entry[], key: string, whole: boolean): readonly Entry[] | undefined {
	const end = entries.findLastIndex((entry) => entry.kind === "pi.assistant" && answerKey(entry) === key);
	return turnBefore(entries, end, whole);
}

export function turnBefore(entries: readonly Entry[], end: number, whole: boolean): readonly Entry[] | undefined {
	if (end === -1) return undefined;
	let before = end - 1;
	while (before >= 0 && !endsTurn(entries[before])) before--;
	return before === -1 && !whole ? undefined : entries.slice(before + 1, end);
}

/** The files the calls of `turn` edited, in the order first edited, `placed` telling which names are one file. */
export function filesOf(turn: readonly Entry[], placed: (path: string) => string): readonly TurnFile[] {
	const files = new Map<string, TurnFile>();
	const add = (path: unknown, lines: Lines | undefined) => {
		if (typeof path !== "string" || path === "") return;
		const key = placed(path);
		const known = files.get(key);
		files.set(key, known === undefined ? { path, lines } : { path: known.path, lines: sum(known.lines, lines) });
	};
	const paths = new Map<unknown, unknown>();
	for (const entry of turn) {
		if (entry.kind === "pi.assistant")
			for (const part of list(message(entry).content)) {
				const call = fields(part);
				if (call.type === "toolCall") paths.set(call.id, fields(call.arguments).path);
			}
		if (entry.kind !== "pi.tool-result") continue;
		const result = message(entry);
		if (result.toolName === "edit" || result.toolName === "write") {
			if (result.isError !== true) add(paths.get(result.toolCallId), linesOf(fields(result.details).patch));
			continue;
		}
		// A script's own list of what it called, kept also when the script failed after them.
		for (const each of list(fields(result.details).calls)) {
			const call = fields(each);
			if ((call.name === "edit" || call.name === "write") && call.status === "ok")
				add(fields(call.subject).path, undefined);
		}
	}
	return [...files.values()];
}

const sum = (a: Lines | undefined, b: Lines | undefined): Lines | undefined =>
	a === undefined || b === undefined ? undefined : { added: a.added + b.added, removed: a.removed + b.removed };

/** The lines a unified diff adds and removes. */
export function linesOf(patch: unknown): Lines | undefined {
	if (typeof patch !== "string") return undefined;
	const first = patch.startsWith("@@") ? 0 : patch.indexOf("\n@@");
	if (first === -1) return undefined;
	let added = 0;
	let removed = 0;
	// Count only the first character of each line after the first hunk header.
	for (let end = patch.indexOf("\n", first + 1); end !== -1; end = patch.indexOf("\n", end + 1)) {
		const sign = patch[end + 1];
		if (sign === "+") added++;
		else if (sign === "-") removed++;
	}
	return { added, removed };
}
