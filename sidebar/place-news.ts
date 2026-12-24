// Which of a project's sessions' statuses the project shows while it is folded.

/** From the one to see first: what waits for an answer, what goes on now, what broke, what waits to be read. */
const ORDER = ["waiting", "working", "failed", "unread"] as const;
type News = (typeof ORDER)[number];

export const newsOf = (statuses: readonly string[]): News | "idle" =>
	ORDER.find((status) => statuses.includes(status)) ?? "idle";
