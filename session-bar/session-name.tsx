// What the window's top row says of the session: its project and its name, first in the row, where the sidebar doesn't
// say it or a view beside the conversation takes the tabs down from the row and leaves it empty. Shown through Pi's own
// title, whose place the tabs keep out of; Pi has it between Share and the account, and only without the sidebar.

import { Pi, type SessionId } from "@earendil-works/pi-roam/v1";
import { useLocate, useNames, useNarrowViewport } from "@earendil-works/pi-roam/v1/web";
import { TitleBarTitle, useTitleRow } from "@earendil-works/pi-roam/v1/web/chrome";
import type { CodingScreenTitleProps, SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useLayoutEffect, useState } from "react";
import styles from "./session-name.module.css";

/** Where the session's area starts in the window, told to the bar over it (styles/touches.css). */
const START = "--quangthai-area-start";

/** Pi's title of what shows without the sidebar: a session's in this theme's words, on a phone and of a place Pi's own. */
export function ScreenTitle({ shows, BuiltIn }: CodingScreenTitleProps) {
	const narrow = useNarrowViewport();
	return shows.kind === "session" && !narrow ? <SessionName session={shows.session} /> : <BuiltIn shows={shows} />;
}

/** The session's name while its conversation shares the area's width with a view beside it. */
export function SessionNameBeside({ tabs }: { readonly tabs: SessionTabs }) {
	const { area } = tabs;
	const row = useTitleRow();
	const [mark, setMark] = useState<HTMLElement | null>(null);
	const [session, setSession] = useState<SessionId>();
	const [beside, setBeside] = useState(false);
	useLayoutEffect(() => {
		const whole = area.current;
		const group = mark?.closest("[data-pane-group]") ?? null;
		if (whole === null || mark === null || group === null) return;
		setSession(whole.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession as SessionId | undefined);
		const root = document.documentElement;
		const measure = () => {
			const { left, width } = whole.getBoundingClientRect();
			// Hidden behind another screen it has no width: what was said stays.
			if (width === 0) return;
			if (root.style.getPropertyValue(START) !== `${left}px`) {
				root.style.setProperty(START, `${left}px`);
				// The row looks again when a place in it comes or goes, not when one moves: this one is no place at all.
				row?.take(mark)();
			}
			setBeside(group.getBoundingClientRect().width < width - 1);
		};
		const sized = new ResizeObserver(measure);
		sized.observe(whole);
		sized.observe(group);
		measure();
		return () => sized.disconnect();
	}, [area, mark, row]);
	return (
		<>
			<span hidden ref={setMark} />
			{beside && session !== undefined ? <SessionName session={session} /> : null}
		</>
	);
}

function SessionName({ session }: { readonly session: SessionId }) {
	const names = useNames();
	const located = useLocate({ kind: "workspace", workspace: session });
	if (located.kind !== "ready" || located.placement !== "workspace") return null;
	const at = located.path.at(-2);
	const place = at === undefined || at.kind === Pi.name ? undefined : names.place(at.kind, at.name);
	const name = names.place(located.row.kind, located.row.name);
	return (
		<TitleBarTitle
			title={
				<span className={styles.line} data-quangthai-session-name="" title={place ? `${place} / ${name}` : name}>
					{place === undefined ? null : (
						<>
							<span className={styles.place}>{place}</span>
							<span className={styles.slash}>/</span>
						</>
					)}
					<span className={styles.name}>{name}</span>
				</span>
			}
		/>
	);
}
