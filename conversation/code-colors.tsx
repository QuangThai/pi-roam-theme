// The right colours on an answer's code. Shiki gives a line half a second and colours what is left of it as its last
// word; on a slow phone, and in Safari, the first code of a page takes longer, as its patterns are compiled then. Pi
// keeps what came of it for the page's life. So a block Pi coloured is coloured again with the page's own Shiki, warm by
// then, until a pass took too little time for any line to have been cut, and what differs is drawn over with CSS custom
// highlights: the page's own elements, and what is copied, stay as Pi made them.

import { useCodeColors } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useState } from "react";
import { highlightSheet } from "../page/highlight-sheet.ts";
import { CODE_COLORS, type Piece, repairsOf } from "./code-repairs.ts";

/** Shiki's time for a line (ms): a pass shorter than this cut none. */
const LINE_MS = 500;
/** Passes at most: a page too slow for a short one takes two alike. */
const PASSES = 6;
/** Blocks whose colours are kept, for a row scrolled away and back. */
const KEPT = 100;

type Lines = readonly (readonly Piece[])[];

const known = new Map<string, Lines>();

function keep(name: string, lines: Lines) {
	known.set(name, lines);
	for (const oldest of known.keys()) {
		if (known.size <= KEPT) break;
		known.delete(oldest);
	}
}

/** Custom highlights came to Safari in 17.2 and to Firefox in 140: before, a block stays as Pi coloured it. */
const draws = () => "highlights" in CSS;

type Props = { readonly block: Element; readonly code: string; readonly language: string };

export function RightColors(props: Props) {
	return draws() ? <Repaired {...props} /> : null;
}

function Repaired({ block, code, language }: Props) {
	const name = `${language}\n${code}`;
	const [right, setRight] = useState(() => known.get(name));
	const [colored, setColored] = useState(false);
	const [passes, setPasses] = useState<{ readonly count: number; readonly last?: Lines }>({ count: 0 });
	useLayoutEffect(() => {
		let undo = () => {};
		const draw = () => {
			undo();
			const lines = linesOf(block);
			if (lines === undefined) return;
			if (right === undefined) setColored(true);
			else undo = drawOver(lines, right);
		};
		draw();
		// Pi colours a block after it drew it.
		const watch = new MutationObserver(draw);
		watch.observe(block.querySelector("code") ?? block, { childList: true, subtree: true });
		return () => {
			watch.disconnect();
			undo();
		};
	}, [block, right]);
	if (right !== undefined || !colored || passes.count >= PASSES) return null;
	return (
		<Pass
			code={code}
			done={(lines, took) => {
				if (took < LINE_MS || (passes.last !== undefined && same(passes.last, lines))) {
					keep(name, lines);
					setRight(lines);
				} else setPasses({ count: passes.count + 1, last: lines });
			}}
			key={passes.count}
			language={language}
		/>
	);
}

/** Colours the code once, from its first line: a part of its own each time, as Pi keeps where a part's grammar stood. */
function Pass({
	code,
	language,
	done,
}: {
	readonly code: string;
	readonly language: string;
	readonly done: (lines: Lines, took: number) => void;
}) {
	const [started] = useState(() => performance.now());
	const count = code.split("\n").length;
	const { lines } = useCodeColors(code, language, { from: 0, to: count });
	const whole = lines.length >= count;
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, when the last line came.
	useEffect(() => {
		if (whole) done(lines, performance.now() - started);
	}, [whole]);
	return null;
}

function same(one: Lines, other: Lines): boolean {
	return repairsOf(one, other).length === 0;
}

/** The block's lines; `undefined` until Pi coloured them. */
function linesOf(block: Element): readonly Element[] | undefined {
	const lines = [...(block.querySelector("code")?.children ?? [])];
	return lines.some((line) => line.firstElementChild !== null) ? lines : undefined;
}

function drawOver(lines: readonly Element[], right: Lines): () => void {
	const drawn = lines.map((line) =>
		[...line.children].map((piece) => ({
			content: piece.textContent ?? "",
			color: piece instanceof HTMLElement ? piece.style.color : undefined,
		})),
	);
	const added: (readonly [Highlight, Range])[] = [];
	for (const { line, from, to, color } of repairsOf(drawn, right)) {
		const range = rangeIn(lines[line], from, to);
		if (range === undefined) continue;
		const highlight = highlightOf(color);
		if (highlight === undefined) continue;
		highlight.add(range);
		added.push([highlight, range]);
	}
	if (added.length === 0) return () => {};
	const release = showColors();
	return () => {
		release();
		for (const [highlight, range] of added) highlight.delete(range);
		for (const color of CODE_COLORS)
			if (CSS.highlights.get(nameIn(color))?.size === 0) CSS.highlights.delete(nameIn(color));
	};
}

const nameIn = (color: string) => `quangthai-code-${color}`;

const showColors = highlightSheet(
	CODE_COLORS.map((color) => {
		const highlight = `::highlight(${nameIn(color)})`;
		const token = color === "plain" ? "code" : `code-${color}`;
		return `code${highlight}, code span${highlight} { color: var(--semantic-color-text-${token}); }`;
	}).join("\n"),
);

/** The page's highlight for a colour. */
function highlightOf(color: string): Highlight | undefined {
	if (!CODE_COLORS.some((each) => each === color)) return undefined;
	const name = nameIn(color);
	const existing = CSS.highlights.get(name);
	if (existing) return existing;
	const highlight = new Highlight();
	CSS.highlights.set(name, highlight);
	return highlight;
}

function rangeIn(line: Element | undefined, from: number, to: number): Range | undefined {
	if (line === undefined) return undefined;
	const range = document.createRange();
	const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
	let at = 0;
	let begun = false;
	for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
		const end = at + (node.nodeValue?.length ?? 0);
		if (!begun && from < end) {
			range.setStart(node, from - at);
			begun = true;
		}
		if (begun && to <= end) {
			range.setEnd(node, to - at);
			return range;
		}
		at = end;
	}
	return undefined;
}
