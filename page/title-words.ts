/** How a session goes, where a tab has something to say of it. */
export type Going = "waiting" | "working" | "done" | "failed" | undefined;

const SIGNS = { waiting: "?", working: "●", done: "✓", failed: "!" } as const;

/** A tab's title: the sign of how the session goes, its name, and `page`, what the page is called without it. */
export const titleOf = (name: string, going: Going, page: string): string =>
	`${going === undefined ? "" : `${SIGNS[going]} `}${name} · ${page}`;
