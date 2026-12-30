// Keep registration and global stylesheet order stable. Pi unloads these contributions with the facet.
// biome-ignore assist/source/organizeImports: import order determines the built stylesheet.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { pageHold } from "@earendil-works/pi-roam/v1/web";
import { registerComponents } from "./registration/components.tsx";
import { registerSidebar } from "./registration/sidebar.tsx";
import { registerPreferences } from "./registration/preferences.ts";
import { registerPageHolds } from "./registration/page-holds.ts";
import { registerTranslations } from "./registration/translations.ts";
import { UsageDetails } from "./conversation/usage-details.tsx";
import "./fonts/fonts.css";
import "./styles/theme.css";
import "./styles/palettes.css";
import "./styles/touches.css";
import "./styles/chat.css";
import "./styles/rail-head.css";
import "./styles/rail-groups.css";
import "./styles/loading.css";
import "./styles/markdown.css";
import "./icons/icons.css";
import "./icons/file-icons.css";
import "./styles/panes.css";
import "./styles/session-info.css";
import "./styles/settings.css";
import "./styles/requests.css";
import "./styles/phone.css";
import "./styles/tablet.css";
import "./styles/appearance.css";
import "./styles/print.css";

export default defineFacet((_host, self) => {
	registerTranslations(self);
	registerComponents(self);
	pageHold(self, UsageDetails);
	registerPreferences(self);
	registerPageHolds(self);
	registerSidebar(self);
});
