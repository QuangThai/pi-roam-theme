// The subagents' list filters by the name Pi keeps, which for a Slack thread nobody reads (slack-names.ts): with such
// threads in the list this field stands in place of Pi's, in Pi's words, and finds a thread by what is shown, "Dec 24".
// Pi's own field stays empty, so its list stays whole; the rows that don't match are hidden (styles/chat.css).

import { matches, wordsOf } from "@earendil-works/pi-roam/v1";
import { SearchField, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { readableName } from "./slack-words.ts";

const FIELD = "[data-subagents-filter]";
const ROWS = "[data-subagents-rows]";
const ROW = "data-subagents-row";
const GROUP = "[data-subagents-group]";
/** On the list: this field is its filter; on a row or a group: it holds nothing of what is typed. */
const OWN = "data-quangthai-filter";
const TYPED = "data-quangthai-filtering";
const OUT = "data-quangthai-out";

type Place = { readonly list: HTMLElement; readonly box: HTMLElement; readonly placeholder: string };

export function SlackFilter() {
	const [place, setPlace] = useState<Place>();
	useLayoutEffect(() => {
		let now: Place | undefined;
		const leave = () => {
			now?.box.remove();
			now?.list.removeAttribute(OWN);
			now = undefined;
		};
		const find = () => {
			const field = document.querySelector(FIELD);
			const list = document.querySelector(ROWS)?.parentElement;
			const slack = list?.querySelector(`${GROUP} [${ROW}^="slack-"]`);
			if (field && list && slack && list.contains(field)) {
				if (now?.list === list) return;
				leave();
				const box = document.createElement("div");
				list.prepend(box);
				list.setAttribute(OWN, "");
				const input = field.matches("input") ? field : field.querySelector("input");
				now = { list, box, placeholder: input?.getAttribute("placeholder") ?? "" };
			} else if (now === undefined) return;
			else leave();
			setPlace(now);
		};
		find();
		const stop = watchFor(`${FIELD}, ${ROWS}, [${ROW}]`, find);
		return () => {
			stop();
			leave();
		};
	}, []);
	return place === undefined ? null : createPortal(<Field {...place} />, place.box);
}

// A thread's label depends on the current time zone as well as Pi's language.
// Keep only the last label for each mounted row, without retaining removed rows.
function threadLabels() {
	let labels = new WeakMap<Element, { raw: string; label: string }>();
	let zone: string | undefined;
	let language: string | undefined;
	return (locale: string | undefined) => {
		const current = new Intl.DateTimeFormat(locale).resolvedOptions();
		const changed = zone !== current.timeZone || language !== current.locale;
		if (changed) labels = new WeakMap();
		zone = current.timeZone;
		language = current.locale;
		return (row: Element) => {
			const raw = row.getAttribute(ROW) ?? "";
			if (!raw.startsWith("slack-")) return raw;
			const previous = labels.get(row);
			if (previous?.raw === raw) return previous.label;
			const label = readableName(raw, locale);
			labels.set(row, { raw, label });
			return label;
		};
	};
}

function Field({ list, placeholder }: Place) {
	const { locale, t } = useMessages(messages);
	const [typed, setTyped] = useState("");
	const [empty, setEmpty] = useState(false);
	const [labels] = useState(threadLabels);
	useLayoutEffect(() => {
		const sift = () => {
			const query = typed.trim();
			const words = wordsOf(query);
			const name = words.length ? labels(locale) : undefined;
			list.toggleAttribute(TYPED, query !== "");
			let any = false;
			for (const group of list.querySelectorAll(GROUP)) {
				let left = false;
				for (const row of group.querySelectorAll(`[${ROW}]`)) {
					const found = !name || matches(name(row), words);
					row.toggleAttribute(OUT, !found);
					left ||= found;
				}
				group.toggleAttribute(OUT, !left);
				any ||= left;
			}
			// Pi loads Archived separately. Only the groups above it are filtered.
			setEmpty(query !== "" && !any);
		};
		sift();
		return watchFor(`[${ROW}]`, sift);
	}, [list, typed, locale, labels]);
	useEffect(
		() => () => {
			list.removeAttribute(TYPED);
			for (const element of list.querySelectorAll(`[${OUT}]`)) element.removeAttribute(OUT);
		},
		[list],
	);
	return (
		<>
			<SearchField clearLabel={t("clearSearch")} onChange={setTyped} placeholder={placeholder} value={typed} />
			<output data-quangthai-agent-status="">{empty ? t("noAgents") : null}</output>
		</>
	);
}
