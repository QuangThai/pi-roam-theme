// The theme on the page: its colours, type and corners through Pi Roam's design tokens (styles/theme.css), what tokens
// can't say (styles/touches.css for the frame, styles/chat.css for the conversation), the sidebar's first row and
// first group (sidebar/rail-head.tsx, sidebar/needs-you.tsx), and the files an answer changed above the row under it, Pi's own row kept
// (conversation/answer-files.tsx). Turning the plugin off brings Pi's own look back whole.

// biome-ignore assist/source/organizeImports: the order of these imports is the order of the built stylesheet.
import { defineFacet, type KindName, Translations } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { CodeIcon, command, Components, componentOf, MoveDialog, pageHold } from "@earendil-works/pi-roam/v1/web";
import {
	CodingRailRows,
	CodingRailSections,
	CodingScreenTitle,
	SessionHere,
	SessionStripView,
} from "@earendil-works/pi-roam/v1/web/coding";
import { fileViewer } from "@earendil-works/pi-roam/v1/web/files";
import { PaneTab } from "@earendil-works/pi-roam/v1/web/layout";
import { preferenceSection, preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { AnswerFoot, type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { AnswerFootNamingCode, CodeBlocks } from "./conversation/code-blocks.tsx";
import { ArchiveFoot } from "./sidebar/archive-foot.ts";
import { NeedsYou } from "./sidebar/needs-you.tsx";
import { RailGroups } from "./sidebar/rail-groups.tsx";
import { RailHead } from "./sidebar/rail-head.tsx";
import { ChatWidth, PreviewWidth, Contrast, Glass } from "./settings/appearance.ts";
import {
	AppearanceHold,
	ChatPicker,
	PreviewPicker,
	ContrastPicker,
	GlassPicker,
} from "./settings/appearance-settings.tsx";
import { CodeFont, CodeSize, TerminalSize, TextSize } from "./settings/code-type.ts";
import {
	CodeFontPicker,
	CodeSizePicker,
	CodeTypeHold,
	TerminalSizePicker,
	TextSizePicker,
} from "./settings/code-type-settings.tsx";
import { ComposerHere } from "./conversation/composers.tsx";
import { IdleSend } from "./conversation/idle-send.tsx";
import { FirstSend } from "./conversation/first-send.tsx";
import { Recall } from "./conversation/recall.tsx";
import { FailureWays } from "./conversation/failure-ways.tsx";
import { ConversationNotes } from "./conversation/conversation-notes.tsx";
import { messages } from "./messages.ts";
import { PaneTabWithMenu } from "./panes/pane-tab.tsx";
import { BarColor } from "./palettes/bar-color.ts";
import { PaletteHold } from "./palettes/palette-hold.ts";
import { PaletteIcon } from "./palettes/palette-icon.tsx";
import { PaletteSection } from "./palettes/palette-section.tsx";
import { PlaceStatus } from "./sidebar/place-status.tsx";
import { themePlugin } from "./plugin.ts";
import { cutName } from "./session-bar/cut-name.ts";
import { CutNames } from "./session-bar/cut-names.ts";
import { SessionRepository } from "./session-bar/session-bar.tsx";
import { NotOpenWord } from "./session-bar/not-open-word.ts";
import { ScreenTitle } from "./session-bar/session-name.tsx";
import { SessionShare } from "./session-bar/session-share.tsx";
import { SessionStrip } from "./session-bar/session-strip.tsx";
import { AttachedPictures } from "./conversation/attached-pictures.tsx";
import { QueueStatus } from "./conversation/queue.tsx";
import { TableTools } from "./conversation/table-tools.tsx";
import { MessageCopy } from "./conversation/message-copy.tsx";
import { SentPictures } from "./conversation/sent-pictures.tsx";
import { RecentModels } from "./conversation/recent-models.ts";
import { SaidTwice } from "./conversation/said-twice.ts";
import { SlackFilter } from "./conversation/slack-filter.tsx";
import { SlackMessages } from "./conversation/slack-messages.ts";
import { SlackNames } from "./conversation/slack-names.ts";
import { readableName } from "./conversation/slack-words.ts";
import { FailedCount } from "./conversation/failed-count.ts";
import { OpenAtEnd } from "./conversation/open-at-end.ts";
import { ReadingPlace } from "./conversation/reading-place.ts";
import { chromeTimes, codingTimes, thingsTimes, times } from "./page/day-clock.ts";
import { SettingsUp } from "./page/settings-up.tsx";
import { SettingsCommands, settingsCommands } from "./page/settings-commands.ts";
import { MoveAnywhere } from "./page/move-dialog.tsx";
import { RenameField } from "./page/rename-field.ts";
import { UsageDetails } from "./conversation/usage-details.tsx";
import { OnPaper } from "./page/on-paper.ts";
import { TabTitle } from "./page/tab-title.tsx";
import { WayHome } from "./page/way-home.tsx";
import { SearchGroups } from "./page/search-groups.ts";
import { EndedTerminals } from "./panes/ended-terminals.tsx";
import { TableViewer } from "./panes/table-viewer.tsx";
import { SkillRows } from "./settings/skill-rows.tsx";
import { ThemeRow, THEMES } from "./settings/theme-row.ts";
import { BarWidth } from "./settings/bar-width.ts";
import { FileFilter } from "./panes/file-filter.tsx";
import { FileMenu } from "./panes/file-menu.tsx";
import { FindInFile } from "./panes/file-find.tsx";
import { FileWrap } from "./panes/file-wrap.tsx";
import { kindOfFile } from "./panes/file-kind.ts";
import { ListKeys } from "./panes/list-keys.ts";
import { PanePlace } from "./panes/pane-place.ts";
import { TabInView } from "./panes/tab-in-view.ts";
import { TerminalColors } from "./terminal/terminal-colors.ts";
import { WholeName } from "./sidebar/whole-name.tsx";
import { WaitingSessions } from "./sidebar/waiting.tsx";
import "./fonts/fonts.css";
import "./styles/theme.css";
import "./styles/palettes.css";
import "./styles/touches.css";
import "./styles/chat.css";
import "./styles/rail-head.css";
import "./styles/rail-groups.css";
import "./styles/loading.css";
import "./styles/markdown.css";
import "./icons/icons.css";
import "./icons/file-icons.css";
import "./styles/panes.css";
import "./styles/settings.css";
import "./styles/requests.css";
import "./styles/phone.css";
import "./styles/tablet.css";
import "./styles/appearance.css";
import "./styles/print.css";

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

/** What Delete says of a session as of a project: Pi speaks of "the places and sessions below" for both. */
const GOES =
	"Everything in it goes too, with any sessions and things inside, even ones you can't see. This can't be undone.";

export default defineFacet((_host, self) => {
	self.contribute(Translations, [
		...messages.translations,
		...times,
		{ namespace: "pi.chrome", locale: "en", override: true, messages: { ...chromeTimes, theme: "Appearance mode" } },
		// The add menu's last item is "New…" in English, which reads as cut off: named as the sidebar's menu names it.
		{
			namespace: "pi.coding",
			locale: "en",
			override: true,
			messages: {
				newThing: "New thing…",
				...codingTimes,
				removeTitle: (name: string) => `Delete “${cutName(name)}”?`,
				removeWorkspace: GOES,
			},
		},
		{
			namespace: "pi.sessions",
			locale: "en",
			override: true,
			messages: { deleteTitle: (name: string) => `Delete “${cutName(name)}”?`, deleteText: GOES },
		},
		// The dialog a thing is made in, over a session named by its whole first message.
		{
			namespace: "pi.things.page",
			locale: "en",
			override: true,
			messages: {
				...thingsTimes,
				newIn: (name: string) => (name.length > 32 ? "New thing here" : `New in ${name}`),
				moveTitle: (name: string) => (name.length > 32 ? `Move “${name.slice(0, 32).trimEnd()}…”` : `Move ${name}`),
			},
		},
		// Share's note on what a session's agent may do to others, in one breath Pi's own.
		{
			namespace: "pi.agent-to-agent",
			locale: "en",
			override: true,
			messages: {
				shareSession: (place: string) =>
					`This session's agent can message the other sessions in ${place}, read their answers and stop them. People here can ask it to.`,
				sharePlace: (place: string) =>
					`The agents of the sessions here can message the other sessions in ${place}, read their answers and stop them. People here can ask them to.`,
			},
		},
		// "CH 99%" under the composer: how much of the last request the provider had kept. Only in English: an override stands
		// for a language's whole catalog, and what it leaves out falls back to English.
		{
			namespace: "pi.transcript",
			locale: "en",
			override: true,
			messages: {
				queuedSteer: "Queued · Steer",
				queuedFollowUp: "Queued · Follow-up",
				placeholder: "Ask anything…",
				placeholderTo: (name: string) => `Message ${readableName(name, "en")}…`,
				cacheFigure: (rate: number | null) => `Cache ${rate === null ? "–" : `${Math.round(rate * 100)}%`}`,
			},
		},
		// At an opened file's foot: "JSON · 169 bytes" for "169 bytes · application/json".
		{
			namespace: "pi.files",
			locale: "en",
			override: true,
			messages: { sizeAndType: (size: string, type: string) => `${kindOfFile(type)} · ${size}` },
		},
		// A Slack thread's subagent by when the thread started, where Pi names what an agent did with it.
		{
			namespace: "pi.subagents",
			locale: "en",
			override: true,
			messages: {
				spawned: (name: string) => `Started subagent ${readableName(name, "en")}`,
				spawning: (name: string) => `Starting subagent ${readableName(name, "en")}`,
				messaged: (name: string) => `Messaged ${readableName(name, "en")}`,
				readAnswer: (name: string) => `Read ${readableName(name, "en")}'s answer`,
				updated: (name: string) => `Updated ${readableName(name, "en")}`,
				stoppedAgent: (name: string) => `Stopped ${readableName(name, "en")}`,
				archivedAgent: (name: string) => `Archived ${readableName(name, "en")}`,
				openAgent: (name: string) => `Open ${readableName(name, "en")}'s transcript`,
			},
		},
	]);
	self.contribute(Components, [
		componentOf(AnswerFoot, AnswerFootNamingCode, { replaces: true }),
		componentOf(PaneTab, PaneTabWithMenu, { replaces: true }),
		componentOf(CodingScreenTitle, ScreenTitle, { replaces: true }),
		componentOf(SessionHere, SessionShare, { replaces: true }),
		componentOf(SessionStripView, SessionStrip, { replaces: true }),
		componentOf(MoveDialog, MoveAnywhere, { replaces: true }),
	]);
	composerPart(self, { slot: "controls", part: themePlugin.id("session-bar"), component: InComposer });
	pageHold(self, UsageDetails);
	pageHold(self, PaletteHold);
	pageHold(self, BarColor);
	preferenceSection(self, {
		name: THEMES,
		title: messages.message("themes"),
		icon: PaletteIcon,
		component: PaletteSection,
	});
	pageHold(self, AppearanceHold);
	preferenceView(self, {
		preference: ChatWidth,
		title: messages.message("chatWidth"),
		group: messages.message("appearanceGroup"),
		description: messages.message("chatHint"),
		component: ChatPicker,
	});
	preferenceView(self, {
		preference: PreviewWidth,
		title: messages.message("previewWidth"),
		group: messages.message("appearanceGroup"),
		description: messages.message("previewHint"),
		component: PreviewPicker,
	});
	preferenceView(self, {
		preference: Contrast,
		title: messages.message("contrast"),
		group: messages.message("appearanceGroup"),
		description: messages.message("contrastHint"),
		component: ContrastPicker,
	});
	preferenceView(self, {
		preference: Glass,
		title: messages.message("glassOpacity"),
		group: messages.message("appearanceGroup"),
		description: messages.message("glassHint"),
		component: GlassPicker,
	});
	pageHold(self, CodeTypeHold);
	preferenceView(self, {
		preference: TextSize,
		title: messages.message("textSize"),
		group: messages.message("codeGroup"),
		description: messages.message("textSizeHint"),
		component: TextSizePicker,
	});
	preferenceView(self, {
		preference: CodeFont,
		title: messages.message("codeFont"),
		group: messages.message("codeGroup"),
		description: messages.message("codeFontHint"),
		component: CodeFontPicker,
	});
	preferenceView(self, {
		preference: CodeSize,
		title: messages.message("codeSize"),
		group: messages.message("codeGroup"),
		description: messages.message("codeSizeHint"),
		component: CodeSizePicker,
	});
	preferenceView(self, {
		preference: TerminalSize,
		title: messages.message("terminalSize"),
		group: messages.message("codeGroup"),
		component: TerminalSizePicker,
	});
	pageHold(self, TerminalColors);
	pageHold(self, ListKeys);
	command(self, FindInFile);
	pageHold(self, FileWrap);
	pageHold(self, FileMenu);
	pageHold(self, FileFilter);
	settingsCommands(self);
	pageHold(self, SettingsCommands);
	pageHold(self, SettingsUp);
	pageHold(self, CutNames);
	pageHold(self, NotOpenWord);
	pageHold(self, SaidTwice);
	pageHold(self, RecentModels);
	pageHold(self, SentPictures);
	pageHold(self, AttachedPictures);
	pageHold(self, MessageCopy);
	pageHold(self, TableTools);
	pageHold(self, QueueStatus);
	pageHold(self, RenameField);
	pageHold(self, WayHome);
	pageHold(self, TabTitle);
	pageHold(self, OnPaper);
	pageHold(self, ConversationNotes);
	pageHold(self, CodeBlocks);
	pageHold(self, TabInView);
	pageHold(self, PanePlace);
	pageHold(self, SlackMessages);
	pageHold(self, SlackNames);
	pageHold(self, SlackFilter);
	pageHold(self, FailedCount);
	pageHold(self, OpenAtEnd);
	pageHold(self, ReadingPlace);
	pageHold(self, BarWidth);
	pageHold(self, ThemeRow);
	pageHold(self, SkillRows);
	pageHold(self, SearchGroups);
	pageHold(self, EndedTerminals);
	fileViewer(self, TableViewer);
	pageHold(self, WaitingSessions);
	pageHold(self, RailGroups);
	pageHold(self, ArchiveFoot);
	pageHold(self, WholeName);
	self.contribute(CodingRailRows, [
		{ kind: Project.name, mark: PlaceStatus },
		{ kind: "pi.html-widgets.widget" as KindName, icon: WidgetRowIcon },
	]);
	self.contribute(CodingRailSections, [
		{ slot: "header", part: themePlugin.id("head"), order: 1, component: RailHead },
		// Before Pinned (10).
		{ slot: "body", part: themePlugin.id("needs-you"), order: 5, component: NeedsYou },
	]);
});

// A lone row exposes a thing ID, not its kind. Do not infer it from the title or URL.
function WidgetRowIcon() {
	return <CodeIcon data-ink-kind="pi.html-widgets.widget" />;
}
