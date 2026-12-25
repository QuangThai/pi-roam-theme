// A folded project's status: the one its sessions ask for most, in the mark and word a session's own row has. Open, the
// sessions tell it themselves and the project says nothing (touches.css). Only the sessions right in it are looked at,
// not those of a project inside it. It names the failed ones even while another status comes first: the word over the
// projects counts them while that is folded (failed-sessions.ts).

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
	const sessions =
		hold.kind === "ready"
			? hold.held.data.children.rows.map(({ workspace, presence }) => ({
					workspace,
					status: waiting.has(workspace) ? "waiting" : presence.kind === "present" ? markOf(presence) : "idle",
				}))
			: [];
	const status = newsOf(sessions.map((session) => session.status));
	const failed = sessions.filter((session) => session.status === "failed").map(({ workspace }) => workspace);
	if (status === "idle") return null;
	return (
		<span data-quangthai-failed-sessions={failed.join(" ") || undefined} data-quangthai-place-status="">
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
