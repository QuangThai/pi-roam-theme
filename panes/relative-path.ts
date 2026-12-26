/** Paths from Pi are absolute and normalized on the machine the session runs on. */
export function relativePath(folder: string, path: string): string | undefined {
	const windows = !folder.startsWith("/");
	const separator = windows ? "\\" : "/";
	const split = (value: string) => value.split(separator).filter(Boolean);
	const from = split(folder),
		to = split(path);
	if (windows === path.startsWith("/")) return;
	let common = 0;
	while (common < from.length && common < to.length) {
		const a = from[common],
			b = to[common];
		if (windows ? a?.toLowerCase() !== b?.toLowerCase() : a !== b) break;
		common++;
	}
	if (
		windows &&
		(common < (folder.startsWith("\\\\") ? 2 : 1) || folder.startsWith("\\\\") !== path.startsWith("\\\\"))
	)
		return;
	return [...from.slice(common).map(() => ".."), ...to.slice(common)].join(separator) || ".";
}
