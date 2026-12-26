// A menu on right click for what is listed in Files: open it, write its name in the message, copy its path, download it.
// Pi has none there but a folder's "Upload here…", and its rows say no more of a file than its path. The rest, which
// machine it is on and from where it is read, is on the drag Pi's row starts: asked for here without a drag.

import { type Context, checkValue, type JsonValue } from "@earendil-works/pi-roam/v1";
import { MachineId } from "@earendil-works/pi-roam/v1/environments";
import { Files, messages as filesMessages } from "@earendil-works/pi-roam/v1/files";
import type { MentionPart } from "@earendil-works/pi-roam/v1/mentions";
import {
	ChatBubbleIcon,
	ContextMenu,
	DownloadIcon,
	ErrorLine,
	OpenInNewIcon,
	UploadFileIcon,
	useAction,
	useHeld,
	useMessages,
	usePopup,
} from "@earendil-works/pi-roam/v1/web";
import { type DraggedMentions, droppedMentions } from "@earendil-works/pi-roam/v1/web/mentions";
import { type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import { composerInSight } from "../conversation/composers.tsx";
import { CopyIcon } from "../conversation/copy-icon.tsx";
import { messages } from "../messages.ts";

import styles from "./file-menu.module.css";

const ROW = '[data-files-rows] [role="treeitem"][data-files-entry]';

type Listed = {
	// The last menu stays mounted across pane changes. Keep its focus target
	// available while connected without retaining an entire detached tree.
	readonly row?: WeakRef<HTMLElement>;
	readonly name: string;
	readonly folder: boolean;
	readonly mention: MentionPart;
	readonly from: DraggedMentions["from"];
	readonly machine: MachineId;
	readonly path: string;
};

const feedback = new Set<(result: { ok: boolean }) => void>();
async function copy(path: string) {
	let ok = false;
	try {
		await navigator.clipboard.writeText(path);
		ok = true;
	} catch {
		/* Clipboard access may be denied. */
	}
	for (const tell of feedback) tell({ ok });
}

export function FileMenu() {
	const popup = usePopup();
	const { t } = useMessages(messages);
	const [notice, setNotice] = useState<{ ok: boolean }>();
	useEffect(() => {
		if (!notice) return;
		const timer = setTimeout(() => setNotice(undefined), notice.ok ? 2200 : 5000);
		return () => clearTimeout(timer);
	}, [notice]);
	useEffect(() => {
		feedback.add(setNotice);
		return () => {
			feedback.delete(setNotice);
		};
	}, []);
	/** Whether what was picked took the caret to the message. */
	const written = useRef(false);
	const trigger = useRef<HTMLSpanElement>(null);
	const [file, setFile] = useState<Listed>();
	const pressed = useEffectEvent((event: MouseEvent | KeyboardEvent) => {
		if (
			event instanceof KeyboardEvent &&
			(event.defaultPrevented ||
				event.isComposing ||
				event.metaKey ||
				event.ctrlKey ||
				event.shiftKey ||
				event.altKey ||
				!["Enter", " ", "ArrowDown", "ArrowUp"].includes(event.key))
		)
			return;
		const more =
			event.target instanceof Element ? event.target.closest<HTMLElement>("[data-files-folder-menu]") : null;
		const context = event.type === "contextmenu";
		if (!context && (!more || !event.isTrusted)) return;
		if (event instanceof MouseEvent && !context && event.button !== 0) return;
		const row = event.target instanceof Element ? event.target.closest<HTMLElement>(ROW) : null;
		if (!row) return;
		if (!context && (event.type === "pointerdown" || event.type === "mousedown")) {
			event.stopPropagation();
			return;
		}
		const listed = listedOf(row);
		if (!listed) return;
		event.preventDefault();
		if (!context) event.stopPropagation();
		written.current = false;
		setFile(listed);
		// By the keyboard's menu key the row is where it opens, not a pointer.
		const box = row.getBoundingClientRect();
		const keyed = !(event instanceof MouseEvent) || event.button !== 2;
		const at =
			more && !context
				? { clientX: more.getBoundingClientRect().left, clientY: box.bottom }
				: keyed
					? { clientX: box.left + 32, clientY: box.bottom }
					: { clientX: event.clientX, clientY: event.clientY };
		trigger.current?.dispatchEvent(
			new MouseEvent("contextmenu", { bubbles: true, button: 2, cancelable: true, ...at }),
		);
	});
	useEffect(() => {
		const press = (event: MouseEvent | KeyboardEvent) => pressed(event);
		const actions = ["pointerdown", "mousedown", "click", "keydown"] as const;
		for (const action of actions) document.addEventListener(action, press, true);
		document.addEventListener("contextmenu", press);
		return () => {
			document.removeEventListener("contextmenu", press);
			for (const action of actions) document.removeEventListener(action, press, true);
		};
	}, []);
	// Whose menu it is, as long as it is open.
	useEffect(() => {
		if (!popup.open || !file?.row) return;
		file.row.deref()?.setAttribute("data-quangthai-menu-open", "");
		return () => file.row?.deref()?.removeAttribute("data-quangthai-menu-open");
	}, [popup.open, file]);
	return (
		<>
			<output className={styles.notice} data-quangthai-path-status="">
				{notice ? t(notice.ok ? "copied" : "copyFailed") : ""}
			</output>
			<ContextMenu.Root popup={popup}>
				<ContextMenu.Trigger render={<span hidden ref={trigger} />} />
				<ContextMenu.Portal>
					<ContextMenu.Positioner>
						<ContextMenu.Popup
							data-quangthai-file-menu=""
							finalFocus={() => (written.current ? false : (file?.row?.deref() ?? null))}
						>
							{file ? (
								<FileActions close={() => popup.onOpenChange(false)} file={file} written={written} />
							) : null}
						</ContextMenu.Popup>
					</ContextMenu.Positioner>
				</ContextMenu.Portal>
			</ContextMenu.Root>
		</>
	);
}

const NO_READ = [] as const;

/** Drawn, and the machine's files held, only while the menu is open. */
export function FileActions({
	relative,
	file,
	close,
	written,
}: {
	readonly relative?: string | undefined;
	readonly file: Listed;
	readonly close: () => void;
	readonly written: RefObject<boolean>;
}) {
	const { t } = useMessages(messages);
	const files = useMessages(filesMessages);
	const hold = useHeld(Files, { workspace: file.from, machine: file.machine }, NO_READ);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const more = file.folder ? file.row?.deref()?.querySelector<HTMLButtonElement>("[data-files-folder-menu]") : null;
	const saving = useAction(held);
	const composer = composerInSight();
	const download = async () => {
		const result = await saving.run(async (ctx: Context) => held?.plain.download({ path: file.path }, ctx));
		if (result.kind !== "done" || result.value === undefined) return;
		// As Pi downloads an open file: the browser saves the answer and the page stays.
		const link = document.createElement("a");
		link.href = result.value.url;
		link.download = file.name;
		link.click();
		close();
	};
	return (
		<>
			{file.folder || !file.row ? null : (
				<ContextMenu.Item icon={<OpenInNewIcon />} onClick={() => file.row?.deref()?.click()}>
					{t("open")}
				</ContextMenu.Item>
			)}
			{composer === undefined ? null : (
				<ContextMenu.Item
					icon={<ChatBubbleIcon />}
					onClick={() => {
						// Checked as it was read off the drag: JSON.
						const subject = file.mention.subject as JsonValue;
						composer.insert([{ ...file.mention, subject, id: crypto.randomUUID() }, " "]);
						written.current = true;
						requestAnimationFrame(() => composer.focus());
					}}
				>
					{t("addToChat")}
				</ContextMenu.Item>
			)}
			<ContextMenu.Item icon={<CopyIcon />} onClick={() => copy(file.path)}>
				{files.t("copyPath")}
			</ContextMenu.Item>
			{!file.row ? (
				<ContextMenu.Item icon={<CopyIcon />} disabled={!relative} onClick={() => relative && copy(relative)}>
					{t("relativePath")}
				</ContextMenu.Item>
			) : null}
			{more ? (
				<ContextMenu.Item icon={<UploadFileIcon />} onClick={() => uploadHere(more)}>
					{files.t("uploadHere")}
				</ContextMenu.Item>
			) : null}
			{file.folder ? null : (
				<ContextMenu.Item
					closeOnClick={false}
					disabled={held === undefined || saving.pending}
					icon={<DownloadIcon />}
					onClick={() => void download()}
				>
					{files.t("download")}
				</ContextMenu.Item>
			)}
			<ErrorLine text={saving.error} />
		</>
	);
}

// Delegate to the original trigger. Pi supplies it only for a writable folder and owns the
// picker, upload queue and error reporting. Scope the click to this trigger's popup.
function uploadHere(button: HTMLButtonElement) {
	requestAnimationFrame(() => {
		if (!button.isConnected) return;
		button.click();
		requestAnimationFrame(() => {
			const id = button.getAttribute("aria-controls");
			const item = id ? document.getElementById(id)?.querySelector<HTMLElement>("[data-files-upload-here]") : null;
			if (item && item.dataset.filesUploadHere === button.dataset.filesFolderMenu) item.click();
		});
	});
}

/** What `row` lists, read from the drag it would start. */
export function listedOf(row: HTMLElement): Listed | undefined {
	const data = new DataTransfer();
	row.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: data }));
	row.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: data }));
	const dragged = droppedMentions(data);
	const mention = dragged?.mentions[0];
	if (dragged === undefined || mention === undefined) return undefined;
	const { machine, path } = mention.subject as { readonly machine?: unknown; readonly path?: unknown };
	if (checkValue(MachineId, machine) !== undefined || typeof path !== "string") return undefined;
	return {
		row: new WeakRef(row),
		name: row.getAttribute("data-files-entry") ?? "",
		folder: mention.label.endsWith("/"),
		mention,
		from: dragged.from,
		machine: machine as MachineId,
		path,
	};
}
