// The pictures sent with a message, above its words, where Pi has a chip with a file's name for each. Pi keeps what a
// chip stands for to itself: it is read from the conversation's record, the picture itself through Pi's Files as the
// reader, and a press on it is a press on its chip, which opens Pi's own viewer. A picture that can't be had stays a chip.

import type { SessionId, WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files } from "@earendil-works/pi-roam/v1/files";
import { AgentConversation, type EntriesQuery } from "@earendil-works/pi-roam/v1/sessions";
import { useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useConversationLocation } from "@earendil-works/pi-roam/v1/web/sessions";
import { memo, useEffect, useEffectEvent, useLayoutEffect, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { moveThumbnail, PictureNavigation } from "./picture-navigation.tsx";
import styles from "./sent-pictures.module.css";
import { pictureName, picturesOf, type Sent } from "./sent-pictures.ts";
import { keepPreview, sentThumbnail } from "./thumbnail.ts";

/** A sent file Pi can show large, one given to the message itself: a file named in a sentence stays in it. */
const CHIP = '[data-transcript-user] button[data-mention-look]:has([data-file-chip="place"])';
const SHOWN = "data-quangthai-pictured";
const ALONE = "data-quangthai-pictures-alone";

/** A message with pictures: its bubble, which session it is of, and its entry there. */
type Message = { readonly bubble: HTMLElement; readonly session: SessionId; readonly entry: number };
type Pending = { readonly bubble: HTMLElement; readonly entry: undefined };
type Mounted = (Message | Pending) & { readonly key: number };

export function SentPictures() {
	const [found, setFound] = useState<readonly Mounted[]>([]);
	useLayoutEffect(() => {
		let last: readonly Mounted[] = [];
		let key = 0;
		const find = (initial = false) => {
			const bubbles = new Set<HTMLElement>();
			for (const chip of document.querySelectorAll(CHIP)) {
				const bubble = chip.closest<HTMLElement>("[data-transcript-user] > *");
				if (bubble) bubbles.add(bubble);
			}
			const byBubble = new Map(last.map((item) => [item.bubble, item]));
			const next = [...bubbles].flatMap<Mounted>((bubble) => {
				const previous = byBubble.get(bubble);
				if (previous?.entry !== undefined) return previous;
				const message = messageIn(bubble);
				if (!message) return [];
				if (previous && message.entry === undefined) return previous;
				return { ...message, key: ++key };
			});
			if (next.length === last.length && next.every((one, at) => one === last[at])) return;
			last = next;
			if (initial) setFound(next);
			else flushSync(() => setFound(next));
		};
		find(true);
		return watchFor('[data-mention-look], [data-file-chip="place"]', find);
	}, []);
	return found.map(({ key, ...item }) =>
		item.entry === undefined ? <Waiting key={key} bubble={item.bubble} pending /> : <Pictures key={key} {...item} />,
	);
}

/** Reserve space for queued uploads before Pi assigns the permanent entry number. */
function messageIn(bubble: HTMLElement): Message | Pending | undefined {
	if (bubble.closest('[data-pane^="side:"], [data-quangthai-paper]') !== null) return undefined;
	// Pi's own ids, written there by its session frame and its list.
	const session = bubble.closest<HTMLElement>("[data-coding-session]")?.dataset.codingSession;
	const row = bubble.closest<HTMLElement>("[data-row-key]")?.dataset.rowKey ?? "";
	if (
		bubble.closest('[data-transcript-user="own"][data-pending]') &&
		(row.startsWith("q:") || bubble.closest("[data-transcript-handed-row]")) &&
		pictureChips(bubble).length
	) {
		return { bubble, entry: undefined };
	}
	const entry = Number(/^e:(\d+)$/.exec(row)?.[1]);
	return session === undefined || !Number.isInteger(entry)
		? undefined
		: { bubble, session: session as SessionId, entry };
}

const NO_READ = [] as const;

/** What was read before, for a message scrolled back to: nothing there moves then. */
const known = new Map<string, readonly Sent[]>();

// A new row should not rerender every previous picture during the synchronous commit.
const Pictures = memo(function Pictures({ bubble, session, entry }: Message) {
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
			if (!here) return;
			if (result.kind !== "done") return setSent([]);
			const pictures = picturesOf(result.value.items[0]);
			known.set(key, pictures);
			setSent(pictures);
		});
		return () => {
			here = false;
		};
	}, [reader, sent, key]);
	if (sent === undefined) {
		if (place.kind === "ready" && hold.kind !== "loading" && !reader) return null;
		return <Waiting bubble={bubble} />;
	}
	if (sent.length === 0) return null;
	return createPortal(
		<div className={styles.pictures} data-quangthai-pictures="">
			{sent.map((one, at) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: what a message was sent with never changes.
				<Picture at={at} bubble={bubble} key={at} sent={one} session={session} />
			))}
		</div>,
		bubble,
	);
});

// Reserve the same space before the session read returns. Never use a filename to fetch a file.
function Waiting({ bubble, pending = false }: { readonly bubble: HTMLElement; readonly pending?: boolean }) {
	const [waiting, setWaiting] = useState(true);
	useEffect(() => {
		if (pending) return;
		const timer = setTimeout(() => setWaiting(false), 5000);
		return () => clearTimeout(timer);
	}, [pending]);
	if (!waiting) return null;
	// React installs delegated listeners even on empty portals. Keep reading the
	// entry above, but leave ordinary file bubbles alone until a picture is known.
	const chips = pictureChips(bubble);
	if (!chips.length) return null;
	return createPortal(
		<div className={styles.pictures} data-quangthai-pictures="">
			{chips.map((chip, at) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: immutable message order
				<Placeholder at={at} bubble={bubble} key={at} chip={chip} />
			))}
		</div>,
		bubble,
	);
}

function Placeholder({
	bubble,
	at,
	chip,
}: {
	readonly bubble: HTMLElement;
	readonly at: number;
	readonly chip: HTMLButtonElement;
}) {
	usePictureChip(bubble, at, true);
	return (
		<button type="button" className={styles.picture} data-quangthai-picture="coming" onClick={() => chip.click()}>
			{chip.querySelector('[data-file-chip="name"]')?.textContent}
		</button>
	);
}

/** The pictures loaded, by machine and path: a file sent is not written again. */
const loaded = new Map<string, string>();

/** An uploaded picture's preview, read through Pi's Files as the reader; `shows` is false once it can't be had. */
export function usePictureSource(workspace: WorkspaceId, machine: string, path: string) {
	const hold = useHeld(Files, { workspace, machine: machine as MachineId }, NO_READ);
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
		void load(files).then(async (result) => {
			const bytes = result.kind === "done" ? result.value : undefined;
			if (!here) return;
			if (bytes === undefined) return setFailed(true);
			const preview = /\.(png|jpe?g|bmp)$/i.test(path) ? await sentThumbnail(bytes, () => here) : bytes;
			if (!here) return;
			const made = URL.createObjectURL(preview);
			// Keep the filename visible until the first frame can actually be drawn.
			const image = new Image();
			image.src = made;
			try {
				await image.decode();
			} catch {
				URL.revokeObjectURL(made);
				if (here) setFailed(true);
				return;
			}
			if (!here) {
				URL.revokeObjectURL(made);
				return;
			}
			setSource(keepPreview(loaded, key, made));
		});
		return () => {
			here = false;
		};
	}, [files, source, key, path]);
	const shows = !failed && hold.kind !== "failed" && hold.kind !== "unavailable";
	return { source, shows, fail: () => setFailed(true) };
}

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
	const [origin, open] = useState<HTMLButtonElement>();
	const { source, shows, fail } = usePictureSource(session, machine, path);
	usePictureChip(bubble, at, shows);
	if (!shows) return null;
	return (
		<>
			<button
				aria-label={t("showPicture", label)}
				className={styles.picture}
				data-quangthai-picture={source === undefined ? "coming" : "shown"}
				onKeyDown={moveThumbnail}
				onClick={(event) => {
					const chip = bubble.querySelector<HTMLElement>(`[${SHOWN}="${at}"]`);
					if (!chip) return;
					if (bubble.querySelectorAll("[data-quangthai-picture]").length > 1) open(event.currentTarget);
					chip.click();
				}}
				type="button"
			>
				{source === undefined ? (
					label
				) : (
					<img alt="" decoding="async" draggable={false} onError={fail} src={source} />
				)}
			</button>
			{origin && <PictureNavigation origin={origin} path={path} end={() => open(undefined)} />}
		</>
	);
}

/** The chip of picture `at` of those sent in `bubble`: both are in the message's order. */
const pictureChips = (bubble: Element) =>
	[...bubble.querySelectorAll<HTMLButtonElement>('button[data-mention-look]:has([data-file-chip="place"])')].filter(
		(chip) => pictureName(chip.querySelector('[data-file-chip="name"]')?.textContent ?? ""),
	);

function usePictureChip(bubble: HTMLElement, at: number, shows: boolean) {
	useLayoutEffect(() => {
		if (!shows) return;
		const chip = pictureChips(bubble)[at];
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
}

/** Whether `words` hold nothing but pictures shown. */
const saysNothing = (words: Element): boolean =>
	[...words.childNodes].every((node) =>
		node instanceof Element ? node.hasAttribute(SHOWN) : (node.textContent ?? "").trim() === "",
	);
