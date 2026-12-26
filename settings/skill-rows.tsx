// The skills listed in Settings, each a row to be read at a glance: its name, where it is from, two lines of what it does
// and its file, all of it after a press. Pi writes the whole of each as one text in one weight, a page and a half for seven.

import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { watchWithin } from "../page/watch.ts";
import styles from "./skill-rows.module.css";
import { type Skill, skillIn } from "./skill-words.ts";

const ROW = "[data-skills-skill]";
const DRAWN = "data-quangthai-skill";

type Row = { readonly row: HTMLElement; readonly text: string; readonly skill: Skill };

export function SkillRows() {
	const [rows, setRows] = useState<readonly Row[]>([]);
	useLayoutEffect(() => {
		const stop = watchWithin('[data-things-settings="thing"]', (pages) =>
			setRows((last) => {
				const next = [...pages].flatMap((page) =>
					[...page.querySelectorAll<HTMLElement>(ROW)].flatMap((row) => {
						const text = row.querySelector(":scope > span")?.textContent ?? "";
						const kept = last.find((one) => one.row === row && one.text === text);
						if (kept) return kept;
						const skill = skillIn(
							row.dataset.skillsSkill ?? "",
							text,
							row.dataset.skillsMentionOnly !== undefined,
						);
						return skill ? { row, text, skill } : [];
					}),
				);
				return next.length === last.length && next.every((one, at) => one === last[at]) ? last : next;
			}),
		);
		return stop;
	}, []);
	return rows.map(({ row, skill }) => createPortal(<SkillRow row={row} skill={skill} />, row, skill.path));
}

function SkillRow({
	row,
	skill: { name, from, about, only, path },
}: {
	readonly row: HTMLElement;
	readonly skill: Skill;
}) {
	const [whole, setWhole] = useState(false);
	useLayoutEffect(() => {
		row.setAttribute(DRAWN, "");
		return () => row.removeAttribute(DRAWN);
	}, [row]);
	return (
		<button
			aria-expanded={whole}
			className={styles.skill}
			data-quangthai-skill-words=""
			onClick={(event) => {
				// A drag to copy this row's words is not a press. Keyboard activation
				// remains available even while the browser retains a selection.
				const selection = document.getSelection();
				if (
					event.detail &&
					selection &&
					!selection.isCollapsed &&
					selection.rangeCount > 0 &&
					selection.getRangeAt(0).intersectsNode(event.currentTarget)
				)
					return;
				setWhole((current) => !current);
			}}
			type="button"
		>
			<span className={styles.head}>
				<span className={styles.name}>{name}</span>
				<span className={styles.from}>{from}</span>
			</span>
			<span className={styles.about}>{about}</span>
			{only && <span className={styles.only}>{only}</span>}
			<span className={styles.path}>{path}</span>
		</button>
	);
}
