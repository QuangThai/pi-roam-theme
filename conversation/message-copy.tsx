// Copy on a message sent, beside its time, as Pi has it under an answer. It is copied as Pi copies a selection of it:
// a file named in it as its whole path, and taken back as such by the composer it is pasted into.

import { IconButton } from "@earendil-works/elanor-react";
import { CheckIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { memo, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { Tip } from "../page/tip.tsx";
import { watchFor } from "../page/watch.ts";
import { CopyIcon } from "./copy-icon.tsx";
import { Reuse } from "./reuse.tsx";

/** Start at the timestamps, avoiding a :has check on every div in a long transcript. */
const TIME = "[data-transcript-user][data-time] > div:first-child > div > time";

/** A message's words, by the id its Show more names. Ignore ids inside the message itself. */
function wordsOf(line: HTMLElement) {
	for (let child = line.parentElement?.firstElementChild; child; child = child.nextElementSibling) {
		if (child instanceof HTMLDivElement && child.hasAttribute("id")) return child;
	}
}

/** How long the check stands for the copy made. */
const TOLD = 2000;

type Line = {
	readonly line: HTMLElement;
	readonly words: HTMLElement;
	readonly key: string;
	readonly place: HTMLElement;
};

const keys = new WeakMap<Element, string>();
let last = 0;
const keyOf = (line: Element): string => {
	const key = keys.get(line) ?? String(++last);
	keys.set(line, key);
	return key;
};

type Problem = "draftBusy" | "draftFailed" | "messageCopyFailed";
export function MessageCopy() {
	const { t } = useMessages(messages);
	const [notice, setNotice] = useState<{ key: Problem }>();
	const report = useCallback((key?: Problem) => setNotice(key ? { key } : undefined), []);
	useEffect(() => {
		if (!notice) return;
		const timer = setTimeout(() => setNotice(undefined), 4000);
		return () => clearTimeout(timer);
	}, [notice]);
	const [lines, setLines] = useState<readonly Line[]>([]);
	useLayoutEffect(() => {
		const find = () =>
			setLines((before) => {
				// Keep the portal's listeners on our own span, never on Pi's time row.
				// Recycle only detached rows in this batch. Keys and controls belong to the new row.
				const known = new Map<HTMLElement, Line>();
				const spare: HTMLElement[] = [];
				for (const entry of before) {
					if (entry.line.isConnected) known.set(entry.line, entry);
					else spare.push(entry.place);
				}
				const next: Line[] = [];
				const seen = new Set<HTMLElement>();
				for (const time of document.querySelectorAll(TIME)) {
					const line = time.parentElement;
					if (!line || seen.has(line)) continue;
					seen.add(line);
					const words = wordsOf(line);
					if (!words || line.closest("[data-quangthai-paper]")) continue;
					const prior = known.get(line);
					if (prior?.words === words) next.push(prior);
					else {
						const place = prior?.place ?? spare.pop() ?? document.createElement("span");
						next.push({ line, words, place, key: keyOf(line) });
					}
				}
				return next.length === before.length && next.every((one, at) => one === before[at]) ? before : next;
			});
		find();
		return watchFor("[data-transcript-user]", find);
	}, []);
	return (
		<>
			<output data-quangthai-message-notice="">{notice ? t(notice.key) : ""}</output>
			{lines.map((entry) => (
				<Copy key={entry.key} entry={entry} report={report} />
			))}
		</>
	);
}

const Copy = memo(function Copy({ entry, report }: { readonly entry: Line; report: (key?: Problem) => void }) {
	const { line, place, words } = entry;
	useLayoutEffect(() => {
		place.dataset.quangthaiCopy = "";
		line.append(place);
		return () => place.remove();
	}, [line, place]);
	const { t } = useMessages(messages);
	const [copied, setCopied] = useState(0);
	useEffect(() => {
		if (copied === 0) return;
		const timer = setTimeout(() => setCopied(0), TOLD);
		return () => clearTimeout(timer);
	}, [copied]);
	return createPortal(
		<>
			<Reuse words={words} report={report} />
			<Tip says={t("copyMessage")}>
				<IconButton
					aria-label={t("copyMessage")}
					density="compact"
					hierarchy="tertiary"
					onClick={() => {
						if (copyWords(words)) {
							report();
							setCopied((times) => times + 1);
						} else {
							setCopied(0);
							report("messageCopyFailed");
						}
					}}
				>
					{copied > 0 ? <CheckIcon /> : <CopyIcon />}
				</IconButton>
			</Tip>
			<output data-quangthai-copied="">{copied > 0 ? t("copied") : ""}</output>
		</>,
		place,
	);
});

/** Copies what `words` say, and leaves the reader's selection as it was. Whether it was copied. */
export function copyWords(words: Element): boolean {
	const selection = document.getSelection();
	if (selection === null) return false;
	const kept = Array.from({ length: selection.rangeCount }, (_, at) => selection.getRangeAt(at).cloneRange());
	// Pi's own answer to a copy comes first, for a message that names a file; any other goes as its words alone, without
	// the page's colours.
	const plain = (event: ClipboardEvent) => {
		if (event.defaultPrevented) return;
		event.clipboardData?.setData("text/plain", selection.toString().trimEnd());
		event.preventDefault();
	};
	document.addEventListener("copy", plain);
	try {
		selection.selectAllChildren(words);
		return document.execCommand("copy");
	} catch {
		return false;
	} finally {
		document.removeEventListener("copy", plain);
		selection.removeAllRanges();
		for (const range of kept) selection.addRange(range);
	}
}
