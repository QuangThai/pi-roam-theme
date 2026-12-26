// Batch controls beside New. Hiding the panel is separate and never touches these controls.
// Each is closed by its own × in turn, so what may be closed, and what Pi says of it, stays Pi's.

import { Button, IconButton } from "@earendil-works/elanor-react";
import { DeleteIcon, SheetFrame, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useDialog } from "@earendil-works/pi-roam/v1/web/kit";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";

const LIST = "[data-terminals-list]";
const ALL = "[data-terminals-kill]";
const CLOSE = "[data-terminals-ended] [data-terminals-kill]";
/** How long one may take to go, and how often it is looked at. */
const WAIT = 5000;
const LOOK = 50;

type List = {
	readonly portalId: number;
	readonly list: Element;
	readonly head: Element;
	readonly count: number;
	readonly total: number;
};

// A badge or a batch button can come or go without changing how many
// terminals can be closed. The list's direct children also include its head.
function affectsControls({ target, type, addedNodes, removedNodes }: MutationRecord) {
	if (type === "attributes" || (target instanceof Element && target.matches(LIST))) return true;
	for (const nodes of [addedNodes, removedNodes]) {
		for (const node of nodes) {
			if (node instanceof Element && (node.matches(ALL) || node.querySelector(ALL))) return true;
		}
	}
	return false;
}

export function EndedTerminals() {
	const [lists, setLists] = useState<readonly List[]>([]);
	useEffect(() => {
		// Closing a neighbouring pane must not reset a confirmation or a batch in progress.
		const keys = new WeakMap<Element, number>();
		let nextKey = 0;
		const find = (found: NodeListOf<Element>) =>
			setLists((last) => {
				const next = [...found].flatMap((list) => {
					const head = list.firstElementChild;
					if (!head) return [];
					let key = keys.get(head);
					if (key === undefined) {
						key = ++nextKey;
						keys.set(head, key);
					}
					const count = list.querySelectorAll(CLOSE).length;
					const total = list.querySelectorAll(ALL).length;
					return [{ portalId: key, head, list, count, total }];
				});
				return next.length === last.length &&
					next.every(
						(one, i) =>
							one.head === last[i]?.head && one.count === last[i]?.count && one.total === last[i]?.total,
					)
					? last
					: next;
			});
		const observer = new MutationObserver((records) => {
			if (records.some(affectsControls)) find(document.querySelectorAll(LIST));
		});
		const attach = () => {
			observer.disconnect();
			const found = document.querySelectorAll(LIST);
			for (const list of found)
				observer.observe(list, { subtree: true, childList: true, attributeFilter: ["data-terminals-ended"] });
			find(found);
		};
		attach();
		const stop = watchFor(LIST, attach);
		return () => {
			stop();
			observer.disconnect();
		};
	}, []);
	return lists.map((props) => <Batch key={props.portalId} {...props} />);
}

function Batch({ list, head, count, total }: List) {
	const { t } = useMessages(messages);
	const [progress, setProgress] = useState<string>();
	const [interrupted, setInterrupted] = useState(false);
	const [asked, ask] = useState<readonly Target[]>();
	// Progress replaces the trigger. When it is gone the browser drops focus
	// onto the document. Do not take it back from a user who already moved on.
	const restore = useRef(false);
	useLayoutEffect(() => {
		if (progress || !restore.current) return;
		restore.current = false;
		if (document.activeElement !== document.body || document.querySelector("[data-terminals-busy]")) return;
		const target =
			(interrupted ? list.querySelector<HTMLElement>("[data-quangthai-terminal-error]") : null) ??
			list.querySelector<HTMLElement>("[data-terminals-item][data-current]") ??
			list.querySelector<HTMLElement>("[data-terminals-new]");
		target?.focus({ preventScroll: true });
	}, [progress, interrupted, list]);
	const snapshot = (selector: string) =>
		[...list.querySelectorAll<HTMLElement>(selector)].map((one) => one.dataset.terminalsKill ?? "").filter(Boolean);
	const close = async (ids: readonly string[], ended: boolean) => {
		setInterrupted(false);
		try {
			for (const [index, id] of ids.entries()) {
				setProgress(`${index + 1}/${ids.length}`);
				if (!(await closeOne(list, id, ended))) {
					setInterrupted(true);
					break;
				}
			}
		} finally {
			restore.current = true;
			setProgress(undefined);
		}
	};
	// Keep state through a shrinking list but skip React's delegated listeners on unused headers.
	if (total < 2 && !asked && !progress && !interrupted) return null;
	const label = t("closeTerminals", total);
	return createPortal(
		<>
			{progress ? (
				<output data-quangthai-terminal-progress="">
					{t("terminalClosing")} {progress}
				</output>
			) : null}
			{interrupted ? (
				<button
					type="button"
					data-quangthai-terminal-error=""
					onClick={() => {
						restore.current = true;
						setInterrupted(false);
					}}
				>
					{t("terminalInterrupted")} ×
				</button>
			) : null}
			{!progress && count >= 2 ? (
				<Button
					data-quangthai-close-ended=""
					density="compact"
					hierarchy="tertiary"
					onClick={() => void close(snapshot(CLOSE), true)}
					semantic="neutral"
				>
					{t("closeEnded", count)}
				</Button>
			) : null}
			{!progress && total >= 2 && count < total ? (
				<IconButton
					aria-label={label}
					title={label}
					data-quangthai-close-terminals=""
					onClick={() =>
						ask(
							snapshot(ALL).map((id) => {
								const row = list.querySelector<HTMLElement>(`[data-terminals-item="${CSS.escape(id)}"]`);
								return {
									id,
									current: row?.hasAttribute("data-current") ?? false,
									ended: row?.hasAttribute("data-terminals-ended") ?? false,
									name: row?.querySelector<HTMLElement>("[title]")?.title || row?.textContent?.trim() || id,
								};
							}),
						)
					}
				>
					<DeleteIcon />
				</IconButton>
			) : null}
			{asked ? (
				<ChooseTerminals
					targets={asked}
					done={(ids) => {
						ask(undefined);
						if (ids.length) void close(ids, false);
					}}
				/>
			) : null}
		</>,
		head,
	);
}

type Target = { readonly id: string; readonly name: string; readonly current: boolean; readonly ended: boolean };

function ChooseTerminals({
	targets,
	done,
}: {
	readonly targets: readonly Target[];
	readonly done: (ids: readonly string[]) => void;
}) {
	const { t } = useMessages(messages);
	const approved = useRef<readonly string[]>([]);
	const { sheet, open } = useDialog(() => done(approved.current));
	const [selected, select] = useState(() => new Set(targets.map((item) => item.id)));
	if (!open) return null;
	const all = selected.size === targets.length;
	return (
		<SheetFrame title={t("terminalTitle")} onClose={sheet.close}>
			<div data-quangthai-confirm-terminals="">
				<p>{t("terminalWarning")}</p>
				<label>
					<input
						type="checkbox"
						checked={all}
						ref={(node) => {
							if (node) node.indeterminate = !all && selected.size > 0;
						}}
						onChange={() => select(new Set(all ? [] : targets.map((item) => item.id)))}
					/>
					{t("terminalAll")}
					<small aria-live="polite">
						{selected.size} / {targets.length}
					</small>
				</label>
				<div data-quangthai-terminal-names="">
					{targets.map((item) => (
						<label key={item.id}>
							<input
								type="checkbox"
								checked={selected.has(item.id)}
								onChange={() => {
									const next = new Set(selected);
									if (!next.delete(item.id)) next.add(item.id);
									select(next);
								}}
							/>
							<span>{item.name}</span>
							{item.ended || item.current ? (
								<small>{item.ended ? t("terminalEnded") : t("terminalCurrent")}</small>
							) : null}
						</label>
					))}
				</div>
				<div data-quangthai-terminal-actions="">
					<Button hierarchy="secondary" onClick={sheet.close}>
						{t("terminalCancel")}
					</Button>
					<Button
						semantic="negative"
						disabled={!selected.size}
						onClick={() => {
							approved.current = targets.filter((item) => selected.has(item.id)).map((item) => item.id);
							sheet.close();
						}}
					>
						{all ? t("stopTerminals") : t("terminalSelected")}
					</Button>
				</div>
			</div>
		</SheetFrame>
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
