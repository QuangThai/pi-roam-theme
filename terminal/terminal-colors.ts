// The terminals' colours on the page. Pi draws a program's colours into each piece of a row, out of a stylesheet's reach,
// and makes a changed row's pieces anew: they are recoloured as they come, before the browser paints them. Copying,
// selecting and the program itself are untouched; turned off, every piece on the page gets Pi's colours back.

import { useEffect } from "react";
import { watchFor } from "../page/watch.ts";
import { css, parse, type Rgb, readable, themed } from "./terminal-palette.ts";

/** Prompts' arrows and drawn lines: they join the fill beside them, so they keep its colour. */
const DRAWN = /^[\u2500-\u259f\ue0a0-\ue0d7]$/;

type Screen = { readonly text: Rgb; readonly ground: Rgb; readonly foregrounds: Map<string, string> };

function sameColor(one: Rgb | undefined, other: Rgb | undefined): boolean {
	if (!one || !other) return one === other;
	return one[0] === other[0] && one[1] === other[1] && one[2] === other[2];
}

/** Held on every page for as long as it is open: terminals show in sessions and beside other things. */
export function TerminalColors() {
	useEffect(() => {
		// Weakly: a row's old pieces go as they would.
		const before = new WeakMap<HTMLElement, readonly [color: string, background: string]>();
		const paint = (pieces: Iterable<Node>, screen: Screen) => {
			for (const piece of pieces) {
				if (!(piece instanceof HTMLElement) || before.has(piece)) continue;
				const { style } = piece;
				const { color, background } = style;
				if (color === "" && background === "") continue;
				before.set(piece, [color, background]);
				// Plain text often repeats the same ANSI colours across many rows.
				// A screen lasts only for this batch. Drawn lines keep their own contrast.
				const drawn = DRAWN.test(piece.textContent);
				const plain = background === "" && !drawn;
				const known = plain ? screen.foregrounds.get(color) : undefined;
				if (known !== undefined) {
					style.color = known;
					continue;
				}
				// As the program gave them: the theme's black is its text's colour on light, which hides nothing on purpose.
				const hidden = sameColor(colorOf(color, screen, screen.text), colorOf(background, screen, screen.ground));
				if (background !== "") style.background = themed(background, screen.ground);
				if (color !== "") style.color = themed(color, screen.ground);
				if (hidden || drawn) continue;
				const ink = colorOf(style.color, screen, screen.text);
				const ground = colorOf(style.background, screen, screen.ground);
				if (ink === undefined || ground === undefined) continue;
				const read = readable(ink, ground);
				if (read !== ink) style.color = css(read);
				if (plain && screen.foregrounds.size < 16) screen.foregrounds.set(color, style.color);
			}
		};
		const watch = new MutationObserver((records) => {
			const screens = new Map<Element, Screen | undefined>();
			for (const { target, addedNodes } of records) {
				if (addedNodes.length === 0 || !(target instanceof Element)) continue;
				const terminal = target.closest("[data-terminal]");
				if (terminal === null) continue;
				if (!screens.has(terminal)) screens.set(terminal, screenOf(terminal));
				const screen = screens.get(terminal);
				if (screen !== undefined) paint(addedNodes, screen);
			}
		});
		// In the terminals alone: an answer being written is nothing to them.
		const watched = new WeakSet<Element>();
		const find = () => {
			for (const terminal of document.querySelectorAll("[data-terminal]")) {
				if (watched.has(terminal)) continue;
				watched.add(terminal);
				watch.observe(terminal, { childList: true, subtree: true });
				const screen = screenOf(terminal);
				if (screen !== undefined) paint(terminal.querySelectorAll("span[style]"), screen);
			}
		};
		find();
		const stop = watchFor("[data-terminal]", find);
		return () => {
			stop();
			watch.disconnect();
			for (const piece of document.querySelectorAll<HTMLElement>("[data-terminal] span[style]")) {
				const was = before.get(piece);
				if (was !== undefined) [piece.style.color, piece.style.background] = was;
			}
		};
	}, []);
	return null;
}

/** The terminal's own text and background, which Pi keeps on its screen; `undefined` until it has. */
function screenOf(terminal: Element): Screen | undefined {
	const screen = terminal.querySelector<HTMLElement>('[style*="--term-bg"]');
	const text = parse(screen?.style.getPropertyValue("--term-fg") ?? "");
	const ground = parse(screen?.style.getPropertyValue("--term-bg") ?? "");
	return text === undefined || ground === undefined ? undefined : { text, ground, foregrounds: new Map() };
}

/** An inline colour as channels: `own` where the piece has none, the terminal's own by its name. */
const colorOf = (value: string, { text, ground }: Screen, own: Rgb): Rgb | undefined =>
	value === "" ? own : value === "var(--term-fg)" ? text : value === "var(--term-bg)" ? ground : parse(value);
