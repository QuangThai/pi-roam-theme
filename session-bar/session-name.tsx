// What the window's top row says of the session: its project and its name, first in the row, whatever stands beside it. Shown through Pi's own
// title, whose place the tabs keep out of; Pi has it between Share and the account, and only without the sidebar.

import { Pi, type SessionId } from "@earendil-works/pi-roam/v1";
import { useLocate, useNames, useNarrowViewport } from "@earendil-works/pi-roam/v1/web";
import { TitleBarTitle, type TitleRow, useTitleRow } from "@earendil-works/pi-roam/v1/web/chrome";
import type { CodingScreenTitleProps, SessionTabs } from "@earendil-works/pi-roam/v1/web/coding";
import { useCallback, useLayoutEffect, useState } from "react";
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
const NAMED = "data-quangthai-named";
const NAME = "[data-quangthai-session-name]";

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
		// Only the title slot and its spacer need these inherited values. The controls change
		// width several times while a session opens, often with a long transcript already mounted.
		const bar =
			controls?.closest<HTMLElement>("[data-title-bar]") ??
			document.querySelector<HTMLElement>("[data-title-bar]") ??
			root;
		const { style } = bar;
		const measure = () => {
			const { left, width } = whole.getBoundingClientRect();
			// Hidden behind another screen it has no width: what was said stays.
			if (width === 0) return;
			const room = controls && `${Math.ceil(controls.getBoundingClientRect().width)}px`;
			root.toggleAttribute(VIEWS, views);
			if (room && style.getPropertyValue(CONTROLS) !== room) style.setProperty(CONTROLS, room);
			if (style.getPropertyValue(START) !== `${left}px`) {
				style.setProperty(START, `${left}px`);
				// The row looks again when a place in it comes or goes, not when one moves: this one is no place at all.
				row?.take(mark)();
			}
		};
		const sized = new ResizeObserver(measure);
		sized.observe(whole);
		if (controls) sized.observe(controls);
		// On a session switch the bar keeps its last measurements. Let the observer
		// refresh them before paint instead of forcing layout mid-commit.
		if (!style.getPropertyValue(START) || root.hasAttribute(VIEWS) !== views) measure();
		return () => sized.disconnect();
	}, [area, mark, onSession, row, views]);
	return (
		<>
			<span hidden ref={setMark} />
			{session !== undefined ? <SessionName session={session} /> : null}
		</>
	);
}

/** The places in the row where a name stands, each with what gives the row's room back. */
const roomy = new WeakMap<Element, () => void>();

/**
 * Gives `name` the room of the place in the row it stands in (styles/touches.css), and says the row is taken from there
 * to its end: tabs beside a name have their own row under it. From one session to the next both stay so: given up between
 * them, the tabs went into that row for a frame and out again, and the page was laid out twice.
 */
function giveRoom(name: HTMLElement | null, row: TitleRow | null): (() => void) | undefined {
	const slot = name?.closest<HTMLElement>('[data-title-bar-slot="title"]');
	if (!slot) return undefined;
	slot.setAttribute(NAMED, "");
	if (row !== null && !roomy.has(slot)) {
		const taken = document.createElement("span");
		taken.className = styles.taken ?? "";
		slot.after(taken);
		const give = row.take(taken);
		roomy.set(slot, () => {
			give();
			taken.remove();
		});
	}
	return () => {
		requestAnimationFrame(() => {
			if (slot.querySelector(NAME) !== null) return;
			slot.removeAttribute(NAMED);
			roomy.get(slot)?.();
			roomy.delete(slot);
		});
	};
}

function SessionName({ session }: { readonly session: SessionId }) {
	const names = useNames();
	const located = useLocate({ kind: "workspace", workspace: session });
	const row = useTitleRow();
	const named = useCallback((name: HTMLElement | null) => giveRoom(name, row), [row]);
	if (located.kind !== "ready" || located.placement !== "workspace") return null;
	const at = located.path.at(-2);
	const place = at === undefined || at.kind === Pi.name ? undefined : names.place(at.kind, at.name);
	const name = cutName(names.place(located.row.kind, located.row.name));
	return (
		<TitleBarTitle
			title={
				<span
					className={styles.line}
					data-quangthai-session-name=""
					ref={named}
					title={place ? `${place} / ${name}` : name}
				>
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
