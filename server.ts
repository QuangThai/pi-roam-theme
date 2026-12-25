// The theme on the server: the four choices it lets a person keep (settings/code-type.ts).

import { defineFacet } from "@earendil-works/pi-roam/v1";
import { Preferences } from "@earendil-works/pi-roam/v1/server/preferences";
import { CodeFont, CodeSize, TerminalSize, TextSize } from "./settings/code-type.ts";

export default defineFacet((_host, self) => {
	self.contribute(Preferences, [TextSize, CodeFont, CodeSize, TerminalSize]);
});
