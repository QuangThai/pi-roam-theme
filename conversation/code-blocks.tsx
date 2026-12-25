// The head of a block of code in a conversation: its language, and Wrap lines beside Pi's own Copy. Its look, and its
// room, are in markdown.css, so a block is as high before this ran as after. Pi offers no place in a block and draws it
// without its language: that is read from the Markdown an answer's foot is given (so a finished answer's blocks have a
// name), and written as an attribute, never as text, which Pi counts as it writes an answer in, and copies.

import { IconButton } from "@earendil-works/elanor-react";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import type { AnswerFootProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { AnswerFootWithFiles } from "./answer-files.tsx";
import { RightColors } from "./code-colors.tsx";
import { codesIn, languagesOf } from "./code-languages.ts";

const BLOCK = "[data-transcript-markdown] [data-code-snippet]";
const LANGUAGE = "data-quangthai-language";
const WRAPPED = "data-quangthai-wrapped";

/** A block on the page: where its button goes, and its name while the page lives. */
type Block = { readonly element: Element; readonly place: HTMLElement; readonly key: string };

/** The blocks a person wrapped, by name: a row scrolled away and back is drawn anew. */
const wrapped = new Set<string>();

export function CodeBlocks() {
	const [blocks, setBlocks] = useState<readonly Block[]>([]);
	useEffect(() => {
		const places = new Map<Element, Block>();
		const read = () => {
			const found: Block[] = [];
			for (const element of document.querySelectorAll(BLOCK)) {
				const block = places.get(element) ?? blockAt(element);
				if (block !== undefined) found.push(block);
			}
			const same = found.length === places.size && found.every((block) => places.has(block.element));
			if (same) return;
			places.clear();
			for (const block of found) places.set(block.element, block);
			setBlocks(found);
		};
		const touches = (nodes: NodeList) =>
			[...nodes].some(
				(node) =>
					node instanceof Element &&
					(node.matches("[data-code-snippet]") || node.querySelector("[data-code-snippet]") !== null),
			);
		const watch = new MutationObserver((records) => {
			if (records.some(({ addedNodes, removedNodes }) => touches(addedNodes) || touches(removedNodes))) read();
		});
		read();
		watch.observe(document.body, { childList: true, subtree: true });
		return () => {
			watch.disconnect();
			for (const { place } of places.values()) place.remove();
		};
	}, []);
	return blocks.map((block) => createPortal(<Wrap block={block} />, block.place, block.key));
}

let last = 0;
/** `element` with a place for the button before Pi's Copy; none for a block without Copy. */
function blockAt(element: Element): Block | undefined {
	const copy = element.querySelector(":scope > span > [data-copy-state]");
	if (copy === null) return undefined;
	const place = document.createElement("span");
	copy.before(place);
	return { element, place, key: String(++last) };
}

function Wrap({ block: { element } }: { readonly block: Block }) {
	const { t } = useMessages(messages);
	const [on, setOn] = useState(() => wrapped.has(nameOf(element)));
	useLayoutEffect(() => {
		element.toggleAttribute(WRAPPED, on);
		return () => element.removeAttribute(WRAPPED);
	}, [element, on]);
	return (
		<IconButton
			aria-label={t("wrapLines")}
			aria-pressed={on}
			onClick={() => {
				if (on) wrapped.delete(nameOf(element));
				else wrapped.add(nameOf(element));
				setOn(!on);
			}}
			title={t("wrapLines")}
		>
			{/* Lucide's "text-wrap" (ISC License, icons/icons-LICENSE.txt). */}
			<svg
				aria-hidden="true"
				fill="none"
				stroke="currentColor"
				strokeLinecap="round"
				strokeLinejoin="round"
				strokeWidth="2"
				viewBox="0 0 24 24"
			>
				<path d="m16 16-3 3 3 3" />
				<path d="M3 12h14.5a1 1 0 0 1 0 7H13" />
				<path d="M3 19h6" />
				<path d="M3 5h18" />
			</svg>
		</IconButton>
	);
}

/** A block's name: its row's key, the same while the answer is written and after, and its place in the row. */
function nameOf(element: Element): string {
	const row = element.closest<HTMLElement>("[data-row-key]");
	return `${row?.dataset.rowKey}#${row === null ? -1 : [...row.querySelectorAll(BLOCK)].indexOf(element)}`;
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
		if (blocks.length === 0) return;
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
