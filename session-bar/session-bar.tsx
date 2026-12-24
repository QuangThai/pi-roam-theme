// A session's controls in the window's top bar: its branch, Changes with what is not committed yet, and Terminal. They
// are declared in the main conversation's composer, the one place a plugin gets inside a session, and shown in the bar
// through Pi's own `TitleBarItem`. Not on a phone, whose bar is the title's: its + opens the same views.

import { Button } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey, Location } from "@earendil-works/pi-roam/v1/harness";
import { type Stack, Vcs, messages as vcsMessages } from "@earendil-works/pi-roam/v1/vcs";
import {
	CallSplitIcon,
	TerminalIcon,
	useAction,
	useHeld,
	useMessages,
	useNarrowViewport,
} from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import { type SessionTabs, useSessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useConversationLocation, useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, useEffect, useEffectEvent, useState } from "react";
import type { Lines } from "../conversation/turn-files.ts";
import { messages } from "../messages.ts";
import styles from "./session-bar.module.css";

/** Pi's own side views, by the parts their plugins contribute. */
const CHANGES = "pi.vcs.changes";
const TERMINAL = "pi.terminals.pane";

/** The controls, for the composer of a session's main conversation; nothing in any other. */
export function SessionBar({ where: { session, conversation } }: ComposerButtonProps) {
	const narrow = useNarrowViewport();
	return narrow || session === undefined || conversation === undefined ? null : (
		<MainSessionBar conversation={conversation} session={session} />
	);
}

function MainSessionBar({
	session,
	conversation,
}: {
	readonly session: SessionId;
	readonly conversation: ConversationKey;
}) {
	const { t } = useMessages(messages);
	const vcs = useMessages(vcsMessages);
	const tabs = useSessionTabs();
	// The main conversation's place; a subagent's composer has another key.
	const place = useConversationLocation(session, undefined);
	const main = place.kind === "ready" && place.key === conversation;
	const state = useRepository(session, conversation, main ? place.chosen : null);
	if (!main || tabs === undefined) return null;
	return (
		<>
			{state === undefined ? null : (
				<TitleBarItem id="quangthai.theme.branch">
					<span className={styles.branch} data-quangthai-branch="" title={state.branch}>
						<CallSplitIcon />
						<span className={styles.name}>{state.branch === "" ? vcs.t("detached") : state.branch}</span>
					</span>
				</TitleBarItem>
			)}
			<PaneToggle part={CHANGES} tabs={tabs} title={vcs.t("title")}>
				<ChangesIcon />
				<span className={styles.word}>{vcs.t("title")}</span>
				{state === undefined || state.lines.added + state.lines.removed === 0 ? null : (
					<span className={styles.counts}>
						{state.lines.added > 0 ? <span className={styles.added}>+{state.lines.added}</span> : null}
						{state.lines.removed > 0 ? <span className={styles.removed}>−{state.lines.removed}</span> : null}
					</span>
				)}
			</PaneToggle>
			<PaneToggle part={TERMINAL} tabs={tabs} title={t("terminal")}>
				<TerminalIcon />
				<span className={styles.word}>{t("terminal")}</span>
			</PaneToggle>
		</>
	);
}

/** Lucide's file-diff (icons-LICENSE.txt), beside a Terminal from the same set; Pi has no icon of a change. */
const ChangesIcon = () => (
	<svg
		aria-hidden="true"
		fill="none"
		stroke="currentColor"
		strokeLinecap="round"
		strokeLinejoin="round"
		strokeWidth="2"
		viewBox="0 0 24 24"
	>
		<path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" />
		<path d="M9 10h6" />
		<path d="M12 13V7" />
		<path d="M9 17h6" />
	</svg>
);

/**
 * A button for one of the session's side views: opens it, brings it forward where another tab covers it, closes it
 * where it shows. Nothing where the session offers no such view (its plugin off, or not for this reader).
 */
function PaneToggle({
	part,
	tabs,
	title,
	children,
}: {
	readonly part: string;
	readonly tabs: SessionTabs;
	readonly title: string;
	readonly children: ReactNode;
}) {
	const open = tabs.views.find(({ kind, pane }) => kind === "part" && partOf(pane) === part);
	if (open === undefined && !tabs.entries.some((entry) => entry.part === part)) return null;
	const press = () => {
		if (open === undefined) tabs.open({ kind: "part", part });
		else if (tabs.area.current?.querySelector(`[data-pane="${CSS.escape(open.pane)}"]`)) tabs.close([open.pane]);
		else tabs.show(open.pane);
	};
	return (
		<TitleBarItem id={`quangthai.theme.${part}`}>
			<Button
				aria-label={title}
				aria-pressed={open !== undefined}
				className={styles.toggle}
				data-quangthai-toggle={part}
				density="compact"
				hierarchy="tertiary"
				onClick={press}
				semantic="neutral"
				title={title}
			>
				{children}
			</Button>
		</TitleBarItem>
	);
}

/** The side entry a pane shows: a pane's id is `side:<part>`, then its piece of the address. */
const partOf = (pane: string): string | undefined => /^side:([^/]+)/.exec(pane)?.[1];

/** A repository as the bar tells it: its branch (`""`: none) and the lines not committed yet. */
type Repository = { readonly branch: string; readonly lines: Lines };

const COMMENTLESS = [] as const;
const CONVERSATIONS = ["conversations"] as const;

/**
 * The repository `at` is in; `undefined` until read and where there is none. Read again as the agent's turn ends and as
 * the person comes back to the page: Pi tells nobody that a file changed.
 */
function useRepository(session: SessionId, conversation: ConversationKey, at: Location | null): Repository | undefined {
	const hold = useHeld(Vcs, at === null ? undefined : { session }, COMMENTLESS);
	const review = hold.kind === "ready" ? hold.held.plain : undefined;
	const agent = useSessionAgent(session, CONVERSATIONS);
	const rows = agent.kind === "ready" ? agent.held.data.conversations.rows : undefined;
	const busy = rows?.find((row) => row.conversation === conversation)?.run.kind === "busy";
	const machine = at?.machine;
	const folder = at?.folder;
	const key = `${machine} ${folder}`;
	const [read, setRead] = useState<{ readonly key: string; readonly repository: Repository | undefined }>();
	const [visits, setVisits] = useState(0);
	const action = useAction();
	const ask = useEffectEvent(async () => {
		if (review === undefined || at === null) return undefined;
		return action.overlap(async (ctx): Promise<Repository | undefined> => {
			const found = await review.stack({ at }, ctx);
			if (found.kind === "none") return undefined;
			const working = workingOf(found.stack);
			if (working === undefined) return { branch: found.stack.branch, lines: { added: 0, removed: 0 } };
			const { files } = await review.files({ at, range: { from: working, to: working } }, ctx);
			return {
				branch: found.stack.branch,
				lines: files.reduce(
					(sum, file) => ({ added: sum.added + file.additions, removed: sum.removed + file.deletions }),
					{ added: 0, removed: 0 },
				),
			};
		});
	});
	useEffect(() => {
		const back = () => {
			if (document.visibilityState === "visible") setVisits((count) => count + 1);
		};
		document.addEventListener("visibilitychange", back);
		return () => document.removeEventListener("visibilitychange", back);
	}, []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a turn's end and a visit are each a new read.
	useEffect(() => {
		if (review === undefined || busy) return;
		let here = true;
		void ask().then((result) => {
			// A read that failed keeps what was shown.
			if (here && result?.kind === "done") setRead({ key, repository: result.value });
		});
		return () => {
			here = false;
		};
	}, [review, key, busy, visits]);
	return read?.key === key ? read.repository : undefined;
}

const workingOf = (stack: Stack) => stack.revisions.find(({ kind }) => kind === "working")?.revision;
