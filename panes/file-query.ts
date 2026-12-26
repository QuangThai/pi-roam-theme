// A pasted path is relative to the Files root. A bare name still matches at any depth.
const fold = (text: string) => text.normalize("NFC").toLowerCase();
const slash = (text: string) => fold(text).replaceAll("\\", "/");

// Only unwrap recognizable locations. A filename may itself contain spaces,
// parentheses or a hash. Leave the user's input untouched in the field.
function location(query: string) {
	const unquote = (text: string) => text.replace(/^(['"\x60])(.*)\1$/, "$2");
	const text = unquote(query.trim());
	const frame = /^at (?:[^(]* \((.+:\d+:\d+)\)|(\S+:\d+:\d+))$/.exec(text);
	const path = unquote(
		(frame?.[1] ?? frame?.[2] ?? text)
			.replace(/\(\d+,\s*\d+\)(?::\s*(?:error|warning) TS\d+:.*)?$/i, "")
			.replace(/#L\d+(?:-L?\d+)?$/i, "")
			.replace(/:\d+(?::\d+)?$/, ""),
	);
	if (/^file:\/\//i.test(path)) {
		try {
			const url = new URL(path);
			const decoded = decodeURIComponent(url.pathname);
			if (url.hostname) return `//${url.hostname}${decoded}`;
			return decoded.replace(/^\/([a-z]:\/)/i, "$1");
		} catch {
			// Malformed escapes in a pasted URI must not break filtering.
		}
	}
	return path;
}

export function fileQuery(query: string, root: string) {
	const base = `${slash(root).replace(/\/+$/, "")}/`;
	const value = slash(location(query));
	const absolute = value.startsWith(base);
	const outside = !absolute && /^(?:[a-z]:)?\//.test(value);
	const anchored = absolute || value.startsWith("./");
	const relative = absolute ? value.slice(base.length) : value;
	const word = relative.replace(/^(?:\.\/)+/, "");
	const pathQuery = anchored || word.includes("/");
	return (name: string, path: string, collapsed = false) => {
		if (outside || !value) return undefined;
		const candidate = fold(pathQuery ? path : name);
		if (candidate === word) return "exact";
		if (collapsed && pathQuery && word.startsWith(`${candidate}/`)) return "expand";
		if (anchored ? candidate.startsWith(word) : candidate.includes(word)) return "partial";
		return undefined;
	};
}
