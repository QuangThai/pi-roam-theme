// A message from Slack as a person reads it (slack-words.ts): where it came from in a small line, then what was written.
// Pi's own paragraph stays in the page, unseen, and this one stands before it; with the plugin off nothing is left.

import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import styles from "./slack-messages.module.css";
import { slackMessage, withoutIds } from "./slack-words.ts";

/** The words of a message somebody else sent, not an answer's Markdown. */
const WORDS = '[data-transcript-user]:not([data-transcript-user="own"]) p:not([data-quangthai-slack])';
const HIDDEN = "data-quangthai-slack-raw";

export function SlackMessages() {
	const { t } = useMessages(messages);
	useLayoutEffect(() => {
		/** By Pi's paragraph, what stands before it. */
		const shown = new Map<HTMLElement, HTMLElement>();
		const read = () => {
			for (const [words, instead] of shown)
				if (!words.isConnected) {
					instead.remove();
					shown.delete(words);
				}
			for (const words of document.querySelectorAll<HTMLElement>(WORDS)) {
				// Words with a chip in them are Pi's to draw.
				if (shown.has(words) || words.childElementCount > 0) continue;
				const first = words.parentElement?.querySelector(":scope > p:not([data-quangthai-slack])");
				const message = first ? slackMessage(first.textContent) : undefined;
				if (message === undefined) continue;
				const text = words === first ? message.text : withoutIds(words.textContent);
				const instead = document.createElement("p");
				instead.dataset.quangthaiSlack = "";
				instead.className = words.className;
				if (words === first) {
					const from = document.createElement("span");
					from.className = styles.from ?? "";
					from.textContent = `#${message.channel} · ${t("slackMessages", message.count)}`;
					instead.append(from);
				}
				instead.append(text);
				words.before(instead);
				words.setAttribute(HIDDEN, "");
				shown.set(words, instead);
			}
		};
		read();
		const stop = watchFor("[data-transcript-user] p", read);
		return () => {
			stop();
			for (const [words, instead] of shown) {
				instead.remove();
				words.removeAttribute(HIDDEN);
			}
		};
	}, [t]);
	return null;
}
