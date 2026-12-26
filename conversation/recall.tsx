// ↑ in an empty composer brings back what the reader sent last, ↑ again what they sent before it, and ↓ goes forward to
// the empty field, as in a terminal. Elanor's composer can do this (`useRecall`) and Pi doesn't ask it to. The messages
// are read as ↑ is pressed, so a conversation nobody recalls in costs nothing.

import { Composer, type ComposerValue } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { useAction, useHeld, useMe } from "@earendil-works/pi-roam/v1/web";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { type KeyboardEvent as ReactKey, useEffect, useEffectEvent, useRef, useState } from "react";
import { recallInputs } from "./said-again.ts";

const NONE: readonly ComposerValue[] = [];

export function Recall({ where: { session, conversation } }: ComposerButtonProps) {
	if (session === undefined || conversation === undefined) return null;
	return <History key={JSON.stringify([session, conversation])} session={session} conversation={conversation} />;
}
function History({ session, conversation }: { session: SessionId; conversation: ConversationKey }) {
	const [mark, setMark] = useState<HTMLElement | null>(null);
	const { empty } = Composer.useStatus();
	const [said, setSaid] = useState(NONE);
	const [pending, request] = useState(false);
	// Capture the field during keydown. A second key or a blur can arrive before React mounts the reader.
	const waiting = useRef<HTMLElement | null>(null);
	const cancel = useEffectEvent(() => {
		if (!waiting.current) return;
		waiting.current = null;
		request(false);
	});
	const recall = Composer.useRecall(said as ComposerValue[], { from: "empty" });
	const step = useEffectEvent((event: KeyboardEvent) => {
		const native = { nativeEvent: event, preventDefault: () => event.preventDefault() };
		recall(native as ReactKey<HTMLElement>);
	});
	const pressed = useEffectEvent((event: KeyboardEvent) => {
		if (event.defaultPrevented || event.isComposing) return;
		if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
		if (waiting.current && (event.key === "ArrowDown" || event.key === "Escape")) {
			cancel();
			event.preventDefault();
			return;
		}
		if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
		if (event.key !== "ArrowUp" || !empty) return step(event);
		event.preventDefault();
		if (!event.repeat && event.currentTarget instanceof HTMLElement) {
			waiting.current = event.currentTarget;
			request(true);
		}
	});
	useEffect(() => {
		const field = mark?.closest("[data-composer]")?.querySelector<HTMLElement>("[data-message]");
		// Before the composer's own keys: React hears a key at the page's root, after the field.
		const listen = (event: KeyboardEvent) => pressed(event);
		const stop = () => cancel();
		field?.addEventListener("keydown", listen);
		field?.addEventListener("blur", stop);
		field?.addEventListener("input", stop);
		return () => {
			field?.removeEventListener("keydown", listen);
			field?.removeEventListener("blur", stop);
			field?.removeEventListener("input", stop);
		};
	}, [mark]);
	useEffect(() => {
		const field = waiting.current;
		if (!field || pending) return;
		waiting.current = null;
		if (said.length && field.matches("[data-message][data-empty]:focus"))
			step(new KeyboardEvent("keydown", { key: "ArrowUp", cancelable: true }));
	}, [said, pending]);
	return (
		<>
			<span hidden ref={setMark} />
			{pending && (
				<Said
					session={session}
					conversation={conversation}
					onSaid={(next) => {
						if (waiting.current) {
							request(false);
							setSaid(next);
						}
					}}
				/>
			)}
		</>
	);
}

const NO_READ = [] as const;
function Said({
	session,
	conversation,
	onSaid,
}: {
	readonly session: SessionId;
	readonly conversation: ConversationKey;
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
			return recallInputs((query) => reader.entries(query, ctx), person);
		}),
	);
	const tell = useEffectEvent(onSaid);
	useEffect(() => {
		if (hold.kind !== "ready" && hold.kind !== "failed") return;
		let here = true;
		void read().then((result) => {
			if (here) tell(result.kind === "done" ? result.value : NONE);
		});
		return () => {
			here = false;
		};
	}, [hold.kind]);
	return null;
}
