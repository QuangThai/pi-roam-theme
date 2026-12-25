// A session's controls in the window's top bar: Changes, with the lines not committed yet, and Terminal, shown there through Pi's own `TitleBarItem`. They are declared in the tab of its conversation, which stands while that still
// loads; what is not committed is read in the composer, the one place that knows the session, and told to them
// (bar-store.ts), and its branch stands there too, under the words it is about. Not on a phone, whose bar is the title's: its + opens the same views.

import { Button } from "@earendil-works/elanor-react";
import { nullable, num, obj, type SessionId, str } from "@earendil-works/pi-roam/v1";
import type { ConversationKey, Location } from "@earendil-works/pi-roam/v1/harness";
import { type Stack, Vcs, messages as vcsMessages } from "@earendil-works/pi-roam/v1/vcs";
import {
	CallSplitIcon,
	plugin,
	TerminalIcon,
	useAction,
	useHeld,
	useMessages,
	useNarrowViewport,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import { type SessionTabs, useSessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useConversationLocation, useSessionAgent } from "@earendil-works/pi-roam/v1/web/sessions";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { messages } from "../messages.ts";
import { Tip } from "../page/tip.tsx";
import { type Repository, tell, useTold } from "./bar-store.ts";
import { BarAdd } from "./session-add.tsx";
import styles from "./session-bar.module.css";
import { SessionNameBeside } from "./session-name.tsx";
import { BarShare } from "./session-share.tsx";

/** Pi's own side views, by the parts their plugins contribute. */
const CHANGES = "pi.vcs.changes";
const TERMINAL = "pi.terminals.pane";

/**
 * The repository a session was last seen in, kept on the device: a page opened again says it at once, and reads it anew
 * some seconds later. Told only then, it pushed the buttons beside it along, under the pointer. `null`: never read.
 */
const Last = plugin("quangthai.theme").pageSlot<{ readonly repository: Repository | null } | null>("repository", {
	initial: null,
	stored: {
		version: 1,
		schema: nullable(
			obj({ repository: nullable(obj({ branch: str(), lines: obj({ added: num(), removed: num() }) })) }),
		),
	},
});

/** What is told of a session's repository, and until then what was last seen. */
function useShown(area: SessionTabs["area"] | undefined, session: SessionId | undefined) {
	const { repository } = useTold(area);
	const [last] = usePageSlot(Last, session ?? "");
	return repository === undefined ? last?.repository : repository;
}

/** What the controls say of the repository, for the composer of a session's main conversation; nothing in any other. */
export function SessionRepository({ where: { session, conversation } }: ComposerButtonProps) {
	const narrow = useNarrowViewport();
	return narrow || session === undefined || conversation === undefined ? null : (
		<MainRepository conversation={conversation} session={session} />
	);
}

function MainRepository({
	session,
	conversation,
}: {
	readonly session: SessionId;
	readonly conversation: ConversationKey;
}) {
	const area = useSessionTabs()?.area;
	// The main conversation's place; a subagent's composer has another key.
	const place = useConversationLocation(session, undefined);
	const main = place.kind === "ready" && place.key === conversation;
	const repository = useRepository(session, conversation, main ? place.chosen : null);
	const [, setLast] = usePageSlot(Last, session);
	useLayoutEffect(() => {
		if (main && area !== undefined) tell(area, { repository });
		if (main && repository !== undefined) setLast({ repository });
	}, [main, area, repository, setLast]);
	return null;
}

/** The branch the agent works on, in the row under the composer's field; what changed on it is the top bar's. */
export function SessionBranch({ where: { session } }: ComposerButtonProps) {
	const narrow = useNarrowViewport();
	const { t } = useMessages(vcsMessages);
	const repository = useShown(useSessionTabs()?.area, session);
	if (narrow || !repository) return null;
	const branch = repository.branch === "" ? t("detached") : repository.branch;
	return (
		<Tip says={branch} side="top">
			<span className={styles.branch} data-quangthai-branch="">
				<CallSplitIcon />
				<span className={styles.name}>{branch}</span>
			</span>
		</Tip>
	);
}

/** The controls, for the tab of a session's conversation (panes/pane-tab.tsx); nothing where no session's tabs are. */
export function SessionBar() {
	const { t } = useMessages(messages);
	const vcs = useMessages(vcsMessages);
	const tabs = useSessionTabs();
	const [session, setSession] = useState<SessionId>();
	const state = useShown(tabs?.area, session);
	if (tabs === undefined) return null;
	const branch = !state ? undefined : state.branch === "" ? vcs.t("detached") : state.branch;
	return (
		<>
			<SessionNameBeside onSession={setSession} session={session} tabs={tabs} />
			<BarAdd tabs={tabs} />
			<PaneToggle
				branch={branch}
				lines={state?.lines}
				part={CHANGES}
				needless={state === null}
				tabs={tabs}
				title={vcs.t("title")}
			>
				<ChangesIcon />
				{!state || state.lines.added + state.lines.removed === 0 ? null : (
					<span className={styles.counts}>
						{state.lines.added > 0 ? <span className={styles.added}>+{state.lines.added}</span> : null}
						{state.lines.removed > 0 ? <span className={styles.removed}>−{state.lines.removed}</span> : null}
					</span>
				)}
			</PaneToggle>
			<PaneToggle part={TERMINAL} tabs={tabs} title={t("terminal")}>
				<TerminalIcon />
			</PaneToggle>
			<BarShare />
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
	branch,
	lines,
	needless = false,
	children,
}: {
	readonly part: string;
	readonly tabs: SessionTabs;
	readonly title: string;
	/** The branch it stands for, said with its name. */
	readonly branch?: string | undefined;
	/** What the button counts, said with its name. */
	readonly lines?: Repository["lines"] | undefined;
	/** The session has nothing to show there: no button, but to close what is open. */
	readonly needless?: boolean;
	readonly children: ReactNode;
}) {
	const open = tabs.views.find(({ kind, pane }) => kind === "part" && partOf(pane) === part);
	if (open === undefined && (needless || !tabs.entries.some((entry) => entry.part === part))) return null;
	const press = () => {
		if (open === undefined) tabs.open({ kind: "part", part });
		else if (tabs.area.current?.querySelector(`[data-pane="${CSS.escape(open.pane)}"]`)) tabs.close([open.pane]);
		else tabs.show(open.pane);
	};
	return (
		<TitleBarItem id={`quangthai.theme.${part}`}>
			<Tip says={branch === undefined ? title : `${title} · ${branch}`}>
				<Button
					aria-label={[
						title,
						branch,
						lines?.added ? `+${lines.added}` : "",
						lines?.removed ? `−${lines.removed}` : "",
					]
						.filter(Boolean)
						.join(" ")}
					aria-pressed={open !== undefined}
					className={`${styles.toggle} ${lines?.added || lines?.removed ? "" : styles.bare}`}
					data-quangthai-toggle={part}
					density="compact"
					hierarchy="tertiary"
					onClick={press}
					semantic="neutral"
				>
					{children}
				</Button>
			</Tip>
		</TitleBarItem>
	);
}

/** The side entry a pane shows: a pane's id is `side:<part>`, then its piece of the address. */
const partOf = (pane: string): string | undefined => /^side:([^/]+)/.exec(pane)?.[1];

/** The repositories read in this page, by session and folder: shown at once on the way back, then read again. */
const known = new Map<string, Repository | null>();

const COMMENTLESS = [] as const;
const CONVERSATIONS = ["conversations"] as const;

/**
 * The repository `at` is in; `null` in none, `undefined` until read. Read again as the agent's turn ends and as
 * the person comes back to the page: Pi tells nobody that a file changed.
 */
function useRepository(
	session: SessionId,
	conversation: ConversationKey,
	at: Location | null,
): Repository | null | undefined {
	const hold = useHeld(Vcs, at === null ? undefined : { session }, COMMENTLESS);
	const review = hold.kind === "ready" ? hold.held.plain : undefined;
	const agent = useSessionAgent(session, CONVERSATIONS);
	const rows = agent.kind === "ready" ? agent.held.data.conversations.rows : undefined;
	const busy = rows?.find((row) => row.conversation === conversation)?.run.kind === "busy";
	const machine = at?.machine;
	const folder = at?.folder;
	const key = `${session} ${machine} ${folder}`;
	const [read, setRead] = useState<{ readonly key: string; readonly repository: Repository | null }>();
	const [visits, setVisits] = useState(0);
	const action = useAction();
	const ask = useEffectEvent(async () => {
		if (review === undefined || at === null) return undefined;
		return action.overlap(async (ctx): Promise<Repository | null> => {
			const found = await review.stack({ at }, ctx);
			if (found.kind === "none") return null;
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
		// Its first turn is not waited for: until it is read, no one knows whether there is a repository at all.
		if (review === undefined || (busy && known.has(key))) return;
		let here = true;
		void ask().then((result) => {
			// A read that failed keeps what was shown.
			if (!here || result?.kind !== "done") return;
			known.set(key, result.value);
			setRead({ key, repository: result.value });
		});
		return () => {
			here = false;
		};
	}, [review, key, busy, visits]);
	return read?.key === key ? read.repository : known.get(key);
}

const workingOf = (stack: Stack) => stack.revisions.find(({ kind }) => kind === "working")?.revision;
