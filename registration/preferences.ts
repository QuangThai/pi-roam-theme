import type { FacetSelf } from "@earendil-works/pi-roam/v1";
import { pageHold } from "@earendil-works/pi-roam/v1/web";
import { preferenceSection, preferenceView } from "@earendil-works/pi-roam/v1/web/preferences";
import { messages } from "../messages.ts";
import { BarColor } from "../palettes/bar-color.ts";
import { PaletteHold } from "../palettes/palette-hold.ts";
import { PaletteIcon } from "../palettes/palette-icon.tsx";
import { PaletteSection } from "../palettes/palette-section.tsx";
import { ChatWidth, Contrast, Glass, PreviewWidth } from "../settings/appearance.ts";
import {
	AppearanceHold,
	ChatPicker,
	ContrastPicker,
	GlassPicker,
	PreviewPicker,
} from "../settings/appearance-settings.tsx";
import { CodeFont, CodeSize, TerminalSize, TextSize } from "../settings/code-type.ts";
import {
	CodeFontPicker,
	CodeSizePicker,
	CodeTypeHold,
	TerminalSizePicker,
	TextSizePicker,
} from "../settings/code-type-settings.tsx";
import { THEMES } from "../settings/theme-row.ts";

export function registerPreferences(self: FacetSelf): void {
	pageHold(self, PaletteHold);
	pageHold(self, BarColor);
	preferenceSection(self, {
		name: THEMES,
		title: messages.message("themes"),
		icon: PaletteIcon,
		component: PaletteSection,
	});
	pageHold(self, AppearanceHold);
	const appearanceGroup = messages.message("appearanceGroup");
	preferenceView(self, {
		preference: ChatWidth,
		title: messages.message("chatWidth"),
		group: appearanceGroup,
		description: messages.message("chatHint"),
		component: ChatPicker,
	});
	preferenceView(self, {
		preference: PreviewWidth,
		title: messages.message("previewWidth"),
		group: appearanceGroup,
		description: messages.message("previewHint"),
		component: PreviewPicker,
	});
	preferenceView(self, {
		preference: Contrast,
		title: messages.message("contrast"),
		group: appearanceGroup,
		description: messages.message("contrastHint"),
		component: ContrastPicker,
	});
	preferenceView(self, {
		preference: Glass,
		title: messages.message("glassOpacity"),
		group: appearanceGroup,
		description: messages.message("glassHint"),
		component: GlassPicker,
	});
	pageHold(self, CodeTypeHold);
	const codeGroup = messages.message("codeGroup");
	preferenceView(self, {
		preference: TextSize,
		title: messages.message("textSize"),
		group: codeGroup,
		description: messages.message("textSizeHint"),
		component: TextSizePicker,
	});
	preferenceView(self, {
		preference: CodeFont,
		title: messages.message("codeFont"),
		group: codeGroup,
		description: messages.message("codeFontHint"),
		component: CodeFontPicker,
	});
	preferenceView(self, {
		preference: CodeSize,
		title: messages.message("codeSize"),
		group: codeGroup,
		description: messages.message("codeSizeHint"),
		component: CodeSizePicker,
	});
	preferenceView(self, {
		preference: TerminalSize,
		title: messages.message("terminalSize"),
		group: codeGroup,
		component: TerminalSizePicker,
	});
}
