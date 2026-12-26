// The pictures attached to a message being written, small over its words: Pi shows a chip with a file's name for each,
// and one sees which picture it was only after sending it. They are read from what was picked, pasted or dropped, so a
// draft come back to after a reload has its chips alone.

import { CloseIcon, useKeyMatch, useMessages } from "@earendil-works/pi-roam/v1/web";
import { memo, useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { AttachedFiles, type Chip } from "./attached-files.ts";
import styles from "./attached-pictures.module.css";
import { draftThumbnail } from "./thumbnail.ts";

const COMPOSER = "[data-composer]";
const CHIP = '[data-chip-kind="upload"], [data-file-chip="place"]';

type Preview = { readonly name: string; readonly file: File; readonly key: number };
type Attached = { readonly id: string; readonly preview: Preview };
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
			const images = [...(list ?? [])].filter(({ type }) => type.startsWith("image/"));
			if (composer && images.length)
				files.give(
					images.map((file) => ({ name: file.name, file, key: key++ })),
					Date.now(),
					owner(composer),
				);
		};
		const change = ({ target }: Event) => {
			if (target instanceof HTMLInputElement && target.type === "file") give(target.closest(COMPOSER), target.files);
		};
		const paste = (event: ClipboardEvent) => {
			const list = event.clipboardData?.files;
			if (list?.length && event.target instanceof Element) give(event.target.closest(COMPOSER), list);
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
			const found = files.of(chips, Date.now());
			for (const { id, owner } of chips) {
				const preview = found.get(id);
				if (preview && owner) groups.get(owner)?.pictures.push({ id, preview });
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

// Uploads land one by one. Only the picture whose chip changed needs a new removal target.
const Picture = memo(function Picture({ id, preview: { file }, composer }: Attached & { readonly composer: Element }) {
	const { t } = useMessages(messages);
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
		<li className={styles.picture} data-preview-for={id}>
			<img
				ref={image}
				alt={file.name}
				decoding="async"
				draggable={false}
				onError={() => setFailed(true)}
				title={file.name}
			/>
			<button
				aria-label={t("removePicture", file.name)}
				className={styles.remove}
				onClick={() => remove(composer, id)}
				onMouseDown={(event) => event.preventDefault()}
				type="button"
			>
				<CloseIcon />
			</button>
		</li>
	);
});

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
