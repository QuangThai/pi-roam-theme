// A pane's tab, as Pi draws it, with a menu on right click that says what a tab can do: keep a preview open, show a file
// in Files, copy its path, and five ways to close. Group actions appear only when there is a group.

import { IconButton, Tabs } from "@earendil-works/elanor-react";
import { checkValue, lastName, type SessionId, segmentsPath } from "@earendil-works/pi-roam/v1";
import { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { messages as filesMessages } from "@earendil-works/pi-roam/v1/files";
import type { MentionTypeName } from "@earendil-works/pi-roam/v1/mentions";
import {
	ChatBubbleIcon,
	CloseIcon,
	ContextMenu,
	FolderOpenIcon,
	KeepIcon,
	useMessages,
	usePopup,
} from "@earendil-works/pi-roam/v1/web";
import { useSessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { FilesPane } from "@earendil-works/pi-roam/v1/web/files";
import { messages as layoutMessages, type PaneTabProps } from "@earendil-works/pi-roam/v1/web/layout";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useSessionSide } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, type RefObject, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { readableName } from "../conversation/slack-words.ts";
import { messages } from "../messages.ts";
import { SessionBar } from "../session-bar/session-bar.tsx";
import { FileActions } from "./file-menu.tsx";
import styles from "./pane-tab.module.css";
import { relativePath } from "./relative-path.ts";
import { closeFromButton, closeFromKey } from "./tab-close.ts";
import { closeChoices, filePrefix, nameParts } from "./tab-name.ts";
import { showsThing, ThingIcon } from "./thing-icon.tsx";

const MIDDLE = 1;
/** The pane of a session's conversation. */
const CONVERSATION = "transcript";
/** A name this long is never cut. */
const SHORT = 8;

export function PaneTabWithMenu(props: PaneTabProps) {
	const { tab, tabs, actions } = props;
	const { t, locale } = useMessages(layoutMessages);
	const popup = usePopup();
	const written = useRef(false);
	const titleRef = useRef<HTMLSpanElement>(null);
	const { pane } = tab;
	const Icon = tab.icon ?? (pane === CONVERSATION ? ChatBubbleIcon : undefined);
	const prefix = filePrefix(
		pane,
		tabs.map((t) => t.pane),
	);
	const title = prefix + readableName(tab.title, locale);
	const parts = prefix
		? undefined
		: nameParts(
				title,
				tabs.map((one) => readableName(one.title, locale)),
			);
	// A file says where it is: two of one name are told apart by it.
	const file = spotOf(pane);
	const closeTab = () => actions.close([pane]);
	const whole = file?.path ?? (title.length > SHORT ? title : undefined);
	return (
		// A lone file or preview still has useful actions beyond Close.
		<ContextMenu.Root
			disabled={!tabs.some((one) => one.closable) || (tabs.length === 1 && !tab.pending && !file)}
			popup={popup}
		>
			{pane === CONVERSATION ? <SessionBar /> : null}
			<ContextMenu.Trigger
				render={
					<span
						{...tab.mark}
						className={styles.tab}
						data-active={tab.active ? "" : undefined}
						data-pane-pending={tab.pending ? "" : undefined}
					/>
				}
			>
				<Tabs.Tab
					className={styles.button}
					onKeyDown={(event) => {
						if (tab.closable) closeFromKey(event, closeTab);
					}}
					onAuxClick={(event) => {
						if (event.button === MIDDLE && tab.closable) actions.close([pane]);
					}}
					onClick={() => actions.show(pane)}
					onDoubleClick={() => {
						if (tab.pending) actions.keep(pane);
					}}
					onPointerDown={(event) => actions.drag(pane, event)}
					title={whole}
					value={pane}
				>
					{Icon !== undefined ? (
						iconBefore(<Icon />)
					) : showsThing(pane) ? (
						<ThingIcon pane={pane}>{iconBefore}</ThingIcon>
					) : null}
					<span ref={titleRef} className={styles.title} data-pane-title="">
						{parts === undefined ? (
							title
						) : (
							<>
								<span aria-hidden="true" className={styles.shared} data-quangthai-shared="">
									{parts[0]}
								</span>
								<span aria-hidden="true" className={styles.own}>
									{parts[1]}
								</span>
								<span className={styles.heard}>{title}</span>
							</>
						)}
					</span>
					{tab.unseen ? <span className={styles.heard}>, {t("unseen")}</span> : null}
				</Tabs.Tab>
				{tab.closable || tab.unseen ? (
					<span className={styles.trail}>
						{tab.unseen ? <span aria-hidden="true" className={styles.unseen} data-pane-unseen={pane} /> : null}
						{tab.closable ? (
							<IconButton
								aria-label={t("close", title)}
								className={styles.close}
								data-pane-close={pane}
								onClick={(event) => closeFromButton(event, closeTab)}
							>
								<CloseIcon />
							</IconButton>
						) : null}
					</span>
				) : null}
			</ContextMenu.Trigger>
			{pane === "side:pi.terminals.pane" && tab.active && tab.closable ? (
				<HideTerminals anchor={titleRef} close={closeTab} />
			) : null}
			<ContextMenu.Portal>
				<ContextMenu.Positioner>
					<ContextMenu.Popup
						data-pane-menu={pane}
						finalFocus={() => {
							if (!written.current) return;
							written.current = false;
							return false;
						}}
					>
						<Items {...props} written={written} close={() => popup.onOpenChange(false)} />
					</ContextMenu.Popup>
				</ContextMenu.Positioner>
			</ContextMenu.Portal>
		</ContextMenu.Root>
	);
}

const iconBefore = (icon: ReactNode) => (
	<span aria-hidden="true" className={styles.icon}>
		{icon}
	</span>
);

/** Drawn, and its panes counted, only while the menu is open. */
function Items({
	tab,
	index,
	tabs,
	actions,
	written,
	close,
}: PaneTabProps & { written: RefObject<boolean>; close: () => void }) {
	const { t } = useMessages(messages);
	const layout = useMessages(layoutMessages);
	const files = useMessages(filesMessages);
	const side = useSessionSide();
	const session = useSessionTabs()?.area.current?.closest<HTMLElement>("[data-coding-session]")?.dataset
		.codingSession as SessionId | undefined;
	const spot = spotOf(tab.pane);
	const choices = closeChoices(tabs, index);
	const closes = (icon: ReactNode, label: keyof typeof choices) => {
		const panes = choices[label];
		if (!panes.length) return null;
		return (
			<ContextMenu.Item icon={icon} onClick={() => actions.close(panes)}>
				{label === "closeLeft" ? t("closeLeft") : layout.t(label)}
			</ContextMenu.Item>
		);
	};

	return (
		<>
			{tab.pending ? (
				<ContextMenu.Item icon={<KeepIcon />} onClick={() => actions.keep(tab.pane)}>
					{t("keepOpen")}
				</ContextMenu.Item>
			) : null}
			{spot === undefined || side === undefined ? null : (
				<ContextMenu.Item icon={<FolderOpenIcon />} onClick={() => side.open(FilesPane, { spot })}>
					{files.t("showInFiles")}
				</ContextMenu.Item>
			)}
			{spot && session ? <TabFile spot={spot} session={session} close={close} written={written} /> : null}
			{tab.pending || spot !== undefined ? <ContextMenu.Separator /> : null}
			{closes(<CloseIcon />, "closeTab")}
			{closes(<CloseOthersIcon />, "closeOthers")}
			{closes(<CloseLeftIcon />, "closeLeft")}
			{closes(<CloseRightIcon />, "closeRight")}
			{closes(<CloseAllIcon />, "closeAll")}
		</>
	);
}

/** The file a tab shows: a File pane's id is `side:pi.files.file/<machine>/<path…>`, each piece encoded. */
function spotOf(pane: string): { readonly machine: MachineId; readonly path: string } | undefined {
	const [part, machine, ...names] = pane.split("/");
	if (part !== "side:pi.files.file" || machine === undefined || names.length === 0) return undefined;
	if (checkValue(MachineId, machine) !== undefined) return undefined;
	const path = segmentsPath(names.map(decodeURIComponent));
	return path === undefined ? undefined : { machine: machine as MachineId, path };
}

/** Lucide's drawings (ISC License, icons-LICENSE.txt) of what Pi has no icon for. */
function Drawing({ children }: { readonly children: ReactNode }) {
	return (
		<svg
			aria-hidden="true"
			fill="none"
			height="16"
			stroke="currentColor"
			strokeLinecap="round"
			strokeLinejoin="round"
			strokeWidth="2"
			viewBox="0 0 24 24"
			width="16"
		>
			{children}
		</svg>
	);
}
const SHEET = <rect height="14" rx="2" ry="2" width="14" x="8" y="8" />;
const BEHIND = <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />;
const CloseLeftIcon = () => (
	<Drawing>
		<path d="M7 12h14M13 18l-6-6 6-6M3 5v14" />
	</Drawing>
);
function TabFile({
	spot,
	session,
	close,
	written,
}: {
	spot: { path: string; machine: MachineId };
	session: SessionId;
	close: () => void;
	written: RefObject<boolean>;
}) {
	const place = useConversationLocation(session, undefined);
	const base = place.kind === "ready" ? place.chosen : null;
	const name = lastName(spot.path);
	return (
		<FileActions
			written={written}
			close={close}
			relative={base?.machine === spot.machine ? relativePath(base.folder, spot.path) : undefined}
			file={{
				...spot,
				from: session,
				folder: false,
				name,
				mention: { kind: "mention", type: "pi.files.file" as MentionTypeName, subject: spot, label: name },
			}}
		/>
	);
}
const CloseOthersIcon = () => (
	<Drawing>
		<path d="m12 12 6 6M18 12l-6 6" />
		{SHEET}
		{BEHIND}
	</Drawing>
);
const CloseRightIcon = () => (
	<Drawing>
		<path d="M17 12H3M11 18l6-6-6-6M21 5v14" />
	</Drawing>
);
const CloseAllIcon = () => (
	<Drawing>
		<circle cx="12" cy="12" r="10" />
		<path d="m15 9-6 6M9 9l6 6" />
	</Drawing>
);

// The far edge stays in reach beside the terminal list, even when tabs scroll.
function HideTerminals({
	anchor,
	close,
}: {
	readonly anchor: RefObject<HTMLElement | null>;
	readonly close: () => void;
}) {
	const { t } = useMessages(messages);
	const [bar, setBar] = useState<Element | null>(null);
	useLayoutEffect(() => setBar(anchor.current?.closest("[data-pane-tabs]") ?? null), [anchor]);
	return (
		bar &&
		createPortal(
			<IconButton
				data-quangthai-hide-terminals=""
				aria-label={t("hideTerminals")}
				title={t("hideTerminals")}
				onClick={(event) => closeFromButton(event, close)}
			>
				<CloseIcon />
			</IconButton>,
			bar,
		)
	);
}
