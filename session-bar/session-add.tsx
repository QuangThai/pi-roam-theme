// The + of a session whose conversation stands alone, in the window's top bar beside Changes and Terminal. Pi's own ends
// a row of tabs, which there is none of then: that row is not shown (styles/touches.css), so the session's name has all the room,
// and the keyboard goes through the bar's buttons in the order they are seen. What it offers is as in Pi's menu.

import { IconButton } from "@earendil-works/elanor-react";
import { messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import { AddIcon, Menu, useKindIcon, useMessages, usePopup } from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem, useTitleRow } from "@earendil-works/pi-roam/v1/web/chrome";
import type { SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useLayoutEffect } from "react";
import { Tip } from "../page/tip.tsx";
import styles from "./session-add.module.css";

/** Whether a + has anything to offer: a view, a thing not open, a new one, or why the things can't be told. */
export const canAdd = ({ entries, things, make }: SessionTabs): boolean =>
	entries.length > 0 ||
	make !== undefined ||
	things.kind === "failed" ||
	(things.kind === "ready" && things.rows.length > 0);

/** The + in the bar, while nothing is open beside the conversation; with more, each row of tabs ends in Pi's own. */
export function BarAdd({ tabs }: { readonly tabs: SessionTabs }) {
	// Only in the window's own row: elsewhere (a session shown inside another view) Pi's tabs and their + stay.
	const row = useTitleRow();
	if (row === null || tabs.views.length > 1 || !canAdd(tabs)) return null;
	return (
		<TitleBarItem id="quangthai.theme.add">
			<Add tabs={tabs} />
		</TitleBarItem>
	);
}

/** On the page's root while the + is in the bar: the conversation's own row of tabs is not shown then. */
const IN_BAR = "data-quangthai-bar-add";
let mounted = 0;

function Add({ tabs }: { readonly tabs: SessionTabs }) {
	useLayoutEffect(() => {
		const root = document.documentElement;
		mounted++;
		root.toggleAttribute(IN_BAR, true);
		return () => {
			mounted--;
			// Switching sessions replaces the button in the same React commit.
			// Keep the single-tab strip hidden throughout that handoff.
			queueMicrotask(() => {
				if (mounted === 0) root.removeAttribute(IN_BAR);
			});
		};
	}, []);
	const { t } = useMessages(codingMessages);
	const popup = usePopup();
	const unopened = tabs.things.kind === "ready" && tabs.things.rows.length > 0;
	const says = t(unopened ? "addViewUnopened" : "addView");
	return (
		<Menu.Root popup={popup}>
			<Tip says={says}>
				<Menu.Trigger
					render={
						<IconButton
							aria-label={says}
							className={styles.add}
							data-coding-add=""
							data-quangthai-add=""
							hierarchy="tertiary"
						/>
					}
				>
					<AddIcon />
					{unopened ? <span aria-hidden="true" className={styles.dot} data-coding-add-unopened="" /> : null}
				</Menu.Trigger>
			</Tip>
			<Menu.Portal>
				<Menu.Positioner align="end" sideOffset={4}>
					<Menu.Popup className={styles.menu} data-coding-add-menu="">
						<Choices tabs={tabs} />
					</Menu.Popup>
				</Menu.Positioner>
			</Menu.Portal>
		</Menu.Root>
	);
}

/** Drawn only while the menu is open. */
function Choices({ tabs: { entries, things, make, open } }: { readonly tabs: SessionTabs }) {
	const { t } = useMessages(codingMessages);
	const iconOf = useKindIcon();
	const rows = things.kind === "ready" ? things.rows : [];
	const listed = rows.length > 0 || things.kind === "failed";
	return (
		<>
			{entries.map(({ part, title, icon: Icon }) => (
				<Menu.Item
					data-coding-add-item={part}
					icon={<Icon />}
					key={part}
					onClick={() => open({ kind: "part", part })}
				>
					{title}
				</Menu.Item>
			))}
			{entries.length > 0 && listed ? <Menu.Separator /> : null}
			{things.kind === "failed" ? <Menu.Item disabled>{`${t("thingsFailed")} ${things.error}`}</Menu.Item> : null}
			{rows.map(({ thing, kind, name }) => {
				const Icon = iconOf(kind);
				return (
					<Menu.Item
						data-coding-add-thing={thing}
						data-ink-kind={kind}
						icon={<Icon />}
						key={thing}
						onClick={() => open({ kind: "thing", thing })}
						title={name}
					>
						{name}
					</Menu.Item>
				);
			})}
			{make !== undefined && (entries.length > 0 || listed) ? <Menu.Separator /> : null}
			{make === undefined ? null : (
				<Menu.Item data-coding-add-new="" icon={<AddIcon />} onClick={make}>
					{t("newThing")}
				</Menu.Item>
			)}
		</>
	);
}
