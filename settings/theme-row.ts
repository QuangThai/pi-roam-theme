// "Theme" in a person's Preferences leads to Themes, where the same choice stands over the palettes: Pi's row opens a menu
// of System, Light and Dark, and one who looks for a palette there finds none.

import { MeModalRoute, meRoute, Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { openModalRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { useEffect } from "react";
import { watchFor } from "../page/watch.ts";

const ROW = `[data-preferences] [data-preference-choice="${Theme.name}"]`;
/** What opens Pi's menu: a press as it goes down, the arrows; a click is what a key makes too. */
const OPENS = ["pointerdown", "mousedown", "click"] as const;
const ARROWS = ["ArrowDown", "ArrowUp"];
/** The section's name (web.tsx). */
export const THEMES = "themes";

export function ThemeRow() {
	useEffect(() => {
		const on = (target: EventTarget | null) => target instanceof Element && target.closest(ROW) !== null;
		const press = (event: Event) => {
			if (!on(event.target)) return;
			event.stopImmediatePropagation();
			if (event.type === "click") openModalRoute(MeModalRoute, meRoute.format({ kind: "section", name: THEMES }));
		};
		const key = (event: KeyboardEvent) => {
			if (
				event.isComposing ||
				event.defaultPrevented ||
				event.ctrlKey ||
				event.metaKey ||
				event.altKey ||
				event.shiftKey
			)
				return;
			if (ARROWS.includes(event.key) && on(event.target)) event.stopImmediatePropagation();
		};
		// Listen only while Preferences offers this choice. Ordinary chat presses need no lookup.
		let listening = false;
		const stopListening = () => {
			if (!listening) return;
			for (const type of OPENS) document.removeEventListener(type, press, true);
			document.removeEventListener("keydown", key, true);
			listening = false;
		};
		const sync = () => {
			const rows = document.querySelectorAll(ROW);
			if (!rows.length) return stopListening();
			// The choice links to Themes and no longer opens a menu.
			for (const row of rows) for (const name of ["aria-haspopup", "aria-expanded"]) row.removeAttribute(name);
			if (listening) return;
			for (const type of OPENS) document.addEventListener(type, press, true);
			document.addEventListener("keydown", key, true);
			listening = true;
		};
		sync();
		const stop = watchFor("[data-preference-choice]", sync);
		return () => {
			stop();
			stopListening();
		};
	}, []);
	return null;
}
