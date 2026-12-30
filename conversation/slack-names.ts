// A Slack thread's subagent by its readable name (slack-words.ts) where Pi writes the name itself: its card in the
// conversation, a step that names it, its row in the list of subagents with the words of its buttons, its row in the
// menu of open tabs, and the chip over the composer while it is the only one. Pi's words stay in the page, of no size; what is shown is drawn from an
// attribute (styles/chat.css). In English web.tsx gives Pi most of these sentences; here they are right in any language,
// each in Pi's own words.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { readableWords } from "./slack-words.ts";

const CHIP = "[data-subagents-summary]";
const TIP = '[role="presentation"] > [data-side]';
const CARD = '[data-subagent-card^="slack-"]';
const ROW = '[data-subagents-row^="slack-"]';
const PICK = "[data-pane-pick]";
const MENU = "[data-command-menu]";
const HOSTS = `${CARD}, ${ROW}, ${PICK}, ${MENU}`;
const DIRECT = `bdi, ${TIP}`;
const NAMES = `${CARD} > button, ${ROW} span, ${PICK} span, ${MENU} [role="option"] span, ${DIRECT}`;
/** The attributes that say a name, and where what Pi wrote in them is kept. */
const SAID = { "aria-label": "data-quangthai-label", "aria-placeholder": "data-quangthai-placeholder" } as const;
const SAYING = Object.keys(SAID) as (keyof typeof SAID)[];
const SHOWN = "data-quangthai-name";
const SIZE = "--quangthai-name-size";
const LINE = "--quangthai-name-line";

export function SlackNames() {
	const { locale } = useMessages(messages);
	useLayoutEffect(() => {
		const write = (elements: Iterable<HTMLElement>) => {
			const named = new Map<HTMLElement, string>();
			for (const element of elements) {
				// The words themselves, not what holds them.
				if (element.childElementCount > 0) continue;
				const name = element.textContent;
				const readable = readableWords(name, locale);
				if (readable === name) clear(element);
				else if (element.getAttribute(SHOWN) !== readable) named.set(element, readable);
			}
			// All sizes are read before any is written: in turns, each reading had the page's styles worked out again.
			const sizes = [...named.keys()]
				.filter((element) => !element.hasAttribute(SHOWN))
				.map((element) => {
					const { fontSize, lineHeight } = getComputedStyle(element);
					return { element, size: Number.parseFloat(fontSize), line: Number.parseFloat(lineHeight) };
				});
			if (sizes.length > 0) {
				const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
				for (const { element, size, line } of sizes) {
					element.style.setProperty(SIZE, `${size / root}rem`);
					element.style.setProperty(LINE, `${line / root}rem`);
				}
			}
			for (const [element, readable] of named) element.setAttribute(SHOWN, readable);
		};
		const say = (element: Element) => {
			for (const attribute of SAYING) {
				const raw = element.getAttribute(attribute);
				const readable = raw === null ? raw : readableWords(raw, locale);
				if (raw === null || readable === null || readable === raw) continue;
				element.setAttribute(SAID[attribute], raw);
				element.setAttribute(attribute, readable);
			}
		};
		// A field keeps its place while whom it writes to changes.
		const resaid = new MutationObserver((records) => {
			for (const { target } of records) if (target instanceof Element) say(target);
		});
		resaid.observe(document.body, { subtree: true, attributes: true, attributeFilter: SAYING });
		const chips = new Set<Element>();
		// The chip's name gives way to "Subagents" in the same words.
		const renamed = new MutationObserver(() => {
			for (const chip of chips) writeChip(chip);
		});
		const writeChip = (chip: Element) => {
			write(chip.querySelectorAll<HTMLElement>("span"));
		};
		const read = () => {
			// Ordinary chats have many spans and buttons but no host for a nested Slack label.
			// Check each batch afresh: menus and cards can mount or disappear between reads.
			write(document.querySelectorAll<HTMLElement>(document.querySelector(HOSTS) ? NAMES : DIRECT));
			for (const attribute of SAYING)
				for (const element of document.querySelectorAll(`[${attribute}*="slack-"]`)) say(element);
			for (const chip of chips) if (!chip.isConnected) chips.delete(chip);
			for (const chip of document.querySelectorAll(CHIP)) {
				if (chips.has(chip)) continue;
				chips.add(chip);
				renamed.observe(chip, { characterData: true, childList: true, subtree: true });
				writeChip(chip);
			}
		};
		read();
		const stop = watchFor(
			`[data-subagent-card], [data-subagents-row], [data-pane-pick], [aria-placeholder], bdi, [data-command-menu] [role="option"], ${TIP}, ${CHIP}`,
			read,
		);
		return () => {
			stop();
			renamed.disconnect();
			resaid.disconnect();
			for (const attribute of SAYING)
				for (const element of document.querySelectorAll(`[${SAID[attribute]}]`)) {
					// Pi may have reused the field, even before the observer gets its last turn.
					const raw = element.getAttribute(SAID[attribute]);
					if (raw !== null && element.getAttribute(attribute) === readableWords(raw, locale))
						element.setAttribute(attribute, raw);
					element.removeAttribute(SAID[attribute]);
				}
			for (const element of document.querySelectorAll<HTMLElement>(`[${SHOWN}]`)) clear(element);
		};
	}, [locale]);
	return null;
}

function clear(element: HTMLElement): void {
	if (!element.hasAttribute(SHOWN)) return;
	element.removeAttribute(SHOWN);
	element.style.removeProperty(SIZE);
	element.style.removeProperty(LINE);
}
