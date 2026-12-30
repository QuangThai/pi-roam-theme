// The head of a block of code in a conversation: its language, and Wrap lines beside Pi's own Copy. Its look, and its
// room, are in markdown.css, so a block is as high before this ran as after. Pi offers no place in a block and draws it
// without its language: that is read from the Markdown an answer's foot is given (so a finished answer's blocks have a
// name), and written as an attribute, never as text, which Pi counts as it writes an answer in, and copies.

import { IconButton } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { AnswerFootProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { memo, type ReactPortal, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { WrapIcon } from "../page/wrap-icon.tsx";
import { AnswerFootWithFiles } from "./answer-files.tsx";
import { RightColors } from "./code-colors.tsx";
import { codesIn, languagesOf } from "./code-languages.ts";

const BLOCK = "[data-transcript-markdown] [data-code-snippet]";
const LANGUAGE = "data-quangthai-language";
const WRAPPED = "data-quangthai-wrapped";

/** Keep the portal and its child for as long as the same block owns the host. */
type Block = {
	readonly element: Element;
	readonly place: HTMLElement;
	readonly portal: ReactPortal;
};

/** The blocks a person wrapped, by name: a row scrolled away and back is drawn anew. */
const wrapped = new Map<string, Set<number>>();
// A snippet without a stable row key can only be identified by its own node.
const localWrap = new WeakSet<Element>();

export function CodeBlocks() {
	const [blocks, setBlocks] = useState<readonly Block[]>([]);
	useEffect(() => {
		const places = new Map<Element, Block>();
		const read = (show: (found: readonly Block[]) => void) => {
			const found: Block[] = [];
			// Reuse only hosts discarded in this update, never their Wrap state.
			// React already installed its delegated listeners on these spans.
			const previousSize = places.size;
			const spare: HTMLElement[] = [];
			for (const { element, place } of places.values()) {
				if (element.isConnected && element.contains(place)) continue;
				places.delete(element);
				place.remove();
				spare.push(place);
			}
			// Index each remounted row at most once, including snippets without Copy.
			const rows = wrapped.size ? new Map<Element, Set<Element>>() : undefined;
			for (const element of document.querySelectorAll(BLOCK)) {
				const block = places.get(element) ?? blockAt(element, rows, spare);
				if (block !== undefined) found.push(block);
			}
			const same = found.length === previousSize && found.every((block) => places.get(block.element) === block);
			if (same) return;
			places.clear();
			for (const block of found) places.set(block.element, block);
			show(found);
		};
		read(setBlocks);
		// Copy may mount after the snippet or arrive in a replacement header.
		const stop = watchFor("[data-code-snippet], [data-code-snippet] > span > [data-copy-state]", () =>
			// Before the new rows are first styled: a button put in later styles its whole answer once more.
			read((found) => flushSync(() => setBlocks(found))),
		);
		return () => {
			stop();
			for (const { place } of places.values()) place.remove();
		};
	}, []);
	return blocks.map((block) => block.portal);
}

let last = 0;
/** `element` with a place for the button before Pi's Copy; none for a block without Copy. */
function blockAt(
	element: Element,
	rows: Map<Element, Set<Element>> | undefined,
	spare: HTMLElement[],
): Block | undefined {
	const copy = element.querySelector(":scope > span > [data-copy-state]");
	if (copy === null) return undefined;
	const place = spare.pop() ?? document.createElement("span");
	copy.before(place);
	const initial = localWrap.has(element) || (rows !== undefined && isWrapped(element, rows));
	const portal = createPortal(<Wrap element={element} initial={initial} />, place, String(++last));
	return { element, place, portal };
}

// Loading older messages keeps the existing blocks and their button hosts.
const Wrap = memo(function Wrap({ element, initial }: { readonly element: Element; readonly initial: boolean }) {
	const { t } = useMessages(messages);
	const [on, setOn] = useState(initial);
	useLayoutEffect(() => {
		element.toggleAttribute(WRAPPED, on);
		restore.current?.();
		restore.current = undefined;
		return () => element.removeAttribute(WRAPPED);
	}, [element, on]);
	const restore = useRef<(() => void) | undefined>(undefined);
	return (
		<IconButton
			aria-label={t("wrapLines")}
			aria-pressed={on}
			onClick={() => {
				remember(element, !on);
				restore.current = readingLine(element);
				setOn(!on);
			}}
			// Someone writing meanwhile keeps the caret, and a phone its keyboard.
			onMouseDown={(event) => event.preventDefault()}
			title={t("wrapLines")}
		>
			<WrapIcon />
		</IconButton>
	);
});

/** A click uses the live order, which can change as the answer streams. */
function remember(element: Element, on: boolean) {
	const row = element.closest<HTMLElement>("[data-row-key]");
	const key = row?.dataset.rowKey;
	if (!row || !key) {
		if (on) localWrap.add(element);
		else localWrap.delete(element);
		return;
	}
	const index = [...row.querySelectorAll(BLOCK)].indexOf(element);
	const positions = wrapped.get(key) ?? new Set<number>();
	if (on) positions.add(index);
	else positions.delete(index);
	if (positions.size) wrapped.set(key, positions);
	else wrapped.delete(key);
}

function isWrapped(element: Element, rows: Map<Element, Set<Element>>): boolean {
	const row = element.closest<HTMLElement>("[data-row-key]");
	if (!row?.dataset.rowKey) return false;
	const positions = wrapped.get(row.dataset.rowKey);
	if (!positions) return false;
	let selected = rows.get(row);
	if (!selected) {
		selected = new Set();
		const blocks = row.querySelectorAll(BLOCK);
		for (const index of positions) {
			const block = blocks[index];
			if (block) selected.add(block);
		}
		rows.set(row, selected);
	}
	return selected.has(element);
}

/** A block of an answer with its language known. */
type NamedCode = { readonly block: Element; readonly code: string; readonly language: string };

/** The row under an answer, which also names the languages of the code above it. */
export function AnswerFootNamingCode(props: AnswerFootProps) {
	const { markdown } = props.answer;
	const mark = useRef<HTMLSpanElement>(null);
	const [named, setNamed] = useState<readonly NamedCode[]>([]);
	useLayoutEffect(() => {
		const blocks = [...(mark.current?.closest("[data-transcript-answer]")?.querySelectorAll(BLOCK) ?? [])];
		if (blocks.length === 0) {
			setNamed((previous) => (previous.length ? [] : previous));
			return;
		}
		const codes = blocks.map((block) => block.querySelector("code")?.textContent ?? "");
		const languages = languagesOf(codes, codesIn(markdown));
		const found: NamedCode[] = [];
		for (const [at, block] of blocks.entries()) {
			const language = languages[at];
			if (language === undefined) continue;
			block.setAttribute(LANGUAGE, language);
			found.push({ block, code: codes[at] ?? "", language });
		}
		setNamed(found);
		return () => {
			for (const block of blocks) block.removeAttribute(LANGUAGE);
		};
	}, [markdown]);
	return (
		<>
			<span hidden ref={mark} />
			{named.map((each, at) => (
				<RightColors {...each} key={`${at}\n${each.language}\n${each.code}`} />
			))}
			<AnswerFootWithFiles {...props} />
		</>
	);
}

// Only measure on a Wrap press inside a scrolled block. A collapsed range
// follows syntax tokens through reflow without moving the user's selection.
function readingLine(block: Element) {
	const list = block.closest<HTMLElement>("[data-transcript-scroller]");
	const head = block.querySelector(":scope > span:last-child");
	if (!list || !head || !document.caretPositionFromPoint) return;
	const rect = block.getBoundingClientRect();
	if (rect.top >= list.getBoundingClientRect().top) return;
	const y = head.getBoundingClientRect().bottom + 12;
	if (y >= rect.bottom) return;
	const caret = document.caretPositionFromPoint(rect.left + 18, y);
	if (!caret || !block.contains(caret.offsetNode) || caret.offsetNode.nodeType !== Node.TEXT_NODE) return;
	const mark = document.createRange();
	mark.setStart(caret.offsetNode, caret.offset);
	mark.collapse(true);
	const before = mark.getBoundingClientRect();
	if (!before.height) return;
	return () => {
		if (!block.contains(mark.startContainer)) return;
		const after = mark.getBoundingClientRect();
		if (after.height && Math.abs(after.top - before.top) >= 1) list.scrollTop += after.top - before.top;
	};
}
