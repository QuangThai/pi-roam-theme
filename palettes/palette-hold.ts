// Held on every page: puts the person's two palettes on its root element, where styles/palettes.css finds them.

import { MyPreferences, readPreferenceValue } from "@earendil-works/pi-roam/v1/preferences";
import { useHeld } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect } from "react";
import { attributeOf } from "./attribute.ts";
import { DarkPalette, LightPalette, remember } from "./choice.ts";
import { DEFAULT_PALETTE, type Scheme } from "./seeds.ts";

const CURRENT = ["current"] as const;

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
		draw(scheme, id === DEFAULT_PALETTE ? null : id);
	}, [scheme, id]);
	useLayoutEffect(() => () => draw(scheme, null), [scheme]);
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
