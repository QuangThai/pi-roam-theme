// Two things the conversation's own parts don't say, written beside them as attributes (their styles are in chat.css and
// file-icons.css): which file a mention names, for its icon, and what a failure means, before the provider's raw words.
// Pi's parts stay as they are; with the plugin off, nothing of this is left.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor, watchWithin } from "../page/watch.ts";
import styles from "./conversation-notes.module.css";
import { formattedDetail, sentenceOf } from "./failure-text.ts";

const NOTICE = '[data-transcript-scroller] [data-notice="negative"]';
const CHIP = '[data-mention-open="pi.files.file"] [data-chip-kind="mention"]';
const FILE = "data-quangthai-chip";
const EXPLAINED = "data-quangthai-explained";
const REPEATED = "data-quangthai-repeated";

type Failure = { readonly notice: HTMLElement; readonly detail: string; readonly sentence: string };

export function ConversationNotes() {
	const [failures, setFailures] = useState<readonly Failure[]>([]);
	useEffect(() => {
		const read = () => {
			const found: Failure[] = [];
			for (const notice of document.querySelectorAll<HTMLElement>(NOTICE)) {
				const said = detailOf(notice);
				const row = notice.closest("[data-row-key]");
				// A failed answer ends its run: Pi tells it again in the next row, in the same words.
				const again = duplicateOf(notice) !== undefined;
				row?.toggleAttribute(REPEATED, again);
				const sentence = said === undefined || again ? undefined : sentenceOf(said);
				if (sentence !== undefined && said !== undefined) found.push({ notice, sentence, detail: said });
			}
			setFailures((shown) =>
				shown.length === found.length &&
				shown.every(({ notice, detail }, at) => notice === found[at]?.notice && detail === found[at]?.detail)
					? shown
					: found,
			);
		};
		const name = () => {
			for (const chip of document.querySelectorAll(CHIP)) chip.setAttribute(FILE, nameOf(chip));
		};
		name();
		const stops = [watchFor(CHIP, name), watchWithin('[data-notice="negative"]', read)];
		return () => {
			for (const stop of stops) stop();
			for (const mark of [FILE, REPEATED])
				for (const element of document.querySelectorAll(`[${mark}]`)) element.removeAttribute(mark);
		};
	}, []);
	return failures.map((item) => <Explained key={keyOf(item.notice)} {...item} />);
}

/** The sentence under a failure's title, and a way to the provider's own words. */
function Explained({ notice, sentence, detail }: Failure) {
	const { t } = useMessages(messages);
	const [open, setOpen] = useState(false);
	const id = useId();
	useEffect(() => {
		notice.setAttribute(EXPLAINED, open ? "open" : "");
		return () => notice.removeAttribute(EXPLAINED);
	}, [notice, open]);
	return createPortal(
		<div className={styles.explained} data-quangthai-explanation="">
			<p className={styles.sentence}>{sentence}</p>
			<div className={styles.tools}>
				<button
					aria-controls={id}
					aria-expanded={open}
					className={styles.more}
					onClick={() => setOpen(!open)}
					type="button"
				>
					<svg
						aria-hidden="true"
						width="12"
						height="12"
						viewBox="0 0 16 16"
						fill="none"
						stroke="currentColor"
						strokeWidth="1.5"
					>
						<path d="m6 3 5 5-5 5" />
					</svg>
					{t(open ? "hideDetails" : "showDetails")}
				</button>
				{open && <CopyDetails notice={notice} />}
			</div>
			{/* biome-ignore lint/a11y/noNoninteractiveTabindex: long details scroll independently. */}
			<pre id={id} className={styles.raw} hidden={!open} tabIndex={0}>
				{open ? formattedDetail(detail) : null}
			</pre>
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

// Only the live run's echo of the preceding failed answer is redundant.
// Two genuine failures can have identical provider text.
export function duplicateOf(notice: HTMLElement) {
	const row = notice.closest('[data-row-key^="rf:"]');
	const previous = row?.previousElementSibling;
	if (!previous?.matches('[data-row-key^="fail:"]') || notice.querySelector("[data-notice-action]")) return;
	const before = previous.querySelector<HTMLElement>('[data-notice="negative"]');
	const detail = detailOf(notice);
	return before && detail && detailOf(before) === detail ? previous : undefined;
}

function CopyDetails({ notice }: { notice: HTMLElement }) {
	const { t } = useMessages(messages);
	const [status, setStatus] = useState<"copied" | "failed">();
	useEffect(() => {
		if (!status) return;
		const timeout = setTimeout(() => setStatus(undefined), status === "copied" ? 2000 : 5000);
		return () => clearTimeout(timeout);
	}, [status]);
	const copy = async () => {
		const text = notice.querySelector(":scope > [data-open]")?.textContent;
		if (!text) return;
		try {
			await navigator.clipboard.writeText(text);
			setStatus("copied");
		} catch {
			setStatus("failed");
		}
	};
	return (
		<>
			<button className={styles.more} type="button" onClick={() => void copy()}>
				{t("copyDetails")}
			</button>
			<output>{status ? t(status === "copied" ? "copied" : "messageCopyFailed") : ""}</output>
		</>
	);
}
