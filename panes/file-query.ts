// A pasted path is relative to the Files root. A bare name still matches at any depth.
const fold = (text: string) => text.normalize("NFC").toLowerCase();
const slash = (text: string) => fold(text).replaceAll("\\", "/");

export function fileQuery(query: string, root: string) {
	const base = `${slash(root).replace(/\/+$/, "")}/`;
	const value = slash(query.trim()).replace(/^(['"])(.*)\1$/, "$2");
	const absolute = value.startsWith(base);
	const anchored = absolute || value.startsWith("./");
	const relative = absolute ? value.slice(base.length) : value;
	// Editors and build diagnostics often include a line and optional column.
	const word = relative.replace(/^(?:\.\/)+/, "").replace(/(\.[^/:]+):\d+(?::\d+)?$/, "$1");
	const pathQuery = anchored || word.includes("/");
	return (name: string, path: string, collapsed = false) => {
		const candidate = fold(pathQuery ? path : name);
		if (candidate === word) return "exact";
		if (collapsed && pathQuery && word.startsWith(`${candidate}/`)) return "expand";
		if (anchored ? candidate.startsWith(word) : candidate.includes(word)) return "partial";
		return undefined;
	};
}
