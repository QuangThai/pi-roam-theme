// Two things the conversation's own parts don't say, written beside them as attributes (their styles are in chat.css and
// file-icons.css): which file a mention names, for its icon, and what a failure means, before the provider's raw words.
// Pi's parts stay as they are; with the plugin off, nothing of this is left.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import styles from "./conversation-notes.module.css";
import { sentenceOf } from "./failure-text.ts";

const NOTICE = '[data-transcript-scroller] [data-notice="negative"]';
const CHIP = '[data-mention-open="pi.files.file"] [data-chip-kind="mention"]';
const FILE = "data-quangthai-chip";
const EXPLAINED = "data-quangthai-explained";
const REPEATED = "data-quangthai-repeated";

type Failure = { readonly notice: HTMLElement; readonly sentence: string };

export function ConversationNotes() {
	const [failures, setFailures] = useState<readonly Failure[]>([]);
	useEffect(() => {
		const read = () => {
			const found: Failure[] = [];
			for (const notice of document.querySelectorAll<HTMLElement>(NOTICE)) {
				const said = detailOf(notice);
				const row = notice.closest("[data-row-key]");
				// A failed answer ends its run: Pi tells it again in the next row, in the same words.
				const before = row?.previousElementSibling?.querySelector<HTMLElement>('[data-notice="negative"]');
				const again =
					said !== undefined &&
					before instanceof HTMLElement &&
					detailOf(before) === said &&
					notice.querySelector("[data-notice-action]") === null;
				row?.toggleAttribute(REPEATED, again);
				const sentence = said === undefined || again ? undefined : sentenceOf(said);
				if (sentence !== undefined) found.push({ notice, sentence });
			}
			setFailures((shown) =>
				shown.length === found.length &&
				shown.every(({ notice, sentence }, at) => notice === found[at]?.notice && sentence === found[at]?.sentence)
					? shown
					: found,
			);
		};
		const name = (within: ParentNode) => {
			for (const chip of within.querySelectorAll(CHIP)) chip.setAttribute(FILE, nameOf(chip));
		};
		const touches = (nodes: NodeList) =>
			[...nodes].some(
				(node) =>
					node instanceof Element &&
					(node.matches("[data-notice]") || node.querySelector("[data-notice]") !== null),
			);
		const watch = new MutationObserver((records) => {
			let failed = false;
			for (const { addedNodes, removedNodes } of records) {
				failed ||= touches(addedNodes) || touches(removedNodes);
				for (const node of addedNodes) if (node instanceof Element) name(node.parentElement ?? node);
			}
			if (failed) read();
		});
		name(document);
		read();
		watch.observe(document.body, { childList: true, subtree: true });
		return () => {
			watch.disconnect();
			for (const mark of [FILE, REPEATED])
				for (const element of document.querySelectorAll(`[${mark}]`)) element.removeAttribute(mark);
		};
	}, []);
	return failures.map(({ notice, sentence }) => <Explained key={keyOf(notice)} notice={notice} sentence={sentence} />);
}

/** The sentence under a failure's title, and a way to the provider's own words. */
function Explained({ notice, sentence }: Failure) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState(false);
	useEffect(() => {
		notice.setAttribute(EXPLAINED, open ? "open" : "");
		return () => notice.removeAttribute(EXPLAINED);
	}, [notice, open]);
	return createPortal(
		<div className={styles.explained} data-quangthai-explanation="">
			<p className={styles.sentence}>{sentence}</p>
			<button aria-expanded={open} className={styles.more} onClick={() => setOpen(!open)} type="button">
				{t(open ? "hideDetails" : "showDetails")}
			</button>
		</div>,
		notice,
	);
}

/** The path a chip shows; its text also holds, unseen, what copying it gives: the same after an @. */
function nameOf(chip: Element): string {
	const text = chip.textContent.trim();
	const half = text.slice(0, (text.length - 1) / 2);
	return text === `${half}@${half}` ? half : text;
}

/** What a notice says under its title, this theme's words left out. */
const detailOf = (notice: HTMLElement): string | undefined =>
	notice.querySelector(":scope > [data-open]:not([data-quangthai-explanation])")?.textContent.trim();

const keys = new WeakMap<HTMLElement, number>();
let last = 0;
/** One key per notice for as long as it is on the page. */
function keyOf(notice: HTMLElement): number {
	const key = keys.get(notice) ?? ++last;
	keys.set(notice, key);
	return key;
}
