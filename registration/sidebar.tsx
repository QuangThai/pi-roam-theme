import type { FacetSelf, KindName } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import { CodeIcon, pageHold } from "@earendil-works/pi-roam/v1/web";
import { CodingRailRows, CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { themePlugin } from "../plugin.ts";
import { ArchiveFoot } from "../sidebar/archive-foot.ts";
import { NeedsYou } from "../sidebar/needs-you.tsx";
import { PlaceStatus } from "../sidebar/place-status.tsx";
import { RailGroups } from "../sidebar/rail-groups.tsx";
import { RailHead } from "../sidebar/rail-head.tsx";
import { WaitingSessions } from "../sidebar/waiting.tsx";
import { WholeName } from "../sidebar/whole-name.tsx";

export function registerSidebar(self: FacetSelf): void {
	pageHold(self, WaitingSessions);
	pageHold(self, RailGroups);
	pageHold(self, ArchiveFoot);
	pageHold(self, WholeName);
	self.contribute(CodingRailRows, [
		{ kind: Project.name, mark: PlaceStatus },
		{ kind: "pi.html-widgets.widget" as KindName, icon: WidgetRowIcon },
	]);
	self.contribute(CodingRailSections, [
		{ slot: "header", part: themePlugin.id("head"), order: 1, component: RailHead },
		// Before Pinned (10).
		{ slot: "body", part: themePlugin.id("needs-you"), order: 5, component: NeedsYou },
	]);
}

// A lone row exposes a thing ID, not its kind. Do not infer it from the title or URL.
function WidgetRowIcon() {
	return <CodeIcon data-ink-kind="pi.html-widgets.widget" />;
}
