// The sidebar's first group: the sessions whose agent waits for an answer of the reader's, whatever project they are in.
// Nothing at all, its label neither, while none does. Rows are Pi's own (`RailRowView`), made by its model from the level
// a session is in. A session listed here is not in the tree below too, as a pinned one isn't (waiting.tsx,
// styles/requests.css): it is back there once answered.

import { SideNavigation } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useLocate, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type RailModel, RailRowView } from "@earendil-works/pi-roam/v1/web/coding";
import { useEffect, useId, useMemo } from "react";
import { messages } from "../messages.ts";
import styles from "./needs-you.module.css";
import { list, useWaiting } from "./waiting-sessions.ts";

export function NeedsYou({ model }: { readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const label = useId();
	const waiting = useWaiting();
	if (waiting.size === 0) return null;
	return (
		<SideNavigation.Root aria-labelledby={label} className={styles.group} data-quangthai-needs-you="">
			<SideNavigation.Group aria-labelledby={label} role="group">
				<SideNavigation.GroupLabel className={styles.label} id={label}>
					{t("needsYou")}
				</SideNavigation.GroupLabel>
				<SideNavigation.List>
					{[...waiting].map((session) => (
						<Waiting key={session} model={model} session={session as WorkspaceId} />
					))}
				</SideNavigation.List>
			</SideNavigation.Group>
		</SideNavigation.Root>
	);
}

/** The row of `session`, once the page knows where it is. */
function Waiting({ session, model }: { readonly session: WorkspaceId; readonly model: RailModel }) {
	const located = useLocate({ kind: "workspace", workspace: session });
	const steps = located.kind === "ready" && located.placement === "workspace" ? located.path : undefined;
	const path = useMemo(() => (steps ?? []).slice(0, -1).map(({ workspace }) => workspace), [steps]);
	const answer = model.source.useLevel(path.at(-1), path);
	const held = answer.kind === "ready" ? answer.value : undefined;
	const row = useMemo(
		() => (held === undefined ? undefined : model.level(held).sessions.find((one) => one.workspace === session)),
		[held, model, session],
	);
	const drawn = row !== undefined;
	useEffect(() => (drawn ? list(session) : undefined), [drawn, session]);
	return row === undefined ? null : (
		<SideNavigation.Item data-quangthai-needs-you-row="">
			<RailRowView model={model} row={row} />
		</SideNavigation.Item>
	);
}
