// The pictures attached to a message being written, small over its words: Pi shows a chip with a file's name for each,
// and one sees which picture it was only after sending it. They are read from what was picked, pasted or dropped, so a
// draft come back to after a reload has its chips alone.

import { CloseIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchWithin } from "../page/watch.ts";
import { AttachedFiles, type Chip } from "./attached-files.ts";
import styles from "./attached-pictures.module.css";

const COMPOSER = "[data-composer]";
const CHIP = `[data-chip-id]:has(:is([data-chip-kind="upload"], [data-file-chip="place"]))`;

type Attached = { readonly id: string; readonly file: File };
type Pictures = { readonly composer: Element; readonly pictures: readonly Attached[] };

export function AttachedPictures() {
	const [shown, setShown] = useState<readonly Pictures[]>([]);
	useEffect(() => {
		const files = new AttachedFiles<File>();
		const give = (list: FileList | null | undefined) =>
			files.give(
				[...(list ?? [])].filter(({ type }) => type.startsWith("image/")),
				Date.now(),
			);
		const change = ({ target }: Event) => {
			if (target instanceof HTMLInputElement && target.type === "file" && target.closest(COMPOSER))
				give(target.files);
		};
		const paste = (event: ClipboardEvent) => give(event.clipboardData?.files);
		const drop = (event: DragEvent) => give(event.dataTransfer?.files);
		// Before Pi hears of them: it empties the field it takes them from.
		const signal = new AbortController();
		const on = { capture: true, signal: signal.signal };
		document.addEventListener("change", change, on);
		document.addEventListener("paste", paste, on);
		document.addEventListener("drop", drop, on);
		const stop = watchWithin(COMPOSER, (composers) => {
			const chips = [...composers].flatMap((composer) =>
				[...composer.querySelectorAll<HTMLElement>(CHIP)].map((chip) => ({ composer, chip: read(chip) })),
			);
			const found = files.of(chips.map(({ chip }) => chip));
			const next = [...composers].flatMap((composer) => {
				const pictures = chips.flatMap(({ composer: of, chip: { id } }) => {
					const file = of === composer ? found.get(id) : undefined;
					return file ? [{ id, file }] : [];
				});
				return pictures.length > 0 ? [{ composer, pictures }] : [];
			});
			setShown((last) => (same(last, next) ? last : next));
		});
		return () => {
			stop();
			signal.abort();
		};
	}, []);
	return shown.map(({ composer, pictures }, at) =>
		createPortal(
			<ul className={styles.pictures} data-quangthai-attached="">
				{pictures.map(({ id, file }) => (
					<Picture composer={composer} file={file} id={id} key={id} />
				))}
			</ul>,
			composer,
			String(at),
		),
	);
}

/** A chip as Pi draws it: "Upload › name", on its way and landed. */
function read(chip: HTMLElement): Chip {
	const name =
		chip.querySelector('[data-file-chip="name"]') ?? chip.querySelector('[data-chip-kind="upload"] > :nth-child(4)');
	return { id: chip.dataset.chipId ?? "", name: name?.textContent ?? "" };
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

function Picture({ id, file, composer }: Attached & { readonly composer: Element }) {
	const { t } = useMessages(messages);
	const [source, setSource] = useState<string>();
	const [failed, setFailed] = useState(false);
	useLayoutEffect(() => {
		const made = URL.createObjectURL(file);
		setSource(made);
		return () => URL.revokeObjectURL(made);
	}, [file]);
	// One the browser can't draw, as a phone's own format.
	if (failed) return null;
	return (
		<li className={styles.picture}>
			{source ? (
				<img alt={file.name} draggable={false} onError={() => setFailed(true)} src={source} title={file.name} />
			) : null}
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
