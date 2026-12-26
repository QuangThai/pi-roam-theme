// Batch controls beside New. Hiding the panel is separate and never touches these controls.
// Each is closed by its own × in turn, so what may be closed, and what Pi says of it, stays Pi's.

import { Button, IconButton } from "@earendil-works/elanor-react";
import { ConfirmSheet, DeleteIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";

const LIST = "[data-terminals-list]";
const ALL = "[data-terminals-kill]";
const CLOSE = "[data-terminals-ended] [data-terminals-kill]";
/** How long one may take to go, and how often it is looked at. */
const WAIT = 5000;
const LOOK = 50;

type List = { readonly list: Element; readonly head: Element; readonly count: number; readonly total: number };

export function EndedTerminals() {
	const [lists, setLists] = useState<readonly List[]>([]);
	useEffect(() => {
		const find = () =>
			setLists((last) => {
				const next = [...document.querySelectorAll(LIST)].flatMap((list) => {
					const head = list.firstElementChild;
					const count = list.querySelectorAll(CLOSE).length;
					const total = list.querySelectorAll(ALL).length;
					return head === null ? [] : [{ head, list, count, total }];
				});
				return next.length === last.length &&
					next.every(
						(one, i) =>
							one.head === last[i]?.head && one.count === last[i]?.count && one.total === last[i]?.total,
					)
					? last
					: next;
			});
		const observer = new MutationObserver(find);
		const attach = () => {
			observer.disconnect();
			for (const list of document.querySelectorAll(LIST))
				observer.observe(list, { subtree: true, childList: true, attributeFilter: ["data-terminals-ended"] });
			find();
		};
		attach();
		const stop = watchFor(LIST, attach);
		return () => {
			stop();
			observer.disconnect();
		};
	}, []);
	return lists.map((props, i) => createPortal(<Batch {...props} />, props.head, String(i)));
}

function Batch({ list, count, total }: List) {
	const { t } = useMessages(messages);
	const [closing, setClosing] = useState(false);
	const [asked, ask] = useState<readonly { id: string; name: string }[]>();
	const confirmed = useRef(false);
	const snapshot = (selector: string) =>
		[...list.querySelectorAll<HTMLElement>(selector)].map((one) => one.dataset.terminalsKill ?? "").filter(Boolean);
	const close = async (ids: readonly string[], ended: boolean) => {
		setClosing(true);
		try {
			for (const id of ids) if (!(await closeOne(list, id, ended))) break;
		} finally {
			setClosing(false);
		}
	};
	const label = t("closeTerminals", total);
	return (
		<>
			{count >= 2 ? (
				<Button
					data-quangthai-close-ended=""
					density="compact"
					hierarchy="tertiary"
					onClick={() => void close(snapshot(CLOSE), true)}
					disabled={closing}
					semantic="neutral"
				>
					{t("closeEnded", count)}
				</Button>
			) : null}
			{total >= 2 && count < total ? (
				<IconButton
					aria-label={label}
					title={label}
					data-quangthai-close-terminals=""
					disabled={closing}
					onClick={() =>
						ask(
							snapshot(ALL).map((id) => {
								const row = list.querySelector<HTMLElement>(`[data-terminals-item="${CSS.escape(id)}"]`);
								return {
									id,
									name: row?.querySelector<HTMLElement>("[title]")?.title || row?.innerText.trim() || id,
								};
							}),
						)
					}
				>
					<DeleteIcon />
				</IconButton>
			) : null}
			{asked ? (
				<ConfirmSheet
					title={t("closeTerminals", asked.length)}
					text={t("terminalWarning")}
					act={t("stopTerminals")}
					data={{ "data-quangthai-confirm-terminals": "" }}
					onConfirm={async () => {
						confirmed.current = true;
					}}
					onClose={() => {
						ask(undefined);
						if (confirmed.current) {
							confirmed.current = false;
							void close(
								asked.map((item) => item.id),
								false,
							);
						}
					}}
				>
					<ul data-quangthai-terminal-names="">
						{asked.map((item) => (
							<li key={item.id}>{item.name}</li>
						))}
					</ul>
				</ConfirmSheet>
			) : null}
		</>
	);
}

/** Presses the × of `terminal` once it may be pressed; whether it went. */
async function closeOne(list: Element, terminal: string, ended: boolean): Promise<boolean> {
	let pressed = false;
	let accepted = false;
	for (let waited = 0; waited < WAIT; waited += LOOK) {
		if (!list.isConnected) return false;
		// Windows reports even an idle shell as possibly busy. The destructive
		// confirmation covered only the named ids, never an unrelated Pi prompt.
		const busy = document.querySelector<HTMLElement>("[data-terminals-busy]");
		if (busy) {
			if (ended || !pressed || busy.dataset.terminalsBusy !== terminal) return false;
			const go = busy.querySelector<HTMLButtonElement>("[data-things-confirm-go]");
			if (!accepted && go && !go.disabled && go.getAttribute("aria-disabled") !== "true") {
				accepted = true;
				go.click();
			}
		}
		const button = list.querySelector<HTMLButtonElement>(
			`${ended ? "[data-terminals-ended] " : ""}[data-terminals-kill="${CSS.escape(terminal)}"]`,
		);
		if (button === null && !busy) return true;
		if (button && !pressed && !button.disabled && button.getAttribute("aria-disabled") !== "true") {
			button.click();
			pressed = true;
		}
		await new Promise((go) => setTimeout(go, LOOK));
	}
	return false;
}
