// Themes, a section of a person's settings: System, Light or Dark (Pi's own choice), and under it a palette for light and
// one for dark, each a card drawn in its own colours, in one row per mode that scrolls sideways. A press shows on the
// page at once.

import { ErrorLine, RowList, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages as chromeMessages, Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { PreferenceChoice, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { messages } from "../messages.ts";
import { DarkPalette, LightPalette } from "./choice.ts";
import styles from "./palette-section.module.css";
import { nameOf, PALETTE_IDS, PALETTES, type PaletteId, type Scheme } from "./seeds.ts";
import { slide } from "./sliding-row.ts";

const MODES = ["system", "light", "dark"] as const;

export function PaletteSection() {
	const [mode, setMode] = usePreference(Theme);
	const { t } = useMessages(chromeMessages);
	const { t: own } = useMessages(messages);
	const shown = useScheme();
	// The mode in use first, as it was on opening: a list that turned over under the pointer would lose the reader.
	const [first] = useState(shown);
	const lists = {
		light: (
			<Palettes
				active={shown === "light"}
				key="light"
				preference={LightPalette}
				scheme="light"
				title={own("lightMode")}
			/>
		),
		dark: (
			<Palettes
				active={shown === "dark"}
				key="dark"
				preference={DarkPalette}
				scheme="dark"
				title={own("darkMode")}
			/>
		),
	};
	return (
		<div className={styles.section} data-quangthai-palettes="">
			<RowList>
				<PreferenceChoice
					data={{ "data-preference-choice": Theme.name }}
					description={own("modeHint")}
					label={own("mode")}
					onPick={setMode}
					options={MODES.map((value) => ({ value, label: t(value) }))}
					value={mode}
				/>
			</RowList>
			{first === "light" ? [lists.light, lists.dark] : [lists.dark, lists.light]}
		</div>
	);
}

function Palettes({
	scheme,
	title,
	active,
	preference,
}: {
	readonly scheme: Scheme;
	readonly title: string;
	readonly active: boolean;
	readonly preference: typeof LightPalette;
}) {
	const [saved, set] = usePreference(preference);
	const { t } = useMessages(messages);
	const action = useAction();
	// The one pressed last, checked until the server's answer is the page's.
	const [pressed, setPressed] = useState<PaletteId>();
	const [refusal, setRefusal] = useState<string>();
	const pick = async (id: PaletteId) => {
		touched.current = true;
		setPressed(id);
		setRefusal(undefined);
		const answer = await action.overlap((ctx) => set(id, ctx));
		setPressed((now) => (now === id ? undefined : now));
		if (answer.kind === "failed") setRefusal(answer.error);
	};
	const chosen = pressed ?? saved;
	const row = useRef<HTMLDivElement>(null);
	const touched = useRef(false);
	const touch = () => {
		touched.current = true;
	};
	// The one in use in the middle of its row, also when the server's answer comes after the first drawing. From the
	// first touch on, the row is the reader's to move.
	useLayoutEffect(() => {
		const box = row.current;
		const card = box?.querySelector(`input[value="${saved}"]`)?.parentElement;
		if (!box || !card || touched.current) return;
		box.scrollLeft = card.offsetLeft - (box.clientWidth - card.offsetWidth) / 2;
	}, [saved]);
	useEffect(() => (row.current ? slide(row.current) : undefined), []);
	return (
		<fieldset className={styles.palettes} data-quangthai-scheme={scheme}>
			<legend className={styles.title}>
				{title}
				{active ? <span className={styles.active}> – {t("activeMode")}</span> : null}
			</legend>
			<div className={styles.cards} onPointerDown={touch} onWheel={touch} ref={row}>
				{PALETTE_IDS.map((id) => (
					<label className={styles.card} key={id}>
						<input
							checked={chosen === id}
							className={styles.radio}
							name={preference.name}
							onChange={() => void pick(id)}
							type="radio"
							value={id}
						/>
						<Swatch id={id} scheme={scheme} />
						<span className={styles.name}>{nameOf(id, scheme)}</span>
					</label>
				))}
			</div>
			{refusal === undefined ? null : <ErrorLine text={refusal} />}
		</fieldset>
	);
}

function Swatch({ id, scheme }: { readonly id: PaletteId; readonly scheme: Scheme }) {
	const { canvas, text, accent, hues } = PALETTES[id][scheme];
	const colors = { "--canvas": canvas, "--ink": text, "--accent": accent } as CSSProperties;
	return (
		<span aria-hidden="true" className={styles.swatch} style={colors}>
			<span className={styles.row}>
				<span className={styles.letters}>Aa</span>
				<span className={styles.path}>~/</span>
				<span className={styles.cursor} />
			</span>
			<span className={styles.dots}>
				{hues.map((hue) => (
					<span className={styles.dot} key={hue} style={{ background: hue }} />
				))}
			</span>
		</span>
	);
}

/** Whether the page is light or dark now: the person's choice, else the device's. */
function useScheme(): Scheme {
	return useSyncExternalStore(watchScheme, schemeNow);
}

const DARK = "(prefers-color-scheme: dark)";

function schemeNow(): Scheme {
	const chosen = document.documentElement.dataset.colorScheme;
	if (chosen === "light" || chosen === "dark") return chosen;
	return matchMedia(DARK).matches ? "dark" : "light";
}

function watchScheme(changed: () => void): () => void {
	const device = matchMedia(DARK);
	const root = new MutationObserver(changed);
	root.observe(document.documentElement, { attributes: true, attributeFilter: ["data-color-scheme"] });
	device.addEventListener("change", changed);
	return () => {
		root.disconnect();
		device.removeEventListener("change", changed);
	};
}
