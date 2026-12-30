import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { Translations } from "@earendil-works/pi-roam/v1";
import { readableName } from "../conversation/slack-words.ts";
import { messages, unopened } from "../messages.ts";
import { chromeTimes, codingTimes, thingsTimes, times } from "../page/day-clock.ts";
import { kindOfFile } from "../panes/file-kind.ts";
import { cutName } from "../session-bar/cut-name.ts";

import { moveTitle, newIn } from "./dialog-titles.ts";

/** What Delete says of a session as of a project: Pi speaks of "the places and sessions below" for both. */
const GOES =
	"Everything in it goes too, with any sessions and things inside, even ones you can't see. This can't be undone.";

export function registerTranslations(self: FacetSelf): void {
	self.contribute(Translations, [
		...messages.translations,
		...unopened.translations,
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
				newIn,
				moveTitle,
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
}
