import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { Components, componentOf, MoveDialog } from "@earendil-works/pi-roam/v1/web";
import { CodingScreenTitle, SessionHere, SessionStripView } from "@earendil-works/pi-roam/v1/web/coding";
import { PaneTab } from "@earendil-works/pi-roam/v1/web/layout";
import { AnswerFoot, type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { AnswerFootNamingCode } from "../conversation/code-blocks.tsx";
import { ComposerHere } from "../conversation/composers.tsx";
import { FailureWays } from "../conversation/failure-ways.tsx";
import { FirstSend } from "../conversation/first-send.tsx";
import { IdleSend } from "../conversation/idle-send.tsx";
import { Recall } from "../conversation/recall.tsx";
import { MoveAnywhere } from "../page/move-dialog.tsx";
import { PaneTabWithMenu } from "../panes/pane-tab.tsx";
import { themePlugin } from "../plugin.ts";
import { SessionRepository } from "../session-bar/session-bar.tsx";
import { ScreenTitle } from "../session-bar/session-name.tsx";
import { SessionShare } from "../session-bar/session-share.tsx";
import { SessionStrip } from "../session-bar/session-strip.tsx";

/** What stands unseen in a composer, for what it knows; one part, as a phone shows two before the rest go into More. */
const InComposer = (props: ComposerButtonProps) => (
	<>
		<SessionRepository {...props} />
		<FailureWays {...props} />
		<Recall {...props} />
		<ComposerHere {...props} />
		{props.where.session !== undefined && props.where.conversation !== undefined ? (
			<IdleSend
				key={JSON.stringify([props.where.session, props.where.conversation])}
				session={props.where.session}
				conversation={props.where.conversation}
			/>
		) : null}
		{props.where.session === undefined ? <FirstSend key={props.where.workspace} /> : null}
	</>
);

export function registerComponents(self: FacetSelf): void {
	self.contribute(Components, [
		componentOf(AnswerFoot, AnswerFootNamingCode, { replaces: true }),
		componentOf(PaneTab, PaneTabWithMenu, { replaces: true }),
		componentOf(CodingScreenTitle, ScreenTitle, { replaces: true }),
		componentOf(SessionHere, SessionShare, { replaces: true }),
		componentOf(SessionStripView, SessionStrip, { replaces: true }),
		componentOf(MoveDialog, MoveAnywhere, { replaces: true }),
	]);
	composerPart(self, { slot: "controls", part: themePlugin.id("session-bar"), component: InComposer });
}
