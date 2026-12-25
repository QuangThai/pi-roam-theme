// Held on every page: puts the person's two palettes on its root element, where styles/palettes.css finds them. One being
// tried in Themes is drawn over them until the server has it.

import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { attributeOf } from "./attribute.ts";
import { DarkPalette, LightPalette, remember } from "./choice.ts";
import { DEFAULT_PALETTE, type PaletteId, type Scheme } from "./seeds.ts";

const CURRENT = ["current"] as const;

/** The palette kept with the person, as last heard, and the one tried. */
const kept = new Map<Scheme, PaletteId>();
const tried = new Map<Scheme, PaletteId>();
/** What was drawn before a try, for a page that hasn't heard what is kept. */
const before = new Map<Scheme, string | null>();

/** The whole page takes a palette in some tens of milliseconds: a row run through draws no more often than this. */
const DRAW_EVERY_MS = 120;
let drawnAt = 0;
let later: ReturnType<typeof setTimeout> | undefined;

/** Draws `id` at once, or right after the one before it, whatever the server says meanwhile. */
export function tryPalette(scheme: Scheme, id: PaletteId): void {
	if (!tried.has(scheme)) before.set(scheme, document.documentElement.getAttribute(attributeOf(scheme)));
	tried.set(scheme, id);
	clearTimeout(later);
	const wait = drawnAt + DRAW_EVERY_MS - performance.now();
	if (wait > 0) later = setTimeout(() => drawTried(scheme), wait);
	else drawTried(scheme);
}

function drawTried(scheme: Scheme) {
	drawnAt = performance.now();
	drawNow(scheme);
}

/** The try of `id` is over, kept or refused: the person's own shows. */
export function endTry(scheme: Scheme, id: PaletteId): void {
	if (tried.get(scheme) !== id) return;
	tried.delete(scheme);
	if (kept.has(scheme)) drawNow(scheme);
	else draw(scheme, before.get(scheme) ?? null);
}

export function PaletteHold() {
	usePalette("light", LightPalette);
	usePalette("dark", DarkPalette);
	return null;
}

function usePalette(scheme: Scheme, preference: typeof LightPalette) {
	const hold = useHeld(MyPreferences, { key: preference.name }, CURRENT);
	const current = hold.kind === "ready" ? hold.held.data.current : undefined;
	// Not `usePreference`, whose default until the answer would take away what the head script drew.
	const id = current === undefined ? undefined : readPreferenceValue(preference, current);
	useLayoutEffect(() => {
		if (id === undefined) return;
		remember(scheme, id);
		kept.set(scheme, id);
		drawNow(scheme);
	}, [scheme, id]);
	useLayoutEffect(
		() => () => {
			kept.delete(scheme);
			tried.delete(scheme);
			draw(scheme, null);
		},
		[scheme],
	);
}

function drawNow(scheme: Scheme) {
	const id = tried.get(scheme) ?? kept.get(scheme);
	if (id !== undefined) draw(scheme, id === DEFAULT_PALETTE ? null : id);
}

function draw(scheme: Scheme, id: string | null) {
	const root = document.documentElement;
	if (root.getAttribute(attributeOf(scheme)) === id) return;
	if (id === null) root.removeAttribute(attributeOf(scheme));
	else root.setAttribute(attributeOf(scheme), id);
	// Pi's terminals read the page's colours again when its scheme is written (`watchTheme`), be it the same one.
	const chosen = root.getAttribute("data-color-scheme");
	root.setAttribute("data-color-scheme", chosen ?? scheme);
	if (chosen === null) root.removeAttribute("data-color-scheme");
}
