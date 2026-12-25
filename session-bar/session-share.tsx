// Share, and who else is in the session, in the window's top bar beside Changes and Terminal, in place of Pi's button
// over the conversation's last lines; on a phone its glyph alone, after the title (styles/phone.css). Where no session's
// tabs are (the tour) it stays above the composer. What it says and counts, and the sheet it opens, are as Pi's own.

import { Button } from "@earendil-works/elanor-react";
import type { PersonId, SessionId, ShareRow } from "@earendil-works/pi-roam/v1";
import { messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import { SessionHere, SessionPresence } from "@earendil-works/pi-roam/v1/sessions";
import {
	ErrorLine,
	LockIcon,
	Share,
	SheetFrame,
	useHeld,
	useMe,
	useMessages,
	useNarrowViewport,
	usePeople,
	useSheet,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { TitleBarItem } from "@earendil-works/pi-roam/v1/web/chrome";
import { useSessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { type CSSProperties, useCallback, useLayoutEffect, useMemo, useState } from "react";
import { messages } from "../messages.ts";
import { Tip } from "../page/tip.tsx";
import bar from "./session-bar.module.css";
import styles from "./session-share.module.css";
import { ShareIcon } from "./share-icon.tsx";

/** At most this many names in the label; the rest are "N more". */
const NAMED = 2;
const PRESENCE = ["count", "first"] as const;
const INFO = ["info"] as const;
const LIST = ["list"] as const;
const SHEET = "share";

/** Whether the last session shown had Share in the bar: the next one most likely has it too, and the first one. */
const last = { shown: true };

/** Pi's place for Share, above the composer: only where no session's tabs are. In a session it is the bar's. */
export function SessionShare({ session }: { readonly session: SessionId }) {
	return useSessionTabs() === undefined ? <ShareButton inBar={false} session={session} /> : null;
}

/** Share among the bar's controls: from the session's first moment, and whichever of its views shows. */
export function BarShare() {
	const [session, setSession] = useState<SessionId>();
	const find = useCallback((mark: Element | null) => {
		if (mark !== null)
			setSession(mark.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession as SessionId | undefined);
	}, []);
	return (
		<>
			<span hidden ref={find} />
			{session === undefined ? null : <ShareButton inBar session={session} />}
		</>
	);
}

function ShareButton({ session, inBar }: { readonly session: SessionId; readonly inBar: boolean }) {
	const { t, locale } = useMessages(codingMessages);
	const narrow = useNarrowViewport();
	const me = useMe();
	const reader = me?.kind === "person" ? me.person : undefined;
	const presence = useHeld(SessionPresence, { session }, PRESENCE);
	const access = useAccess(session, reader);
	const sheet = useSheet();
	const names = useMemo(() => new Intl.ListFormat(locale, { type: "conjunction" }), [locale]);
	const here = presence.kind === "ready" ? presence.held.data : undefined;
	// The reader is counted among them.
	const others = Math.max(0, (here?.count ?? 0) - 1);
	const granted = access?.count ?? 0;
	const alone = others === 0 && granted === 0;
	const named = (here?.first ?? [])
		.filter((row) => row.person !== reader)
		.slice(0, NAMED)
		.map((row) => row.name);
	const rest = others - named.length;
	const invites = alone && here !== undefined && access?.shares === true;
	// Until who is here and who may enter is known: as the session before, not gone and back.
	const shown = here === undefined || access === undefined ? inBar && last.shown : !alone || invites;
	useLayoutEffect(() => {
		if (inBar) last.shown = shown;
	}, [inBar, shown]);
	const label = [
		...(access?.private ? [t("accessPrivate")] : []),
		...(others > 0 ? [t("hereNamed", names.format(rest > 0 ? [...named, t("hereMore", rest)] : named), others)] : []),
		...(granted > 0 ? [t("accessShared", granted)] : []),
		...(invites ? [t("hereShareSession")] : []),
	].join(" · ");
	// On a phone the title has the room, and above the composer nothing is said while nobody else is in: the glyph is enough.
	const words =
		inBar && narrow
			? undefined
			: others > NAMED
				? `${named[0]} ${t("hereRest", others - 1)}`
				: others > 0
					? names.format(named)
					: granted > 0
						? t("accessCount", granted)
						: undefined;
	const button = (
		<Tip says={label === "" ? t("hereShare") : label}>
			<Button
				aria-label={label === "" ? t("hereShare") : label}
				className={inBar ? `${bar.toggle} ${words === undefined ? bar.bare : ""}` : styles.dock}
				data-coding-here={String(others)}
				data-coding-here-share={invites ? "" : undefined}
				density="compact"
				hierarchy="tertiary"
				onClick={() => sheet.open(SHEET)}
				semantic="neutral"
			>
				{others > 0 ? (
					<span aria-hidden="true" className={styles.live} />
				) : access?.private ? (
					<LockIcon />
				) : (
					<ShareIcon />
				)}
				{words === undefined ? null : <span className={inBar ? bar.name : styles.words}>{words}</span>}
			</Button>
		</Tip>
	);
	return (
		<>
			{!shown ? null : inBar ? <TitleBarItem id="quangthai.theme.share">{button}</TitleBarItem> : button}
			{sheet.isOpen(SHEET) ? (
				<SheetFrame onClose={sheet.close} title={t("hereShare")}>
					<ShareSheet reader={reader} session={session} />
				</SheetFrame>
			) : null}
		</>
	);
}

/** Pi's Share, told who has the session open now. */
function ShareSheet({ session, reader }: { readonly session: SessionId; readonly reader: PersonId | undefined }) {
	const hold = useHeld(SessionHere, { session }, LIST);
	const rows = hold.kind === "ready" ? hold.held.data.list.rows : undefined;
	const here = useMemo(
		() => new Set<PersonId>([...(reader === undefined ? [] : [reader]), ...(rows ?? []).map((row) => row.person)]),
		[rows, reader],
	);
	const { t } = useMessages(messages);
	const refused = hold.kind === "failed" ? hold.error : hold.kind === "unavailable" ? hold.why : undefined;
	return (
		<>
			<ErrorLine text={refused} />
			{/* What an agent's row says it is (styles/touches.css): it has its session's name, and stands among people. */}
			<div className={styles.sheet} style={{ "--quangthai-agent": JSON.stringify(t("agent")) } as CSSProperties}>
				<Share here={here} inSheet workspace={session} />
			</div>
		</>
	);
}

/** Whether the session is Private, how many were given a role right there, and whether the reader may share it. */
function useAccess(session: SessionId, reader: PersonId | undefined) {
	const held = useWorkspace(session, INFO);
	const people = usePeople(session);
	const info = held.kind === "ready" ? held.held.data.info : undefined;
	if (held.kind !== "ready" || info === undefined || people.kind !== "ready") return undefined;
	return {
		private: info.present && info.private,
		count: people.rows.filter((row) => grantedHere(row, reader)).length,
		shares: held.held.can.share !== undefined,
	};
}

/** As Pi counts them: not who has access from above, nor owners, agents and the reader. */
const grantedHere = ({ from, owner, party }: ShareRow, reader: PersonId | undefined): boolean =>
	from === null && !owner && (party.kind === "group" || (party.kind === "person" && party.person !== reader));
