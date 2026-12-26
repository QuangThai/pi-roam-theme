// The text size, the code font and the sizes of code and terminals: their rows in the person's settings, and the page
// that follows them.

import type { Context } from "@earendil-works/pi-roam/v1";
import { useCommandKeys, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages as chromeMessages } from "@earendil-works/pi-roam/v1/web/chrome";
import {
	PreferenceChoice,
	type PreferenceControlProps,
	usePreference,
} from "@earendil-works/pi-roam/v1/web/preferences";
import { useLayoutEffect } from "react";
import { messages } from "../messages.ts";
import {
	CODE_FONTS,
	CodeFont,
	type CodeFontName,
	CodeSize,
	TERMINAL_SIZES,
	TEXT_SIZE,
	TEXT_SIZES,
	TerminalSize,
	TextSize,
} from "./code-type.ts";

const FONT_NAMES = Object.keys(CODE_FONTS) as CodeFontName[];

export function CodeFontPicker(named: PreferenceControlProps) {
	const [font, set] = usePreference(CodeFont);
	return (
		<PreferenceChoice
			data={{ "data-preference-choice": CodeFont.name }}
			onPick={set}
			options={FONT_NAMES.map((name) => ({ value: name, label: name }))}
			value={font}
			{...named}
		/>
	);
}

// Reference the host commands by id without redeclaring their defaults.
const bigger = { id: "pi.chrome.text-bigger", title: chromeMessages.message("textBigger") };
const smaller = { id: "pi.chrome.text-smaller", title: chromeMessages.message("textSmaller") };
export function TextSizePicker(named: PreferenceControlProps) {
	const up = useCommandKeys(bigger);
	const down = useCommandKeys(smaller);
	const { t } = useMessages(chromeMessages);
	const touch = globalThis.matchMedia?.("(hover: none) and (pointer: coarse)").matches;
	const description = touch
		? named.description
		: [named.description, up && `${t("textBigger")} (${up})`, down && `${t("textSmaller")} (${down})`]
				.filter(Boolean)
				.join(" · ");

	const [size, set] = usePreference(TextSize);
	return (
		<SizeChoice name={TextSize.name} named={{ ...named, description }} set={set} size={size} sizes={TEXT_SIZES} />
	);
}

export function CodeSizePicker(named: PreferenceControlProps) {
	const [size, set] = usePreference(CodeSize);
	return <SizeChoice name={CodeSize.name} named={named} set={set} size={size} sizes={TERMINAL_SIZES} />;
}

export function TerminalSizePicker(named: PreferenceControlProps) {
	const [size, set] = usePreference(TerminalSize);
	return <SizeChoice name={TerminalSize.name} named={named} set={set} size={size} sizes={TERMINAL_SIZES} />;
}

function SizeChoice<T extends number>({
	name,
	named,
	size,
	sizes,
	set,
}: {
	readonly name: string;
	readonly named: PreferenceControlProps;
	readonly size: T;
	readonly sizes: readonly T[];
	readonly set: (size: T, ctx: Context) => Promise<void>;
}) {
	const { t } = useMessages(messages);
	return (
		<PreferenceChoice
			data={{ "data-preference-choice": name }}
			onPick={set}
			options={sizes.map((value) => ({ value, label: t("pixels", value) }))}
			value={size}
			{...named}
		/>
	);
}

/** Held on every page: theme.css, markdown.css and panes.css read the three properties. */
export function CodeTypeHold() {
	const [font] = usePreference(CodeFont);
	const [terminal] = usePreference(TerminalSize);
	const [code] = usePreference(CodeSize);
	const [text] = usePreference(TextSize);
	useLayoutEffect(() => scaleText(text / TEXT_SIZE), [text]);
	useLayoutEffect(() => {
		const { style } = document.documentElement;
		// Chosen in pixels of their own: the page's text size, which rem follows, is taken out again.
		const own = (size: number) => `${(size / 16) * (TEXT_SIZE / text)}rem`;
		// The stylesheets already use these defaults as fallbacks. Avoid invalidating the
		// entire page for the provisional defaults while preferences are loading.
		const set: Record<string, string> = {};
		if (font !== "SF Mono") set["--th-code-font"] = CODE_FONTS[font];
		if (code !== 13 || text !== TEXT_SIZE) set["--th-code-size"] = own(code);
		if (terminal !== 12 || text !== TEXT_SIZE) set["--th-terminal-size"] = own(terminal);
		for (const [name, value] of Object.entries(set)) style.setProperty(name, value);
		const stop = remeasure();
		return () => {
			stop();
			for (const name of Object.keys(set)) style.removeProperty(name);
		};
	}, [font, terminal, code, text]);
	return null;
}

/**
 * Scales the page's root text by `scale`, over the step Pi's own Bigger and Smaller text (the active bindings) left on the
 * root element: both count. A sheet of its own, so what Pi wrote stays as Pi reads it, and a constructed one, because the
 * page's security policy refuses a <style> element.
 */
function scaleText(scale: number): (() => void) | undefined {
	if (scale === 1) return undefined;
	const root = document.documentElement;
	const sheet = new CSSStyleSheet();
	let written = "";
	const write = () => {
		const step = Number.parseFloat(root.style.fontSize) || 100;
		const rule = `:root { font-size: ${step * scale}% !important; }`;
		if (rule === written) return;
		written = rule;
		sheet.replaceSync(rule);
	};
	write();
	document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
	const watch = new MutationObserver(write);
	watch.observe(root, { attributes: true, attributeFilter: ["style"] });
	return () => {
		watch.disconnect();
		document.adoptedStyleSheets = document.adoptedStyleSheets.filter((other) => other !== sheet);
	};
}

/**
 * A terminal counts its columns when its box changes, not its font: its box is a hair shorter for a moment, not a row.
 * The moment starts with a frame drawn: a tab in the background draws none, and would never see the change.
 */
function remeasure(): () => void {
	const screens = [...document.querySelectorAll<HTMLElement>("[data-terminal-screen]")];
	if (screens.length === 0) return () => {};
	const restore = () => {
		for (const screen of screens) screen.style.removeProperty("block-size");
		// The cleanup lives until the next font change, even if a terminal closes.
		screens.length = 0;
	};
	for (const screen of screens) screen.style.blockSize = "calc(100% - 0.1px)";
	let timer: ReturnType<typeof setTimeout> | undefined;
	const frame = requestAnimationFrame(() => {
		timer = setTimeout(restore, 100);
	});
	return () => {
		cancelAnimationFrame(frame);
		clearTimeout(timer);
		restore();
	};
}
