// What the window's top row says of the session: its project and its name, first in the row, whatever stands beside it. Shown through Pi's own
// title, whose place the tabs keep out of; Pi has it between Share and the account, and only without the sidebar.

import { Pi, type SessionId } from "@earendil-works/pi-roam/v1";
import { useLocate, useNames, useNarrowViewport } from "@earendil-works/pi-roam/v1/web";
import { TitleBarTitle, useTitleRow } from "@earendil-works/pi-roam/v1/web/chrome";
import type { CodingScreenTitleProps, SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useLayoutEffect, useState } from "react";
import { cutName } from "./cut-name.ts";
import styles from "./session-name.module.css";

/** Where the session's area starts in the window, told to the bar over it (styles/touches.css). */
const START = "--quangthai-area-start";
/** How wide the controls beside it are: a long branch leaves the name less. */
const CONTROLS = "--quangthai-controls";

/** Pi's title of what shows without the sidebar: a session's in this theme's words, on a phone and of a place Pi's own. */
export function ScreenTitle({ shows, BuiltIn }: CodingScreenTitleProps) {
	const narrow = useNarrowViewport();
	return shows.kind === "session" && !narrow ? <SessionName session={shows.session} /> : <BuiltIn shows={shows} />;
}

/** Whether views are open beside the conversation: their tabs then have a row of their own, and the name this one. */
const VIEWS = "data-quangthai-views";

/** The session's name beside the open sidebar, where Pi gives no title. `onSession` hears which session it is. */
export function SessionNameBeside({
	tabs,
	session,
	onSession,
}: {
	readonly tabs: SessionTabs;
	readonly session: SessionId | undefined;
	readonly onSession: (session: SessionId | undefined) => void;
}) {
	const { area } = tabs;
	const views = tabs.views.length > 1;
	const row = useTitleRow();
	const [mark, setMark] = useState<HTMLElement | null>(null);
	useLayoutEffect(() => {
		const whole = area.current;
		if (whole === null || mark === null) return;
		onSession(whole.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession as SessionId | undefined);
		const root = document.documentElement;
		const controls = document.querySelector('[data-title-bar-slot="items"]');
		const measure = () => {
			const { left, width } = whole.getBoundingClientRect();
			// Hidden behind another screen it has no width: what was said stays.
			if (width === 0) return;
			root.toggleAttribute(VIEWS, views);
			if (controls) root.style.setProperty(CONTROLS, `${Math.ceil(controls.getBoundingClientRect().width)}px`);
			if (root.style.getPropertyValue(START) !== `${left}px`) {
				root.style.setProperty(START, `${left}px`);
				// The row looks again when a place in it comes or goes, not when one moves: this one is no place at all.
				row?.take(mark)();
			}
		};
		const sized = new ResizeObserver(measure);
		sized.observe(whole);
		if (controls) sized.observe(controls);
		measure();
		return () => sized.disconnect();
	}, [area, mark, onSession, row, views]);
	return (
		<>
			<span hidden ref={setMark} />
			{session !== undefined ? <SessionName session={session} /> : null}
		</>
	);
}

function SessionName({ session }: { readonly session: SessionId }) {
	const names = useNames();
	const located = useLocate({ kind: "workspace", workspace: session });
	if (located.kind !== "ready" || located.placement !== "workspace") return null;
	const at = located.path.at(-2);
	const place = at === undefined || at.kind === Pi.name ? undefined : names.place(at.kind, at.name);
	const name = cutName(names.place(located.row.kind, located.row.name));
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
