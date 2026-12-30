// A session's tabs on a phone, in place of Pi's strip (`SessionStripView`). With nothing open beside the conversation
// there is no strip: a row saying "Chat" alone only took height, so its + stands in the title bar. With more, the strip is
// as Pi draws it: Chat first, the others scrolling between it and the +, a × on the one shown. The attributes are Pi's.

import { IconButton, Tabs } from "@earendil-works/elanor-react";
import { messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import {
	AddIcon,
	ChoiceRow,
	CloseIcon,
	ErrorLine,
	RowList,
	RowSheet,
	useKindIcon,
	useMessages,
} from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import type { SessionTab, SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { PaneTabMenu } from "@earendil-works/pi-roam/v1/web/layout";
import { useLayoutEffect, useRef, useState } from "react";
import { readableName } from "../conversation/slack-words.ts";
import { closeFromButton, closeFromKey } from "../panes/tab-close.ts";
import { wheelAcross } from "../panes/tab-in-view.ts";
import { filePrefix } from "../panes/tab-name.ts";
import { canAdd } from "./session-add.tsx";
import { BarShare } from "./session-share.tsx";
import styles from "./session-strip.module.css";

export function SessionStrip({ tabs }: { readonly tabs: SessionTabs }) {
	const { t, locale } = useMessages(codingMessages);
	const names = tabs.views.map((tab) => tab.pane);
	const [chat, ...views] = tabs.views;
	const row = useRow(views, tabs.shown);
	if (chat === undefined) return null;
	const add = canAdd(tabs) ? <Add tabs={tabs} /> : null;
	if (views.length === 0)
		return (
			<>
				<BarShare />
				{add && <TitleBarItem id="quangthai.theme.add">{add}</TitleBarItem>}
			</>
		);
	return (
		<div className={styles.strip} data-coding-strip="">
			<BarShare />
			<Tabs.List aria-label={t("views")} className={styles.list}>
				<Tab tab={chat} tabs={tabs} />
				<div className={styles.views} data-coding-strip-views="" ref={row}>
					{views.map((view) => (
						<Tab key={view.pane} tab={view} tabs={tabs} />
					))}
				</div>
			</Tabs.List>
			{add}
			<PaneTabMenu
				onClose={tabs.close}
				onShow={(pane) => {
					if (pane === tabs.shown) reveal(row.current?.querySelector("[data-active]"));
					else tabs.show(pane);
				}}
				shown={tabs.shown}
				tabs={tabs.views.map((view) => ({
					...view,
					title: filePrefix(view.pane, names) + readableName(view.title, locale),
				}))}
			/>
		</div>
	);
}

function Tab({ tab, tabs }: { readonly tab: SessionTab; readonly tabs: SessionTabs }) {
	const { t, locale } = useMessages(codingMessages);
	const closeTab = () => tabs.close([tab.pane]);
	const title =
		filePrefix(
			tab.pane,
			tabs.views.map((view) => view.pane),
		) + readableName(tab.title, locale);
	return (
		<span
			className={styles.tab}
			data-active={tab.shown ? "" : undefined}
			data-coding-chip={tab.pane}
			data-coding-pending={tab.pending ? "" : undefined}
		>
			<Tabs.Tab
				className={styles.button}
				onClick={(event) => {
					if (tab.shown) reveal(event.currentTarget.parentElement);
					else tabs.show(tab.pane);
				}}
				onKeyDown={(event) => {
					if (tab.closable) closeFromKey(event, closeTab);
				}}
				onDoubleClick={() => tabs.keep(tab.pane)}
				title={title}
				value={tab.pane}
			>
				<span className={styles.title}>{title}</span>
				{tab.unseen ? (
					<>
						<span className={styles.heard}>, {t("unseen")}</span>
						<span aria-hidden="true" className={styles.unseen} data-coding-unseen={tab.pane} />
					</>
				) : null}
			</Tabs.Tab>
			{tab.shown && tab.closable ? (
				<IconButton
					aria-label={t("closeView", title)}
					className={styles.close}
					data-coding-chip-close={tab.pane}
					onClick={(event) => {
						// The second tap of a double tap, which keeps a tab, can land on the × that just came under it.
						if (event.detail > 1) tabs.keep(tab.pane);
						else closeFromButton(event, closeTab);
					}}
				>
					<CloseIcon />
				</IconButton>
			) : null}
		</span>
	);
}

/** The +: the views and the session's things in one sheet, then New… where the reader may make one. */
function Add({ tabs }: { readonly tabs: SessionTabs }) {
	const { t } = useMessages(codingMessages);
	const iconOf = useKindIcon();
	const [open, setOpen] = useState(false);
	// New… asked: its own sheet opens once this one ended, so it takes the history entry this one leaves.
	const making = useRef(false);
	const { entries, things, make } = tabs;
	const rows = things.kind === "ready" ? things.rows : [];
	return (
		<>
			<IconButton
				aria-haspopup="dialog"
				aria-label={t(rows.length > 0 ? "addViewUnopened" : "addView")}
				data-coding-add=""
				onClick={() => setOpen(true)}
			>
				<AddIcon />
				{rows.length > 0 ? <span aria-hidden="true" className={styles.dot} data-coding-add-unopened="" /> : null}
			</IconButton>
			{open ? (
				<RowSheet
					Icon={AddIcon}
					line={null}
					onClose={() => {
						setOpen(false);
						if (making.current) make?.();
						making.current = false;
					}}
					title={t("add")}
				>
					{({ close }) => (
						<div className={styles.choices} data-coding-add-menu="">
							<RowList>
								{entries.map(({ part, title, icon }) => (
									<ChoiceRow
										data={{ "data-coding-add-item": part }}
										Icon={icon}
										key={part}
										name={title}
										onChoose={() => {
											// The sheet's history entry goes first: opening a view may replace the one under it.
											close();
											tabs.open({ kind: "part", part });
										}}
									/>
								))}
								{rows.map(({ thing, name, kind }) => (
									<ChoiceRow
										data={{ "data-coding-add-thing": thing, "data-ink-kind": kind }}
										Icon={iconOf(kind)}
										key={thing}
										name={name}
										onChoose={() => {
											close();
											tabs.open({ kind: "thing", thing });
										}}
									/>
								))}
								{make === undefined ? null : (
									<ChoiceRow
										data={{ "data-coding-add-new": "" }}
										Icon={AddIcon}
										name={t("newThing")}
										onChoose={() => {
											making.current = true;
											close();
										}}
									/>
								)}
							</RowList>
							{things.kind === "failed" ? <ErrorLine text={`${t("thingsFailed")} ${things.error}`} /> : null}
						</div>
					)}
				</RowSheet>
			) : null}
		</>
	);
}

/** The scrolling tabs: the shown one, or one that just got something unseen, brought into view; faded where more follow. */
function useRow(views: readonly SessionTab[], shown: SessionTabs["shown"]) {
	const row = useRef<HTMLDivElement>(null);
	const panes = views.map(({ pane }) => pane).join("\n");
	const unseen = views
		.filter((view) => view.unseen)
		.map(({ pane }) => pane)
		.join("\n");
	const before = useRef<readonly string[] | undefined>(undefined);
	// biome-ignore lint/correctness/useExhaustiveDependencies: which tabs there are and which one shows move the row.
	useLayoutEffect(() => {
		const list = row.current;
		if (list === null) return;
		// On a page just opened the tab in its address comes first.
		const now = unseen === "" ? [] : unseen.split("\n");
		const fresh = before.current && now.findLast((pane) => !before.current?.includes(pane));
		before.current = now;
		const active = list.querySelector("[data-active]");
		// A background update must never push the current tab and its close
		// button out of view. Chat is pinned outside the scroller.
		const target =
			active ?? (fresh === undefined ? null : list.querySelector(`[data-coding-chip="${CSS.escape(fresh)}"]`));
		const mark = () => {
			const offset = Math.abs(list.scrollLeft);
			list.toggleAttribute("data-fade-start", offset > 1);
			list.toggleAttribute("data-fade-end", offset + list.clientWidth < list.scrollWidth - 1);
			if (active === null) return;
			const tab = active.getBoundingClientRect();
			const box = list.getBoundingClientRect();
			active.toggleAttribute("data-clipped", tab.left < box.left - 1 || tab.right > box.right + 1);
		};
		// Titles load after their tabs.
		const resized = new ResizeObserver(() => {
			reveal(target);
			mark();
		});
		resized.observe(list);
		for (const tab of list.children) resized.observe(tab);
		const stopWheel = wheelAcross(list);
		list.addEventListener("scroll", mark, { passive: true });
		return () => {
			stopWheel();
			resized.disconnect();
			list.removeEventListener("scroll", mark);
		};
	}, [shown, panes, unseen]);
	return row;
}

const reveal = (tab: Element | null | undefined) => tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
