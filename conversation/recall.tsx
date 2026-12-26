// ↑ in an empty composer brings back what the reader sent last, ↑ again what they sent before it, and ↓ goes forward to
// the empty field, as in a terminal. Elanor's composer can do this (`useRecall`) and Pi doesn't ask it to. The messages
// are read as ↑ is pressed, so a conversation nobody recalls in costs nothing.

import { Composer, type ComposerValue } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { useAction, useHeld, useMe } from "@earendil-works/pi-roam/v1/web";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type KeyboardEvent as ReactKey, useEffect, useEffectEvent, useState } from "react";
import { type Entry, everSaid } from "./said-again.ts";

const NONE: readonly ComposerValue[] = [];

export function Recall({ where: { session, conversation } }: ComposerButtonProps) {
	const [mark, setMark] = useState<HTMLElement | null>(null);
	const { empty } = Composer.useStatus();
	const [said, setSaid] = useState(NONE);
	// How often ↑ was pressed in an empty field, and which of those was answered.
	const [asked, setAsked] = useState(0);
	const [answered, setAnswered] = useState(0);
	const recall = Composer.useRecall(said as ComposerValue[], { from: "empty" });
	const step = useEffectEvent((event: KeyboardEvent) => {
		const native = { nativeEvent: event, preventDefault: () => event.preventDefault() };
		recall(native as ReactKey<HTMLElement>);
	});
	const pressed = useEffectEvent((event: KeyboardEvent) => {
		if (event.defaultPrevented || event.isComposing) return;
		if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
		if (event.key !== "ArrowUp" || !empty) return step(event);
		event.preventDefault();
		if (asked === answered) setAsked(asked + 1);
	});
	useEffect(() => {
		const field = mark?.closest("[data-composer]")?.querySelector<HTMLElement>("[data-message]");
		// Before the composer's own keys: React hears a key at the page's root, after the field.
		const listen = (event: KeyboardEvent) => pressed(event);
		field?.addEventListener("keydown", listen);
		return () => field?.removeEventListener("keydown", listen);
	}, [mark]);
	useEffect(() => {
		if (answered > 0) step(new KeyboardEvent("keydown", { key: "ArrowUp", cancelable: true }));
	}, [answered]);
	return (
		<>
			<span hidden ref={setMark} />
			{asked > 0 && session !== undefined && conversation !== undefined ? (
				<Said
					ask={asked}
					conversation={conversation}
					onSaid={(next) => {
						setSaid(next);
						setAnswered(asked);
					}}
					session={session}
				/>
			) : null}
		</>
	);
}

const NO_READ = [] as const;
/** The most Pi gives of a conversation at once. */
const PAGE = 100;
/** Enough to go back through, and as far as is read for them: an answer's steps are entries too. */
const ENOUGH = 20;
const PAGES = 5;

/** Reads what the reader said in the conversation, once for each `ask`. */
function Said({
	session,
	conversation,
	ask,
	onSaid,
}: {
	readonly session: SessionId;
	readonly conversation: ConversationKey;
	readonly ask: number;
	readonly onSaid: (said: readonly ComposerValue[]) => void;
}) {
	const me = useMe();
	const person = me?.kind === "person" ? me.person : undefined;
	const hold = useHeld(AgentConversation, { session, conversation }, NO_READ);
	const reader = hold.kind === "ready" ? hold.held.can.read : undefined;
	const reading = useAction();
	const read = useEffectEvent(() =>
		reading.overlap(async (ctx) => {
			if (reader === undefined || person === undefined) return NONE;
			// The oldest first, as Pi gives each page of them.
			let said: readonly ComposerValue[] = [];
			let before: Entry["id"] | undefined;
			for (let page = 0; page < PAGES && said.length < ENOUGH; page++) {
				const older = before === undefined ? {} : { maxEntry: before };
				const { items, more } = await reader.entries({ order: "descending", limit: PAGE, ...older }, ctx);
				const entries = items as readonly Entry[];
				said = [...everSaid(entries, person), ...said];
				const first = entries[0]?.id;
				if (!more || first === undefined || first <= 1) break;
				before = (first - 1) as Entry["id"];
			}
			return said;
		}),
	);
	const tell = useEffectEvent(onSaid);
	useEffect(() => {
		if (ask === 0 || (hold.kind !== "ready" && hold.kind !== "failed")) return;
		let here = true;
		void read().then((result) => {
			if (here) tell(result.kind === "done" ? result.value : NONE);
		});
		return () => {
			here = false;
		};
	}, [ask, hold.kind]);
	return null;
}
