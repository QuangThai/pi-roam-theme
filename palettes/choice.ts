// Which palette a person looks at the page in: one for light, one for dark, as they chose them. Pi keeps the choice with
// the person; the browser keeps a copy, so a page starts in it before its connection answers, as Pi's own theme does
// (chrome's remembered-theme.ts). Pi's System, Light or Dark still says which of the two shows.

import { oneOf } from "@earendil-works/pi-roam/v1";
import { themePlugin } from "../plugin.ts";
import { attributeOf } from "./attribute.ts";
import { DEFAULT_PALETTE, PALETTE_IDS, type PaletteId, type Scheme } from "./seeds.ts";

const palette = (scheme: Scheme) =>
	themePlugin.preference<PaletteId>(`${scheme}-palette`, {
		version: 1,
		schema: oneOf(...PALETTE_IDS),
		default: DEFAULT_PALETTE,
	});

export const LightPalette = palette("light");
export const DarkPalette = palette("dark");

export const SCHEMES = ["light", "dark"] as const satisfies readonly Scheme[];

/** Where the browser keeps its copy; storage is the origin's, every plugin's, so the key is a name of this one. */
const keyOf = (scheme: Scheme) => themePlugin.id(`remembered-${scheme}-palette`);

/** Keeps `id` for the next page's start. */
export function remember(scheme: Scheme, id: PaletteId): void {
	try {
		localStorage.setItem(keyOf(scheme), id);
	} catch {
		// Storage full or refused: the next page starts in Ink until the person's choice answers.
	}
}

/** Runs in the page's head, before its first paint. A palette no longer made matches no style: Ink shows. */
export const PALETTE_HEAD_SCRIPT = `(() => {
	try {
		for (const [key, attribute] of ${JSON.stringify(SCHEMES.map((scheme) => [keyOf(scheme), attributeOf(scheme)]))}) {
			const id = localStorage.getItem(key);
			if (id !== null && id !== ${JSON.stringify(DEFAULT_PALETTE)} && /^[a-z]+$/.test(id))
				document.documentElement.setAttribute(attribute, id);
		}
	} catch {}
})();`;
