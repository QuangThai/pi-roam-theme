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
import { useLayoutEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { lastShare, tell, useTold } from "./bar-store.ts";
import bar from "./session-bar.module.css";
import styles from "./session-share.module.css";
import { ShareIcon } from "./share-icon.tsx";

/** At most this many names in the label; the rest are "N more". */
const NAMED = 2;
const PRESENCE = ["count", "first"] as const;
const INFO = ["info"] as const;
const LIST = ["list"] as const;
const SHEET = "share";

export function SessionShare({ session }: { readonly session: SessionId }) {
	const { t, locale } = useMessages(codingMessages);
	const narrow = useNarrowViewport();
	const area = useSessionTabs()?.area;
	const { sharePlace } = useTold(area);
	const inBar = area !== undefined;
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
	const shown = here === undefined || access === undefined ? inBar && lastShare.shown : !alone || invites;
	useLayoutEffect(() => {
		if (area === undefined) return;
		lastShare.shown = shown;
		tell(area, { share: true });
	}, [area, shown]);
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
		<Button
			aria-label={label === "" ? t("hereShare") : label}
			className={inBar ? `${bar.toggle} ${words === undefined ? bar.bare : ""}` : styles.dock}
			data-coding-here={String(others)}
			data-coding-here-share={invites ? "" : undefined}
			density="compact"
			hierarchy="tertiary"
			onClick={() => sheet.open(SHEET)}
			semantic="neutral"
			title={label === "" ? t("hereShare") : label}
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
	);
	const item = <TitleBarItem id="quangthai.theme.share">{button}</TitleBarItem>;
	return (
		<>
			{!shown ? null : !inBar ? button : sharePlace ? createPortal(item, sharePlace) : item}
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
	const refused = hold.kind === "failed" ? hold.error : hold.kind === "unavailable" ? hold.why : undefined;
	return (
		<>
			<ErrorLine text={refused} />
			<Share here={here} inSheet workspace={session} />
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
