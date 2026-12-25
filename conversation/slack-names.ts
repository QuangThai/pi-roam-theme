// A Slack thread's subagent by its readable name (slack-words.ts) where Pi writes the name itself: its card in the
// conversation, its row in the list of subagents, and the chip over the composer while it is the only one. Pi's words
// stay in the page, of no size; the name shown is drawn from an attribute (styles/chat.css).

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { readableName } from "./slack-words.ts";

const CHIP = "[data-subagents-summary]";
const NAMES = '[data-subagent-card^="slack-"] > button, [data-subagents-row^="slack-"] span';
const SHOWN = "data-quangthai-name";
const SIZE = "--quangthai-name-size";
const LINE = "--quangthai-name-line";

export function SlackNames() {
	const { locale } = useMessages(messages);
	useLayoutEffect(() => {
		const write = (element: HTMLElement) => {
			// The words themselves, not what holds them.
			if (element.childElementCount > 0) return;
			const name = element.textContent;
			const readable = readableName(name, locale);
			if (readable === name) clear(element);
			else if (element.getAttribute(SHOWN) !== readable) {
				if (!element.hasAttribute(SHOWN)) {
					const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
					const { fontSize, lineHeight } = getComputedStyle(element);
					element.style.setProperty(SIZE, `${Number.parseFloat(fontSize) / root}rem`);
					element.style.setProperty(LINE, `${Number.parseFloat(lineHeight) / root}rem`);
				}
				element.setAttribute(SHOWN, readable);
			}
		};
		const chips = new Set<Element>();
		// The chip's name gives way to "Subagents" in the same words.
		const renamed = new MutationObserver(() => {
			for (const chip of chips) writeChip(chip);
		});
		const writeChip = (chip: Element) => {
			for (const words of chip.querySelectorAll<HTMLElement>("span")) write(words);
		};
		const read = () => {
			for (const element of document.querySelectorAll<HTMLElement>(NAMES)) write(element);
			for (const chip of chips) if (!chip.isConnected) chips.delete(chip);
			for (const chip of document.querySelectorAll(CHIP)) {
				if (chips.has(chip)) continue;
				chips.add(chip);
				renamed.observe(chip, { characterData: true, childList: true, subtree: true });
				writeChip(chip);
			}
		};
		read();
		const stop = watchFor(`[data-subagent-card], [data-subagents-row], ${CHIP}`, read);
		return () => {
			stop();
			renamed.disconnect();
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
