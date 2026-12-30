// The right colours on an answer's code. Shiki gives a line half a second and colours what is left of it as its last
// word; on a slow phone, and in Safari, the first code of a page takes longer, as its patterns are compiled then. Pi
// keeps what came of it for the page's life. So a block Pi coloured is coloured again with the page's own Shiki, warm by
// then, until a pass took too little time for any line to have been cut, and what differs is drawn over with CSS custom
// highlights: the page's own elements, and what is copied, stay as Pi made them.

import { useCodeColors } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useLayoutEffect, useMemo, useState } from "react";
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
	useLayoutEffect(() => watchColors(block, right, () => setColored(true)), [block, right]);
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
	// Pi already splits the source. Count lines once as partial colours arrive.
	const count = useMemo(() => {
		let lines = 1;
		for (let at = code.indexOf("\n"); at !== -1; at = code.indexOf("\n", at + 1)) lines++;
		return lines;
	}, [code]);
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

/** Pi may colour a block in batches. Before our own pass, only the first token matters. */
function watchColors(block: Element, right: Lines | undefined, ready: () => void) {
	const root = block.querySelector("code") ?? block;
	if (!right) {
		const check = () => {
			if (!block.querySelector("code > * > *")) return;
			watch.disconnect();
			ready();
		};
		const watch = new MutationObserver(check);
		watch.observe(root, { childList: true, subtree: true });
		check();
		return () => watch.disconnect();
	}

	const repaired = new Map<Element, Painted[]>();
	let release: (() => void) | undefined;
	const erase = (line: Element) => {
		const ranges = repaired.get(line);
		if (!ranges) return;
		for (const [highlight, range] of ranges) highlight.delete(range);
		repaired.delete(line);
	};
	const syncSheet = () => {
		if (repaired.size) release ??= showColors();
		if (!release) return;
		for (const color of CODE_COLORS)
			if (CSS.highlights.get(nameIn(color))?.size === 0) CSS.highlights.delete(nameIn(color));
		if (!repaired.size) {
			release();
			release = undefined;
		}
	};
	let lines: Element[] = [];
	const draw = (records: MutationRecord[]) => {
		const code = block.querySelector("code");
		// Each range belongs to just one line. Keep the others intact while Pi fills in
		// late tokens. A change to the list itself can shift every line number.
		const changed = code && records.length && records.length < lines.length ? changedLines(code, records) : undefined;
		if (changed) {
			const subset: Element[] = [];
			const wanted: (readonly Piece[])[] = [];
			// Walk the cached lines once for large batches instead of repeatedly searching
			// from the start or recreating the highlights of every untouched line.
			if (changed.size > 16) {
				lines.forEach((line, index) => {
					if (!changed.has(line)) return;
					subset.push(line);
					wanted.push(right[index] ?? []);
				});
			} else {
				for (const line of changed) {
					subset.push(line);
					wanted.push(right[lines.indexOf(line)] ?? []);
				}
			}
			for (const line of subset) erase(line);
			drawOver(subset, wanted, repaired);
		} else {
			for (const line of repaired.keys()) erase(line);
			lines = [...(code?.children ?? [])];
			drawOver(lines, right, repaired);
		}
		syncSheet();
	};
	draw([]);
	const watch = new MutationObserver(draw);
	watch.observe(root, { childList: true, subtree: true, characterData: true, attributeFilter: ["style"] });
	return () => {
		watch.disconnect();
		for (const line of repaired.keys()) erase(line);
		syncSheet();
	};
}

function changedLines(code: Element, records: MutationRecord[]) {
	const changed = new Set<Element>();
	for (const { target } of records) {
		let line: Node | null = target;
		while (line && line !== code && line.parentNode !== code) line = line.parentNode;
		if (line === code || !(line instanceof Element)) return;
		changed.add(line);
	}
	return changed;
}

// Reuse matching tokens. Usually Pi got the whole line right.
function piecesOf(line: Element, wanted: readonly Piece[] = []): readonly Piece[] {
	let pieces: Piece[] | undefined;
	let index = 0;
	for (let piece = line.firstElementChild; piece; piece = piece.nextElementSibling) {
		const content = piece.textContent ?? "";
		const color = piece instanceof HTMLElement ? piece.style.color : undefined;
		const expected = wanted[index];
		if (pieces || content !== expected?.content || color !== expected.color) {
			pieces ??= wanted.slice(0, index);
			pieces.push({ content, color });
		}
		index++;
	}
	return pieces ?? (index === wanted.length ? wanted : wanted.slice(0, index));
}

type Painted = readonly [Highlight, Range];

function drawOver(lines: readonly Element[], right: Lines, repaired: Map<Element, Painted[]>) {
	const drawn = lines.map((line, index) => piecesOf(line, right[index]));
	let current: Element | undefined;
	let locate: ReturnType<typeof rangesIn> | undefined;
	for (const { line, from, to, color } of repairsOf(drawn, right)) {
		const element = lines[line];
		if (!element) continue;
		if (current !== element) {
			current = element;
			locate = rangesIn(element);
		}
		const range = locate?.(from, to);
		if (range === undefined) continue;
		const highlight = highlightOf(color);
		if (highlight === undefined) continue;
		highlight.add(range);
		const ranges = repaired.get(element);
		if (ranges) ranges.push([highlight, range]);
		else repaired.set(element, [[highlight, range]]);
	}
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

// Repairs are ordered and disjoint. Keep the last text node for the next
// repair, which may start inside the very same token.
function rangesIn(line: Element | undefined) {
	if (line === undefined) return undefined;
	const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
	let node = walker.nextNode();
	let at = 0;
	return (from: number, to: number) => {
		let range: Range | undefined;
		while (node) {
			const end = at + (node.nodeValue?.length ?? 0);
			if (!range && from < end) {
				range = document.createRange();
				range.setStart(node, from - at);
			}
			if (range && to <= end) {
				range.setEnd(node, to - at);
				return range;
			}
			at = end;
			node = walker.nextNode();
		}
		return undefined;
	};
}
