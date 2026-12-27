// Wrap lines at the foot of a file read as text, one choice for every file, kept on the device. Pi numbers the lines in
// a text of their own beside the code, a row each, and marks a line asked for by counting rows: where a line takes more
// than one, both are measured and drawn anew here (styles/panes.css), Pi's own text left as it is. Pi offers no place at
// a file's foot: the button goes before Download.

import { IconButton } from "@earendil-works/elanor-react";
import { bool } from "@earendil-works/pi-roam/v1";
import { plugin, useMessages, usePageSlot } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { Tip } from "../page/tip.tsx";
import { watchFor } from "../page/watch.ts";
import { WrapIcon } from "../page/wrap-icon.tsx";
import { FileFind } from "./file-find.tsx";
import { numbersBeside, type RowCursor, rowOf, type Spot, spotAt } from "./line-rows.ts";

const Wrapped = plugin("quangthai.theme").pageSlot("wrap-files", {
	initial: false,
	stored: { version: 1, schema: bool() },
});

const WRAPPED = "data-quangthai-wrapped";
const NUMBERS = "data-quangthai-numbers";
/** The rows above a line asked for, and its own. */
const ABOVE = "--quangthai-rows-above";
const TALL = "--quangthai-rows";

const DOWNLOAD = "[data-files-file] > [data-files-foot] > [data-files-download]";

/** A file's foot on the page: what scrolls above it, and where its button goes. */
type Foot = { readonly body: HTMLElement; readonly place: HTMLElement; readonly key: string };

export function FileWrap() {
	const [feet, setFeet] = useState<readonly Foot[]>([]);
	useEffect(() => {
		const places = new Map<Element, Foot>();
		const read = () => {
			const found = new Map<Element, Foot>();
			for (const download of document.querySelectorAll(DOWNLOAD)) {
				const foot = places.get(download) ?? footAt(download);
				if (foot !== undefined) found.set(download, foot);
			}
			if (found.size === places.size && [...found.keys()].every((download) => places.has(download))) return;
			for (const [download, foot] of places) if (!found.has(download)) foot.place.remove();
			places.clear();
			for (const [download, foot] of found) places.set(download, foot);
			setFeet([...found.values()]);
		};
		read();
		const stop = watchFor("[data-files-download]", read);
		return () => {
			stop();
			for (const { place } of places.values()) place.remove();
		};
	}, []);
	return feet.map((foot) => <Wrap key={foot.key} body={foot.body} place={foot.place} />);
}

let last = 0;
function footAt(download: Element): Foot | undefined {
	const body = download.closest("[data-files-file]")?.querySelector<HTMLElement>(":scope > [data-files-shown]");
	if (!body) return undefined;
	const place = document.createElement("span");
	place.setAttribute("data-quangthai-wrap-file", "");
	download.before(place);
	return { body, place, key: String(++last) };
}

function Wrap({ body, place }: Pick<Foot, "body" | "place">) {
	const { t } = useMessages(messages);
	const [on, setOn] = usePageSlot(Wrapped);
	const [text, setText] = useState(false);
	useLayoutEffect(() => {
		const look = () => setText(textIn(body) !== null);
		look();
		const watch = new MutationObserver(look);
		watch.observe(body, { attributeFilter: ["data-files-shown", "data-files-status"] });
		return () => watch.disconnect();
	}, [body]);
	useLayoutEffect(() => (on ? wrap(body) : undefined), [body, on]);
	// Mounting an empty portal would attach delegated listeners even for images and PDFs.
	if (!text) return null;
	return createPortal(
		<>
			{" "}
			<FileFind body={body} />{" "}
			<Tip says={t("wrapLines")}>
				<IconButton
					aria-label={t("wrapLines")}
					aria-pressed={on}
					density="compact"
					hierarchy="tertiary"
					onClick={() => setOn(!on)}
				>
					<WrapIcon />
				</IconButton>
			</Tip>
		</>,
		place,
	);
}

/** The numbered text `body` shows, if that is what it shows. */
function textIn(body: HTMLElement): HTMLElement | null {
	if (body.dataset.filesStatus !== "shown") return null;
	return body.querySelector(":scope > :not([hidden]) > [data-files-numbered]");
}

/** Wraps the text in `body`, whichever it shows, until what this returns is called; the line read first stays first. */
function wrap(body: HTMLElement): () => void {
	let box: HTMLElement | null = null;
	let rows: readonly number[] | undefined;
	const cursor = { line: 0, start: 0 };
	/** What `rows` was measured of. */
	let measured = "";
	let marked: string | undefined;
	let top: Spot | undefined;

	const drop = () => {
		if (box === null) return;
		box.removeAttribute(WRAPPED);
		box.style.removeProperty(ABOVE);
		box.style.removeProperty(TALL);
		box.querySelector("[data-files-gutter]")?.removeAttribute(NUMBERS);
		resized.unobserve(box);
		box = null;
		rows = undefined;
		measured = "";
		marked = undefined;
	};
	const draw = () => {
		const shown = textIn(body);
		if (shown !== box) {
			drop();
			if (shown === null) return;
			box = shown;
			top = readAt(body, box, undefined);
			resized.observe(box);
		}
		if (box === null) return;
		const text = box.querySelector<HTMLElement>("[data-files-text]");
		const gutter = box.querySelector<HTMLElement>("[data-files-gutter]");
		if (text === null || gutter === null) return;
		const mark = text.querySelector<HTMLElement>("[data-files-line-mark]");
		const line = mark?.dataset.filesLineMark;
		// Pi has just brought the mark into sight, counting a row for a line: it is brought there again below.
		const asked = mark !== null && line !== marked && inSight(mark, body);
		box.setAttribute(WRAPPED, "");
		const code = text.textContent;
		// Nothing to measure while its pane is not drawn.
		if (text.clientWidth === 0) return;
		const letter = letterOf(text);
		const now = `${letter} ${text.clientWidth}\n${code}`;
		if (now === measured && line === marked) return;
		if (now !== measured || rows === undefined) {
			rows = rowsOf(text, code, letter);
			cursor.line = 0;
			cursor.start = 0;
			measured = now;
			gutter.setAttribute(NUMBERS, numbersBeside(rows));
		}
		marked = line;
		if (line !== undefined) {
			const at = Number(line) - 1;
			box.style.setProperty(ABOVE, String(rowOf({ line: at, into: 0 }, rows)));
			box.style.setProperty(TALL, String(rows[at] ?? 1));
		}
		if (asked) mark.scrollIntoView({ block: "center" });
		else readFrom(body, box, top, rows);
		top = readAt(body, box, rows, cursor);
	};
	const scrolled = () => {
		if (box !== null && rows !== undefined) top = readAt(body, box, rows, cursor);
	};

	const resized = new ResizeObserver(draw);
	const watch = new MutationObserver(draw);
	watch.observe(body, {
		attributeFilter: ["data-files-shown", "data-files-status", "data-files-line-mark"],
		characterData: true,
		childList: true,
		subtree: true,
	});
	body.addEventListener("scroll", scrolled, { passive: true });
	draw();
	return () => {
		watch.disconnect();
		body.removeEventListener("scroll", scrolled);
		const was = box;
		drop();
		resized.disconnect();
		if (was !== null) readFrom(body, was, top, undefined);
	};
}

/** The height of a row of `box`'s text, and how far its first is from the top of what scrolls in `body`. */
function measureOf(body: HTMLElement, box: HTMLElement): { readonly row: number; readonly start: number } {
	const text = box.querySelector("[data-files-text]") ?? box;
	const { lineHeight, paddingBlockStart } = getComputedStyle(text);
	const above = text.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
	return { row: Number.parseFloat(lineHeight), start: above + Number.parseFloat(paddingBlockStart) };
}

/** What `body` has at its top; `undefined` at the text's start. */
function readAt(
	body: HTMLElement,
	box: HTMLElement,
	rows: readonly number[] | undefined,
	cursor?: RowCursor,
): Spot | undefined {
	const { row, start } = measureOf(body, box);
	return body.scrollTop > start && row > 0 ? spotAt((body.scrollTop - start) / row, rows, cursor) : undefined;
}

/** Brings `spot` back to the top of `body`. */
function readFrom(body: HTMLElement, box: HTMLElement, spot: Spot | undefined, rows: readonly number[] | undefined) {
	if (spot === undefined) return;
	const { row, start } = measureOf(body, box);
	body.scrollTop = start + rowOf(spot, rows) * row;
}

function inSight(mark: HTMLElement, body: HTMLElement): boolean {
	const line = mark.getBoundingClientRect();
	const room = body.getBoundingClientRect();
	return line.bottom > room.top && line.top < room.bottom;
}

/** How wide a letter of `text` is, all of one width; 0 where there is none to measure. */
function letterOf(text: HTMLElement): number {
	const nodes = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
	for (let node = nodes.nextNode(); node !== null; node = nodes.nextNode()) {
		const at = node.nodeValue?.search(/[!-~]/) ?? -1;
		if (at === -1) continue;
		const range = document.createRange();
		range.setStart(node, at);
		range.setEnd(node, at + 1);
		return range.getBoundingClientRect().width;
	}
	return 0;
}

/** How many rows each line of `code`, the text of `text`, takes there, by where its first and last characters stand. */
function rowsOf(text: HTMLElement, code: string, letter: number): number[] {
	const { lineHeight, paddingInlineEnd, paddingInlineStart } = getComputedStyle(text);
	const row = Number.parseFloat(lineHeight);
	const room = text.clientWidth - Number.parseFloat(paddingInlineStart) - Number.parseFloat(paddingInlineEnd);
	// Most lines fit: that is told by their length alone, one letter to spare.
	const fits = letter > 0 ? Math.floor(room / letter) - 1 : 0;
	const nodes = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
	let node = nodes.nextNode();
	let from = 0;
	const range = document.createRange();
	/** Where character `at` of the text stands; asked in order. */
	const topOf = (at: number): number => {
		while (node !== null && at >= from + (node.nodeValue?.length ?? 0)) {
			from += node.nodeValue?.length ?? 0;
			node = nodes.nextNode();
		}
		if (node === null) return 0;
		range.setStart(node, at - from);
		range.setEnd(node, at - from + 1);
		return range.getBoundingClientRect().top;
	};
	let start = 0;
	return code.split("\n").map((line) => {
		const at = start;
		start += line.length + 1;
		// Spaces at a line's end hang there, and Windows' "\r" stands nowhere.
		const { length } = line.trimEnd();
		if (length < 2 || (length <= fits && /^[ -~]*$/.test(line.slice(0, length)))) return 1;
		const first = topOf(at);
		return Math.max(1, Math.round((topOf(at + length - 1) - first) / row) + 1);
	});
}
