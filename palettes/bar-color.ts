// The browser's own bar in the page's colour: a phone's status bar, an installed app's title bar. Pi names one colour for
// light and one for dark, its own canvas, whatever palette the page is in. This tag stands before Pi's, as the browser
// takes the first that applies; Pi's stay as they are.

import { useLayoutEffect } from "react";
import { attributeOf, BAR } from "./attribute.ts";
import { DEFAULT_PALETTE, PALETTES, type PaletteId, type Scheme } from "./seeds.ts";

const TAGS = 'meta[name="theme-color"]';
const DARK = "(prefers-color-scheme: dark)";

export function BarColor() {
	useLayoutEffect(() => {
		const root = document.documentElement;
		const show = () => {
			const color = canvasOf(root, matchMedia(DARK).matches);
			const own = document.head.querySelector<HTMLMetaElement>(`meta[${BAR}]`) ?? document.createElement("meta");
			if (own.content !== color) {
				own.name = "theme-color";
				own.content = color;
				own.setAttribute(BAR, "");
			}
			if (document.head.querySelector(TAGS) !== own) document.head.prepend(own);
		};
		show();
		const chosen = new MutationObserver(show);
		chosen.observe(root, {
			attributeFilter: ["data-color-scheme", attributeOf("light"), attributeOf("dark")],
		});
		// Pi puts a tag of its own first as a person leaves System for Light or Dark.
		const head = new MutationObserver(show);
		head.observe(document.head, { childList: true });
		const device = matchMedia(DARK);
		device.addEventListener("change", show);
		return () => {
			chosen.disconnect();
			head.disconnect();
			device.removeEventListener("change", show);
			document.head.querySelector(`meta[${BAR}]`)?.remove();
		};
	}, []);
	return null;
}

function canvasOf(root: HTMLElement, deviceIsDark: boolean): string {
	const kept = root.dataset.colorScheme;
	const scheme: Scheme = kept === "light" || kept === "dark" ? kept : deviceIsDark ? "dark" : "light";
	const id = root.getAttribute(attributeOf(scheme)) ?? DEFAULT_PALETTE;
	return PALETTES[Object.hasOwn(PALETTES, id) ? (id as PaletteId) : DEFAULT_PALETTE][scheme].canvas;
}
