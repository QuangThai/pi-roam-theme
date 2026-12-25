// The pictures sent with a message, above its words, where Pi has a chip with a file's name for each. Pi keeps what a
// chip stands for to itself: it is read from the conversation's record, the picture itself through Pi's Files as the
// reader, and a press on it is a press on its chip, which opens Pi's own viewer. A picture that can't be had stays a chip.

import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { AgentConversation, type EntriesQuery } from "@earendil-works/pi-roam/v1/sessions";
import { useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import styles from "./sent-pictures.module.css";
import { picturesOf, type Sent } from "./sent-pictures.ts";

/** A sent file Pi can show large, one given to the message itself: a file named in a sentence stays in it. */
const CHIP = '[data-transcript-user] button[data-mention-look]:has([data-file-chip="place"])';
const SHOWN = "data-quangthai-pictured";
const ALONE = "data-quangthai-pictures-alone";

/** A message with pictures: its bubble, which session it is of, and its entry there. */
type Message = { readonly bubble: HTMLElement; readonly session: SessionId; readonly entry: number };

export function SentPictures() {
	const [found, setFound] = useState<readonly Message[]>([]);
	useLayoutEffect(() => {
		const find = () =>
			setFound((last) => {
				const bubbles = new Set<HTMLElement>();
				for (const chip of document.querySelectorAll(CHIP)) {
					const bubble = chip.closest<HTMLElement>("[data-transcript-user] > *");
					if (bubble) bubbles.add(bubble);
				}
				const next = [...bubbles].flatMap(
					(bubble) => last.find((one) => one.bubble === bubble) ?? messageIn(bubble) ?? [],
				);
				return next.length === last.length && next.every((one, at) => one === last[at]) ? last : next;
			});
		find();
		return watchFor("[data-mention-look]", find);
	}, []);
	return found.map(({ bubble, session, entry }) =>
		createPortal(<Pictures bubble={bubble} entry={entry} session={session} />, bubble, `${session}/${entry}`),
	);
}

/** The message `bubble` shows; `undefined` for one not sent yet, and in a subagent's conversation. */
function messageIn(bubble: Element): Message | undefined {
	if (bubble.closest('[data-pane^="side:"], [data-quangthai-paper]') !== null) return undefined;
	// Pi's own ids, written there by its session frame and its list.
	const session = bubble.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession;
	const entry = Number(/^e:(\d+)$/.exec(bubble.closest<HTMLElement>("[data-row-key]")?.dataset.rowKey ?? "")?.[1]);
	return session === undefined || !Number.isInteger(entry)
		? undefined
		: { bubble: bubble as HTMLElement, session: session as SessionId, entry };
}

const NO_READ = [] as const;

/** What was read before, for a message scrolled back to: nothing there moves then. */
const known = new Map<string, readonly Sent[]>();

function Pictures({ bubble, session, entry }: Message) {
	const place = useConversationLocation(session, undefined);
	const conversation = place.kind === "ready" ? place.key : undefined;
	const hold = useHeld(AgentConversation, conversation && { session, conversation }, NO_READ);
	const reader = hold.kind === "ready" ? hold.held.can.read : undefined;
	const key = `${session}/${entry}`;
	const [sent, setSent] = useState(() => known.get(key));
	const action = useAction();
	const read = useEffectEvent((from: NonNullable<typeof reader>) => {
		const at = entry as NonNullable<EntriesQuery["minEntry"]>;
		return action.overlap((ctx) => from.entries({ minEntry: at, maxEntry: at, limit: 1 }, ctx));
	});
	useEffect(() => {
		if (reader === undefined || sent !== undefined) return;
		let here = true;
		void read(reader).then((result) => {
			if (!here || result.kind !== "done") return;
			const pictures = picturesOf(result.value.items[0]);
			known.set(key, pictures);
			setSent(pictures);
		});
		return () => {
			here = false;
		};
	}, [reader, sent, key]);
	if (sent === undefined || sent.length === 0) return null;
	return (
		<div className={styles.pictures} data-quangthai-pictures="">
			{sent.map((one, at) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: what a message was sent with never changes.
				<Picture at={at} bubble={bubble} key={at} sent={one} session={session} />
			))}
		</div>
	);
}

/** The pictures loaded, by machine and path: a file sent is not written again. */
const loaded = new Map<string, string>();
/** The most kept; the oldest goes first, and is loaded again where it is still wanted. */
const MOST = 60;

function Picture({
	sent: { machine, path, label },
	session,
	bubble,
	at,
}: {
	readonly sent: Sent;
	readonly session: SessionId;
	readonly bubble: HTMLElement;
	readonly at: number;
}) {
	const { t } = useMessages(messages);
	const hold = useHeld(Files, { workspace: session, machine: machine as MachineId }, NO_READ);
	const files = hold.kind === "ready" ? hold.held.plain : undefined;
	const key = `${machine}\n${path}`;
	const [source, setSource] = useState(() => loaded.get(key));
	const [failed, setFailed] = useState(false);
	const action = useAction();
	const load = useEffectEvent((from: NonNullable<typeof files>) =>
		action.overlap(async (ctx) => {
			const { url } = await from.download({ path, lasts: "once" }, ctx);
			const answer = await fetch(url, { signal: ctx.abortSignal });
			return answer.ok ? await answer.blob() : undefined;
		}),
	);
	useEffect(() => {
		if (files === undefined || source !== undefined) return;
		let here = true;
		void load(files).then((result) => {
			const bytes = result.kind === "done" ? result.value : undefined;
			if (!here) return;
			if (bytes === undefined) return setFailed(true);
			const made = URL.createObjectURL(bytes);
			loaded.set(key, made);
			for (const [oldest, address] of loaded) {
				if (loaded.size <= MOST) break;
				loaded.delete(oldest);
				URL.revokeObjectURL(address);
			}
			setSource(made);
		});
		return () => {
			here = false;
		};
	}, [files, source, key]);
	const shows = !failed && hold.kind !== "failed" && hold.kind !== "unavailable";
	useLayoutEffect(() => {
		if (!shows) return;
		const chip = chipOf(bubble, at);
		if (chip === undefined) return;
		chip.setAttribute(SHOWN, String(at));
		const words = chip.closest("p");
		const body = words?.parentElement;
		if (words && body && saysNothing(words)) body.setAttribute(ALONE, "");
		return () => {
			chip.removeAttribute(SHOWN);
			body?.removeAttribute(ALONE);
		};
	}, [shows, bubble, at]);
	if (!shows) return null;
	return (
		<button
			aria-label={t("showPicture", label)}
			className={styles.picture}
			data-quangthai-picture={source === undefined ? "coming" : "shown"}
			onClick={() => bubble.querySelector<HTMLElement>(`[${SHOWN}="${at}"]`)?.click()}
			type="button"
		>
			{source === undefined ? null : <img alt="" draggable={false} onError={() => setFailed(true)} src={source} />}
		</button>
	);
}

/** The chip of picture `at` of those sent in `bubble`: both are in the message's order. */
const chipOf = (bubble: Element, at: number): Element | undefined =>
	[...bubble.querySelectorAll('button[data-mention-look]:has([data-file-chip="place"])')][at];

/** Whether `words` hold nothing but pictures shown. */
const saysNothing = (words: Element): boolean =>
	[...words.childNodes].every((node) =>
		node instanceof Element ? node.hasAttribute(SHOWN) : (node.textContent ?? "").trim() === "",
	);
