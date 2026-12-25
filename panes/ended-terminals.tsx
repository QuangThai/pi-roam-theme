// The terminals of a session that ended, closed all at once: over their list, beside New, where there are two or more.
// Each is closed by its own × in turn, so what may be closed, and what Pi says of it, stays Pi's.

import { Button } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchWithin } from "../page/watch.ts";

const LIST = "[data-terminals-list]";
const CLOSE = "[data-terminals-ended] [data-terminals-kill]";
/** How long one may take to go, and how often it is looked at. */
const WAIT = 5000;
const LOOK = 50;

type List = { readonly list: Element; readonly head: Element; readonly count: number };

export function EndedTerminals() {
	const [lists, setLists] = useState<readonly List[]>([]);
	useEffect(
		() =>
			watchWithin(LIST, (found) =>
				setLists((last) => {
					const next = [...found].flatMap((list) => {
						const head = list.firstElementChild;
						const count = list.querySelectorAll(CLOSE).length;
						return head === null || count < 2 ? [] : [{ list, head, count }];
					});
					const same = (one: List, at: number) => one.head === last[at]?.head && one.count === last[at]?.count;
					return next.length === last.length && next.every(same) ? last : next;
				}),
			),
		[],
	);
	return lists.map(({ list, head, count }, at) =>
		createPortal(<CloseEnded count={count} list={list} />, head, `${at}`),
	);
}

function CloseEnded({ list, count }: { readonly list: Element; readonly count: number }) {
	const { t } = useMessages(messages);
	const [closing, setClosing] = useState(false);
	const here = useRef(true);
	useEffect(() => {
		here.current = true;
		return () => {
			here.current = false;
		};
	}, []);
	const close = async () => {
		setClosing(true);
		// Those ended now: one that ends meanwhile was not asked about.
		const asked = [...list.querySelectorAll<HTMLElement>(CLOSE)].map((one) => one.dataset.terminalsKill ?? "");
		for (const terminal of asked) if (!(await closeOne(list, terminal))) break;
		if (here.current) setClosing(false);
	};
	return (
		<Button
			data-quangthai-close-ended=""
			density="compact"
			hierarchy="tertiary"
			onClick={() => void close()}
			pending={closing}
			semantic="neutral"
		>
			{t("closeEnded", count)}
		</Button>
	);
}

/** Presses the × of `terminal` once it may be pressed; whether it went. */
async function closeOne(list: Element, terminal: string): Promise<boolean> {
	let pressed = false;
	for (let waited = 0; waited < WAIT; waited += LOOK) {
		if (!list.isConnected) return false;
		const button = list.querySelector<HTMLButtonElement>(
			`[data-terminals-ended] [data-terminals-kill="${CSS.escape(terminal)}"]`,
		);
		if (button === null) return true;
		if (!pressed && !button.disabled && button.getAttribute("aria-disabled") !== "true") {
			button.click();
			pressed = true;
		}
		await new Promise((go) => setTimeout(go, LOOK));
	}
	return false;
}
