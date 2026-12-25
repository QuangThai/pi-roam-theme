// The files an answer changed, as a card under it: each with its icon and lines, a press opening it beside the chat, and
// Changes for the whole diff. Pi's own row (Copy, Quote, the time) stays as it is below. Nothing shows for an answer
// that edited nothing, for a reader who may not read the conversation, or while the record can't be read.

import { Button } from "@earendil-works/elanor-react";
import { appendedPath, type SessionId } from "@earendil-works/pi-roam/v1";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { FilePane } from "@earendil-works/pi-roam/v1/web/files";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { type AnswerFootProps, useSessionSide } from "@earendil-works/pi-roam/v1/web/transcript";
import { ChangesPaneToken } from "@earendil-works/pi-roam/v1/web/vcs";
import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import { messages } from "../messages.ts";
import styles from "./answer-files.module.css";
import { cardRooms } from "./card-room.ts";
import { type Entry, filesOf, type Lines } from "./turn-files.ts";
import { type EntriesReader, TurnHistory } from "./turn-history.ts";

/** The row under an answer: the card, then Pi's own. */
export function AnswerFootWithFiles(props: AnswerFootProps) {
	const { BuiltIn } = props;
	const [session, setSession] = useState<SessionId>();
	return (
		<>
			{session === undefined ? (
				// A foot isn't told its session: the page around it says. A subagent's answers are of another conversation.
				<span
					hidden
					ref={(element) => {
						if (element === null || element.closest('[data-pane^="side:"]') !== null) return;
						const found = element.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession;
						// Pi's own id, written there by its session frame.
						if (found !== undefined) setSession(found as SessionId);
					}}
				/>
			) : (
				<AnswerFiles answer={props.answer.key} session={session} />
			)}
			<BuiltIn {...props} />
		</>
	);
}

const NO_READ = [] as const;
/** How many files show before Show all. */
const FEW = 6;

/** One history per held conversation, gone with it. */
const histories = new WeakMap<EntriesReader, TurnHistory>();
function historyOf(reader: EntriesReader): TurnHistory {
	const kept = histories.get(reader);
	if (kept !== undefined) return kept;
	const made = new TurnHistory(reader);
	histories.set(reader, made);
	return made;
}

function AnswerFiles({ session, answer }: { readonly session: SessionId; readonly answer: string }) {
	const { t } = useMessages(messages);
	const where = useConversationLocation(session, undefined);
	const conversation = where.kind === "ready" ? where.key : undefined;
	const chosen = where.kind === "ready" ? where.chosen : null;
	const hold = useHeld(AgentConversation, conversation && { session, conversation }, NO_READ);
	const reader = hold.kind === "ready" ? hold.held.can.read : undefined;
	const turn = useTurn(reader, answer);
	const side = useSessionSide();
	const card = `${session}/${answer}`;
	// As the tab last had it: its height until its files are read, and all of them where all were shown.
	const [room] = useState(() => cardRooms().of(card));
	const [all, setAll] = useState(room?.all ?? false);
	const root = useRef<HTMLElement>(null);
	const folder = chosen?.folder;
	const files = useMemo(() => (turn ? filesOf(turn, (path) => placed(folder, path) ?? path) : []), [turn, folder]);
	const shows = files.length > 0;
	useLayoutEffect(() => {
		const element = root.current;
		if (!shows || element === null) return;
		// Measured in a pane not shown, it has no height.
		const measure = () => {
			const { height } = element.getBoundingClientRect();
			if (height > 0) cardRooms().keep(card, { height, all });
		};
		const sized = new ResizeObserver(measure);
		sized.observe(element);
		return () => sized.disconnect();
	}, [shows, card, all]);
	if (!shows) {
		const reading = turn === undefined && isComing(where.kind) && isComing(hold.kind);
		if (room === undefined || !reading) return null;
		return <div aria-hidden="true" className={styles.room} style={{ blockSize: room.height }} />;
	}
	const total = files.reduce<Lines | undefined>(
		(sum, { lines }) => sum && lines && { added: sum.added + lines.added, removed: sum.removed + lines.removed },
		{ added: 0, removed: 0 },
	);
	return (
		<section aria-label={t("changedFiles", files.length)} className={styles.card} data-quangthai-files="" ref={root}>
			<header className={styles.head}>
				<span className={styles.title}>{t("changedFiles", files.length)}</span>
				<Counts lines={total} />
				{side === undefined ? null : (
					<Button
						className={styles.open}
						density="compact"
						hierarchy="tertiary"
						onClick={() => side.open(ChangesPaneToken, conversation)}
					>
						{t("openChanges")}
					</Button>
				)}
			</header>
			<ul className={styles.list}>
				{files.slice(0, all ? undefined : FEW).map((file) => {
					const path = placed(folder, file.path);
					const shown = path === undefined ? file.path : below(folder, path);
					const cut = shown.lastIndexOf("/") + 1;
					const machine = chosen?.machine;
					return (
						<li key={path ?? file.path}>
							<button
								className={styles.file}
								data-quangthai-file={shown}
								disabled={side === undefined || path === undefined || machine === undefined}
								onClick={() => {
									if (path !== undefined && machine !== undefined)
										side?.open(FilePane, { machine, path }, { pending: true });
								}}
								title={path ?? file.path}
								type="button"
							>
								<span className={styles.name}>{shown.slice(cut)}</span>
								<span className={styles.folder}>{shown.slice(0, Math.max(0, cut - 1))}</span>
								<Counts lines={file.lines} />
							</button>
						</li>
					);
				})}
			</ul>
			{all || files.length <= FEW ? null : (
				<Button className={styles.more} density="compact" hierarchy="tertiary" onClick={() => setAll(true)}>
					{t("showAll", files.length)}
				</Button>
			)}
		</section>
	);
}

/** Whether what is held is here or on its way, not refused. */
const isComing = (kind: string) => kind === "ready" || kind === "loading";

function Counts({ lines }: { readonly lines: Lines | undefined }) {
	if (lines === undefined || lines.added + lines.removed === 0) return null;
	return (
		<span className={styles.counts}>
			{lines.added > 0 ? <span className={styles.added}>+{lines.added}</span> : null}
			{lines.removed > 0 ? <span className={styles.removed}>−{lines.removed}</span> : null}
		</span>
	);
}

/** The turn of `answer`: at once where read before, so an answer scrolled back to doesn't jump. */
function useTurn(reader: EntriesReader | undefined, answer: string): readonly Entry[] | null | undefined {
	const action = useAction();
	const [, setRead] = useState(0);
	const [failed, setFailed] = useState(false);
	const history = reader && historyOf(reader);
	const known = history?.known(answer);
	const read = useEffectEvent((of: TurnHistory) => action.overlap((context) => of.read(answer, context)));
	const asks = history !== undefined && known === undefined;
	// biome-ignore lint/correctness/useExhaustiveDependencies: another answer is another read.
	useEffect(() => {
		if (!asks || history === undefined) return;
		let here = true;
		void read(history).then((result) => {
			if (!here) return;
			if (result.kind === "done") setRead((count) => count + 1);
			else setFailed(true);
		});
		return () => {
			here = false;
		};
	}, [asks, history, answer]);
	return known === undefined && failed ? null : known;
}

/** `path` as a full one: as it is, or below `folder`. */
function placed(folder: string | undefined, path: string): string | undefined {
	if (/^([a-z]:[\\/]|[\\/])/i.test(path)) return appendedPath(path, "") ?? path;
	return folder === undefined ? undefined : appendedPath(folder, path);
}

/** Full `path` as read: from `folder` on where it is below it, with `/` between names. */
function below(folder: string | undefined, path: string): string {
	const names = path.replaceAll("\\", "/");
	const start = `${folder?.replaceAll("\\", "/").replace(/\/$/, "")}/`;
	return names.toLowerCase().startsWith(start.toLowerCase()) ? names.slice(start.length) : names;
}
