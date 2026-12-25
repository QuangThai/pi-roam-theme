/** How many models are kept as last used. */
const MOST = 4;

/** `used`, the newest first, once `key` is used; `before`, what was in use until then, kept beside it. */
export const usedLast = (used: readonly string[], key: string | undefined, before?: string): readonly string[] =>
	[...new Set([key, before, ...used])].filter((one) => one !== undefined).slice(0, MOST);
