// A message from Slack as a person reads it (slack-words.ts): where it came from in a small line, then what was written.
// What the plugin asks an agent about a thread is said in a sentence, its own words behind Show details.
// Pi's own paragraph stays in the page, unseen, and this one stands before it; with the plugin off nothing is left.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import styles from "./slack-messages.module.css";
import { type SlackRequest, slackMessage, slackRequest, started, withoutIds } from "./slack-words.ts";

/** The words of a message somebody else sent, not an answer's Markdown. */
const WORDS = '[data-transcript-user]:not([data-transcript-user="own"]) p:not([data-quangthai-slack])';
const HIDDEN = "data-quangthai-slack-raw";

function header(parent: Element) {
	const first = parent.querySelector(":scope > p:not([data-quangthai-slack])");
	const text = first?.textContent ?? "";
	const request = slackRequest(text);
	return { first, request, message: request ? undefined : slackMessage(text) };
}

export function SlackMessages() {
	const { t, locale } = useMessages(messages);
	useLayoutEffect(() => {
		/** By Pi's paragraph, what stands before it. */
		const shown = new Map<HTMLElement, HTMLElement>();
		const read = () => {
			// Sibling paragraphs share a header, which can change between batches.
			const headers = new Map<Element, ReturnType<typeof header>>();
			for (const [words, instead] of shown)
				if (!words.isConnected) {
					instead.remove();
					shown.delete(words);
				}
			for (const words of document.querySelectorAll<HTMLElement>(WORDS)) {
				// Words with a chip in them are Pi's to draw.
				const parent = words.parentElement;
				if (!parent || shown.has(words) || words.childElementCount > 0) continue;
				let info = headers.get(parent);
				if (!info) {
					info = header(parent);
					headers.set(parent, info);
				}
				const { first, request, message } = info;
				if (request !== undefined) {
					if (words === first) stand(words, requested(request, words));
					continue;
				}
				if (message === undefined) continue;
				const text = words === first ? message.text : withoutIds(words.textContent);
				const instead = paragraph(words);
				if (words === first) instead.append(fromLine(`#${message.channel} · ${t("slackMessages", message.count)}`));
				instead.append(text);
				stand(words, instead);
			}
		};
		const stand = (words: HTMLElement, instead: HTMLElement) => {
			words.before(instead);
			words.setAttribute(HIDDEN, "");
			shown.set(words, instead);
		};
		const requested = ({ asks, channel, seconds }: SlackRequest, words: HTMLElement) => {
			const instead = paragraph(words);
			const more = document.createElement("button");
			more.type = "button";
			more.className = styles.more ?? "";
			const say = (open: boolean) => {
				more.textContent = t(open ? "hideDetails" : "showDetails");
				more.setAttribute("aria-expanded", `${open}`);
			};
			say(false);
			more.addEventListener("click", () => say(!words.toggleAttribute(HIDDEN)));
			const said = t(asks === "start" ? "slackStart" : "slackAnswer");
			instead.append(fromLine(`#${channel} · ${started(seconds, locale)}`), said, more);
			return instead;
		};
		read();
		const stop = watchFor(WORDS, read);
		return () => {
			stop();
			for (const [words, instead] of shown) {
				instead.remove();
				words.removeAttribute(HIDDEN);
			}
		};
	}, [t, locale]);
	return null;
}

function paragraph(like: HTMLElement): HTMLElement {
	const made = document.createElement("p");
	made.dataset.quangthaiSlack = "";
	made.className = like.className;
	return made;
}

function fromLine(text: string): HTMLElement {
	const from = document.createElement("span");
	from.className = styles.from ?? "";
	from.textContent = text;
	return from;
}
