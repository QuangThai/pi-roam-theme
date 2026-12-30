// The icon on the tab of a thing of the session (a document, a board, a widget), the one its + menu shows. Pi gives a
// tab's icon only to its own views, so beside Files and Changes these stood bare.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import { useKindIcon, useManagedThings } from "@earendil-works/pi-roam/v1/web";
import { type ReactNode, useCallback, useState } from "react";

const HERE = { from: "here" } as const;
const THING = "thing:";

/** Whether a pane shows a thing: its id is `thing:<thing>`. */
export const showsThing = (pane: string): boolean => pane.startsWith(THING);

/** The icon, in what `around` puts about it; nothing until the thing's kind is known. */
export function ThingIcon({
	pane,
	children,
}: {
	readonly pane: string;
	readonly children: (icon: ReactNode) => ReactNode;
}) {
	const [session, setSession] = useState<SessionId>();
	const find = useCallback((mark: Element | null) => {
		if (mark !== null)
			setSession(mark.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession as SessionId | undefined);
	}, []);
	return session === undefined ? (
		<span hidden ref={find} />
	) : (
		<Known session={session} thing={pane.slice(THING.length)}>
			{children}
		</Known>
	);
}

function Known({
	session,
	thing,
	children,
}: {
	readonly session: SessionId;
	readonly thing: string;
	readonly children: (icon: ReactNode) => ReactNode;
}) {
	const things = useManagedThings(session, HERE);
	const iconOf = useKindIcon();
	const kind = things.kind === "ready" ? things.rows.find((row) => row.thing === thing)?.kind : undefined;
	if (kind === undefined) return null;
	const Icon = iconOf(kind);
	return children(<Icon data-ink-kind={kind} />);
}
