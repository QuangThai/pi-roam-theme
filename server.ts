// The theme on the server: the choices it lets a person keep (settings/code-type.ts, palettes/choice.ts), and
// the palettes as this browser last saw them on a page before its first paint.

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { PageHeadScripts } from "@earendil-works/pi-roam/v1/server";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { DarkPalette, LightPalette, PALETTE_HEAD_SCRIPT } from "./palettes/choice.ts";
import { ChatWidth, Contrast, Glass, PreviewWidth } from "./settings/appearance.ts";
import { CodeFont, CodeSize, TerminalSize, TextSize } from "./settings/code-type.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [
		ChatWidth,
		PreviewWidth,
		Contrast,
		Glass,
		TextSize,
		CodeFont,
		CodeSize,
		TerminalSize,
		LightPalette,
		DarkPalette,
	]);
	self.contribute(PageHeadScripts, { source: PALETTE_HEAD_SCRIPT, when: "always" });
});
