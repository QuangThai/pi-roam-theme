// A folded project's status: the one its sessions ask for most, in the mark and word a session's own row has. Open, the
// sessions tell it themselves and the project says nothing (touches.css). Only the sessions right in it are looked at,
// not those of a project inside it.

import { Workspace } from "@earendil-works/pi-roam/v1";
import { messages as sessionsMessages } from "@earendil-works/pi-roam/v1/sessions";
import { useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { RailRow } from "@earendil-works/pi-roam/v1/web/coding";
import { markOf, SessionMark } from "@earendil-works/pi-roam/v1/web/sessions";
import { WorkingMark } from "@earendil-works/pi-roam/v1/web/transcript";
import { messages } from "../messages.ts";
import { newsOf } from "./place-news.ts";
import { useWaiting } from "./waiting-sessions.ts";

const READ = ["children"] as const;

export function PlaceStatus({ row }: { readonly row: RailRow }) {
	const { t } = useMessages(sessionsMessages);
	const own = useMessages(messages);
	const waiting = useWaiting();
	const place = row.kind === "workspace" && row.presence.kind === "present" ? row.workspace : undefined;
	const hold = useHeld(Workspace, place && { workspace: place }, READ);
	const status =
		hold.kind === "ready"
			? newsOf(
					hold.held.data.children.rows.map(({ workspace, presence }) =>
						waiting.has(workspace) ? "waiting" : presence.kind === "present" ? markOf(presence) : "idle",
					),
				)
			: "idle";
	if (status === "idle") return null;
	return (
		<span data-quangthai-place-status="">
			{status === "waiting" ? (
				<span data-quangthai-waiting="">{own.t("needsYou")}</span>
			) : status === "working" ? (
				<span aria-label={t("markWorking")} data-session-mark="working" role="img">
					<WorkingMark working />
				</span>
			) : (
				<SessionMark status={status} />
			)}
		</span>
	);
}
