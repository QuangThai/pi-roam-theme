/** What a skill's row in Settings says, taken apart. */
export type Skill = {
	readonly name: string;
	readonly from: string;
	readonly about: string;
	/** That it is used only when mentioned, in Pi's words; empty for one the agent may take up itself. */
	readonly only: string;
	readonly path: string;
};

/**
 * A skill's row as Pi writes it, one text of lines: "@name · where from", what it does (of any length and lines), for one
 * marked so that it is used `onlyMentioned`, and the path of its file; `undefined` for a text of another make, which is left as it is.
 */
export function skillIn(name: string, text: string, onlyMentioned = false): Skill | undefined {
	const lines = text.split("\n");
	const [title = ""] = lines;
	const lead = `@${name} · `;
	if (lines.length < 3 || !title.startsWith(lead)) return undefined;
	return {
		name,
		from: title.slice(lead.length),
		about: lines
			.slice(1, onlyMentioned ? -2 : -1)
			.join("\n")
			.trim(),
		only: onlyMentioned ? (lines.at(-2) ?? "") : "",
		path: lines.at(-1) ?? "",
	};
}
