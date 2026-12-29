// The pictures attached to a message being written, small over its words: Pi shows a chip with a file's name for each,
// and one sees which picture it was only after sending it. They are read from what was picked, pasted or dropped, or
// from the message a picture was sent with, so a draft come back to after a reload has its chips alone. A copy of a
// draft keeps its files for a paste into any composer of the page (copied-draft.ts).

import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import type { MentionTypeName } from "@earendil-works/pi-roam/v1/mentions";
import { CloseIcon, useKeyMatch, useMessages } from "@earendil-works/pi-roam/v1/web";
import { pastedMentionParts } from "@earendil-works/pi-roam/v1/web/mentions";
import { memo, type ReactNode, type Ref, useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { AttachedFiles, type Chip } from "./attached-files.ts";
import styles from "./attached-pictures.module.css";
import { wayInto } from "./composers.tsx";
import { COPIED, type Piece, piecesOf, runsIn } from "./copied-draft.ts";
import { draftedPicture, pictureOf, type Sent } from "./sent-pictures.ts";
import { usePictureSource } from "./sent-pictures.tsx";
import { draftThumbnail } from "./thumbnail.ts";

const COMPOSER = "[data-composer]";
/** Pi's file mention, and the most lines it pastes as they are (its transcript/chips.tsx). */
const FILE = "pi.files.file" as MentionTypeName;
const PASTED_LINES = 10;
const CHIP = '[data-chip-kind="upload"], [data-file-chip="place"]';

/** A file given here, or a picture uploaded before, in a message taken back or copied. */
type Preview = { readonly name: string; readonly key: number } & ({ readonly file: File } | { readonly sent: Sent });
type Attached = { readonly id: string; readonly preview: Preview };
/** The last copy or cut out of a composer. */
type Copied = {
	readonly key: string;
	readonly field: Element;
	/** `undefined`: the copy's words don't tell where its files stood. */
	readonly pieces: readonly Piece<Preview>[] | undefined;
	readonly files: readonly { readonly id: string; readonly preview: Preview; readonly landed: boolean }[];
	/** Chips Pi gives back whole in the field they were copied in, as a mention or a quote. */
	readonly others: boolean;
};
type Pictures = { readonly composer: Element; readonly key: number; readonly pictures: readonly Attached[] };

export function AttachedPictures() {
	const [shown, setShown] = useState<readonly Pictures[]>([]);
	// Reference Pi's registered commands by id. Pi owns their defaults and personal bindings.
	const send = useKeyMatch({ id: "pi.transcript.send", title: messages.message("sendPictureDraft") });
	const queue = useKeyMatch({ id: "pi.transcript.queue", title: messages.message("queuePictureDraft") });
	const other = useKeyMatch({ id: "pi.transcript.send-other", title: messages.message("sendPictureOther") });
	const matchesSend = useEffectEvent((event: KeyboardEvent) => send(event) || queue(event) || other(event));
	useEffect(() => {
		const files = new AttachedFiles<Preview>();
		// Uploads can complete in a different order across concurrent composers.
		// Keep their pending filenames separate without retaining detached DOM nodes.
		const owners = new WeakMap<Element, symbol>();
		const owner = (composer: Element) => {
			const known = owners.get(composer);
			if (known) return known;
			const id = Symbol();
			owners.set(composer, id);
			return id;
		};
		let key = 0;
		const give = (composer: Element | null | undefined, list: FileList | null | undefined) => {
			if (composer && list?.length)
				files.give(
					[...list].map((file) => ({ name: file.name, file, key: key++ })),
					Date.now(),
					owner(composer),
				);
		};
		// Every file by its chip, for a copy: also those with no picture to show.
		let held: ReadonlyMap<string, Preview> = new Map();
		const taken = new Map<string, Preview>();
		const previewOf = (id: string): Preview | undefined => {
			const known = held.get(id) ?? taken.get(id);
			const sent = known ? undefined : draftedPicture(id);
			if (!sent) return known;
			const preview = { name: sent.label, sent, key: key++ };
			taken.set(id, preview);
			return preview;
		};
		let copied: Copied | undefined;
		let copying:
			| { event: Event; field: Element; runs: ReturnType<typeof runsIn<Preview>>; landed: Set<string> }
			| undefined;
		// Read before Pi hears of it: a cut takes the chips away.
		const beforeCopy = (event: ClipboardEvent) => {
			copying = undefined;
			const field = event.target instanceof Element ? event.target.closest(`${COMPOSER} [data-message]`) : null;
			const selection = getSelection();
			if (!field || !selection?.rangeCount || selection.isCollapsed) return;
			const landed = new Set<string>();
			const runs = runsIn<Preview>(field, selection.getRangeAt(0), (host, id) => {
				const marker = host.querySelector(CHIP);
				if (marker?.getAttribute("data-chip-kind") !== "upload") landed.add(id);
				return { name: marker ? readName(host, marker) : "", file: marker ? previewOf(id) : undefined };
			});
			copying = { event, field, runs, landed };
		};
		// After Pi wrote its own words, which stay as they are.
		const afterCopy = (event: ClipboardEvent) => {
			if (copying?.event !== event || !event.clipboardData) return;
			const { field, runs, landed } = copying;
			copying = undefined;
			copied = undefined;
			const chips = runs.filter((run) => typeof run !== "string");
			const own = chips.flatMap(({ id, file }) => (file ? [{ id, preview: file, landed: landed.has(id) }] : []));
			if (!own.length) return;
			const text = event.clipboardData.getData("text/plain").replaceAll("\r\n", "\n");
			copied = {
				key: crypto.randomUUID(),
				field,
				pieces: piecesOf(runs, text),
				files: own,
				others: own.length < chips.length,
			};
			event.clipboardData.setData(COPIED, copied.key);
		};
		/** Puts the files and words of `pieces` at the caret, in their order, each as a person's own. */
		const put = (field: Element, composer: Element, pieces: readonly Piece<Preview>[]) => {
			const way = wayInto(composer);
			let after = false;
			// The next one goes where this one left the caret, which Pi moves as it draws.
			for (const piece of pieces)
				flushSync(() => {
					if (typeof piece === "string") {
						// Pi set a space after the file.
						const words = after ? piece.replace(/^ /, "") : piece;
						after = false;
						if (words !== "") way?.insert(words);
						return;
					}
					after = true;
					if ("sent" in piece.file) {
						const { machine, path, label } = piece.file.sent;
						files.give([piece.file], Date.now(), owner(composer));
						way?.insert([
							{ kind: "mention", type: FILE, subject: { machine, path }, label, id: crypto.randomUUID() },
						]);
						return;
					}
					const data = new DataTransfer();
					data.items.add(piece.file.file);
					field.dispatchEvent(
						new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
					);
				});
		};
		const pasteCopied = (event: ClipboardEvent, field: Element, composer: Element) => {
			if (!copied || !wayInto(composer)) return;
			const { pieces, others } = copied;
			const again = (file: Preview): Preview => ({ ...file, key: key++ });
			const own = copied.field === field;
			// Pi gives back a file that landed, in the field it was copied in, and forgets one still on its way.
			const lost = own ? copied.files.filter(({ landed }) => !landed) : copied.files;
			if (own) {
				const twice = copied.files.filter(
					({ id, landed }) => landed && field.querySelector(`[data-chip-id="${CSS.escape(id)}"]`),
				);
				if (!lost.length || others || !pieces)
					files.give(
						twice.map(({ preview }) => again(preview)),
						Date.now(),
						owner(composer),
					);
				if (!lost.length) return;
			}
			if (pieces && !(own && others)) {
				event.preventDefault();
				event.stopImmediatePropagation();
				put(
					field,
					composer,
					pieces.map((piece) => (typeof piece === "string" ? piece : { ...piece, file: again(piece.file) })),
				);
				return;
			}
			// Pi's own paste keeps the other chips whole: the files it leaves out come after it.
			const rest = lost.map(({ id, preview }) => ({ id, file: again(preview) }));
			setTimeout(() => field.isConnected && put(field, composer, rest));
		};
		const change = ({ target }: Event) => {
			if (target instanceof HTMLInputElement && target.type === "file") give(target.closest(COMPOSER), target.files);
		};
		const paste = (event: ClipboardEvent) => {
			const data = event.clipboardData;
			if (!data || !(event.target instanceof Element)) return;
			const composer = event.target.closest(COMPOSER);
			if (data.files.length) return give(composer, data.files);
			const field = event.target.closest("[data-message]");
			if (!composer || !field) return;
			if (copied && data.getData(COPIED) === copied.key) return pasteCopied(event, field, composer);
			// A message sent: Pi makes its chips again, but not of a text it folds into one.
			if (data.getData("text/plain").split("\n").length > PASTED_LINES) return;
			const sent = (pastedMentionParts(data) ?? []).flatMap((part) =>
				typeof part === "string" ? [] : (pictureOf(part) ?? []),
			);
			if (sent.length)
				files.give(
					sent.map((one) => ({ name: one.label, sent: one, key: key++ })),
					Date.now(),
					owner(composer),
				);
		};
		const drop = (event: DragEvent) => {
			const list = event.dataTransfer?.files;
			if (!list?.length || !(event.target instanceof Element)) return;
			const zone = event.target.closest("[data-attach-drop]");
			const composer =
				event.target.closest(COMPOSER) ??
				(zone && [...zone.querySelectorAll(COMPOSER)].find((node) => node.closest("[data-attach-drop]") === zone));
			give(composer, list);
		};
		// Before Pi hears of them: it empties the field it takes them from.
		const signal = new AbortController();
		const on = { capture: true, signal: signal.signal };
		document.addEventListener("change", change, on);
		document.addEventListener("paste", paste, on);
		document.addEventListener("drop", drop, on);
		for (const kind of ["copy", "cut"] as const) {
			document.addEventListener(kind, beforeCopy, on);
			document.addEventListener(kind, afterCopy, { signal: signal.signal });
		}
		let current: readonly Pictures[] = [];
		const releases = new Map<Element, () => void>();
		const sending = (event: MouseEvent | KeyboardEvent) => {
			if (!current.length || !(event.target instanceof Element)) return;
			if (event instanceof KeyboardEvent) {
				if (event.isComposing || event.defaultPrevented) return;
				const field = event.target.hasAttribute("data-message")
					? event.target
					: event.target.closest("[data-message]");
				if (!field || field.hasAttribute("data-popup-open") || !matchesSend(event)) return;
			} else if (!event.target.closest("[data-composer-send]")) return;
			const composer = event.target.closest(COMPOSER);
			if (!composer || !current.some((item) => item.composer === composer)) return;
			releases.get(composer)?.();
			const release = reserveUntilMessage(composer, () => releases.delete(composer));
			if (release) releases.set(composer, release);
		};
		document.addEventListener("keydown", sending, on);
		document.addEventListener("click", sending, on);
		const update = () => {
			const chips: Chip[] = [];
			const groups = new Map<symbol, { composer: Element; pictures: Attached[] }>();
			for (const composer of document.querySelectorAll(COMPOSER)) {
				const nodes = composer.querySelectorAll<HTMLElement>("[data-chip-id]");
				if (!nodes.length) continue;
				const id = owner(composer);
				groups.set(id, { composer, pictures: [] });
				for (let i = 0; i < nodes.length; i++) {
					const node = nodes[i];
					const marker = node.querySelector(CHIP);
					if (!marker) continue;
					chips.push({ id: node.getAttribute("data-chip-id") ?? "", name: readName(node, marker), owner: id });
				}
			}
			held = files.of(chips, Date.now());
			for (const id of taken.keys()) if (!chips.some((chip) => chip.id === id)) taken.delete(id);
			for (const { id, owner } of chips) {
				const preview = previewOf(id);
				if (!preview || !owner || ("file" in preview && !preview.file.type.startsWith("image/"))) continue;
				groups.get(owner)?.pictures.push({ id, preview });
			}
			const next: Pictures[] = [];
			for (const { composer, pictures } of groups.values()) {
				if (!pictures.length) continue;
				// Removing the strip in a neighbouring pane must not recreate these thumbnails.
				const previous = current.find((item) => item.composer === composer);
				next.push({ composer, pictures, key: previous?.key ?? key++ });
			}
			if (same(current, next)) return;
			current = next;
			// Commit in the chip's mutation callback, before Pi paints the editor at its old height.
			flushSync(() => setShown(next));
		};
		// Pi can mount a chip's contents after its host. Typing and preview updates need no scan.
		const stop = watchFor(`${COMPOSER}, [data-chip-id], [data-chip-kind="upload"], [data-file-chip="place"]`, update);
		return () => {
			for (const release of releases.values()) release();
			stop();
			signal.abort();
		};
	}, []);
	return shown.map(({ composer, pictures, key }) =>
		createPortal(
			<ul className={styles.pictures} data-quangthai-attached="">
				{pictures.map(({ id, preview }) => (
					<Picture composer={composer} preview={preview} id={id} key={preview.key} />
				))}
			</ul>,
			composer,
			String(key),
		),
	);
}

// The editor clears before the transcript gets its row. At the bottom of the chat,
// reclaiming the strip in between shifts every visible row down, then back up.
function reserveUntilMessage(composer: Element, done: () => void) {
	const scope = composer.closest("[data-attach-drop]");
	if (!scope) return;
	const own = '[data-transcript-user="own"]';
	const observer = new MutationObserver((records) => {
		for (const { addedNodes } of records) {
			for (const node of addedNodes) {
				if (!(node instanceof Element)) continue;
				const message = node.matches(own) ? node : node.querySelector(own);
				if (message?.closest("[data-attach-drop]") === scope) return release();
			}
		}
	});
	const release = () => {
		clearTimeout(timer);
		observer.disconnect();
		composer.removeAttribute("data-quangthai-sending-picture");
		done();
	};
	// A cancelled send, a slow upload or a shortcut handled by a menu must not leave a gap.
	const timer = setTimeout(release, 220);
	composer.setAttribute("data-quangthai-sending-picture", "");
	observer.observe(scope, { childList: true, subtree: true });
	return release;
}

/** A chip as Pi draws it: "Upload › name", on its way and landed. */
function readName(chip: Element, marker: Element): string {
	const name = chip.querySelector('[data-file-chip="name"]');
	if (name) return name.textContent;
	const upload = marker.getAttribute("data-chip-kind") === "upload" ? marker.children[3] : undefined;
	return (upload ?? chip.querySelector('[data-chip-kind="upload"] > :nth-child(4)'))?.textContent ?? "";
}

const same = (a: readonly Pictures[], b: readonly Pictures[]): boolean =>
	a.length === b.length &&
	a.every(({ composer, pictures }, at) => {
		const other = b[at];
		return (
			other?.composer === composer &&
			other.pictures.length === pictures.length &&
			pictures.every(({ id }, place) => other.pictures[place]?.id === id)
		);
	});

type PictureProps = Attached & { readonly composer: Element };

// Uploads land one by one. Only the picture whose chip changed needs a new removal target.
const Picture = memo(function Picture({ id, preview, composer }: PictureProps) {
	return "file" in preview ? (
		<GivenPicture composer={composer} file={preview.file} id={id} />
	) : (
		<SentPicture composer={composer} id={id} sent={preview.sent} />
	);
});

function GivenPicture({ id, file, composer }: { id: string; file: File; composer: Element }) {
	const image = useRef<HTMLImageElement>(null);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		const node = image.current;
		if (!node) return;
		let active = true;
		let made: string | undefined;
		void draftThumbnail(file, () => active).then((bytes) => {
			if (!active) return;
			made = URL.createObjectURL(bytes);
			node.src = made;
		});
		const item = node.parentElement;
		const strip = item?.parentElement;
		if (strip && item === strip.lastElementChild && item.previousElementSibling) strip.scrollLeft = strip.scrollWidth;
		return () => {
			active = false;
			if (made) URL.revokeObjectURL(made);
		};
	}, [file]);
	// One the browser can't draw, as a phone's own format.
	if (failed) return null;
	return (
		<Tile composer={composer} id={id} name={file.name}>
			<Image name={file.name} onError={() => setFailed(true)} ref={image} />
		</Tile>
	);
}

/** One uploaded before, read as the pictures of a message sent are. */
function SentPicture({ id, sent, composer }: { id: string; sent: Sent; composer: Element }) {
	const workspace = wayInto(composer)?.where.workspace;
	return workspace && <Uploaded composer={composer} id={id} sent={sent} workspace={workspace} />;
}

function Uploaded({
	id,
	sent: { machine, path, label },
	composer,
	workspace,
}: {
	id: string;
	sent: Sent;
	composer: Element;
	workspace: WorkspaceId;
}) {
	const { source, shows, fail } = usePictureSource(workspace, machine, path);
	if (!shows) return null;
	return (
		<Tile composer={composer} id={id} name={label}>
			{source && <Image name={label} onError={fail} src={source} />}
		</Tile>
	);
}

function Image({ name, ...own }: { name: string; onError: () => void; src?: string; ref?: Ref<HTMLImageElement> }) {
	return <img alt={name} decoding="async" draggable={false} title={name} {...own} />;
}

function Tile({ id, name, composer, children }: { id: string; name: string; composer: Element; children: ReactNode }) {
	const { t } = useMessages(messages);
	return (
		<li className={styles.picture} data-preview-for={id}>
			{children}
			<button
				aria-label={t("removePicture", name)}
				className={styles.remove}
				onClick={() => remove(composer, id)}
				onMouseDown={(event) => event.preventDefault()}
				type="button"
			>
				<CloseIcon />
			</button>
		</li>
	);
}

/** Takes chip `id` out of the field as a person does, selected and deleted: Pi hears of it, and Undo brings it back. */
function remove(composer: Element, id: string): void {
	const chip = composer.querySelector(`[data-chip-id="${CSS.escape(id)}"]`);
	const field = chip?.closest<HTMLElement>('[role="textbox"]');
	if (!chip || !field) return;
	field.focus({ preventScroll: true });
	const range = document.createRange();
	range.selectNode(chip);
	const selection = getSelection();
	selection?.removeAllRanges();
	selection?.addRange(range);
	document.execCommand("delete");
}
