// Themes, a section of a person's settings: System, Light or Dark (Pi's own choice), and under it a palette for light and
// one for dark, each a card drawn in its own colours, in one row per mode that scrolls sideways. A press, and the
// row scrolled to a palette, shows on the page at once.

import { ErrorLine, RowList, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { messages as chromeMessages, Theme } from "@earendil-works/pi-roam/v1/web/chrome";
import { PreferenceChoice, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import {
	type CSSProperties,
	memo,
	useEffectEvent,
	useLayoutEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { messages } from "../messages.ts";
import { DarkPalette, LightPalette } from "./choice.ts";
import { tryPalette } from "./palette-hold.ts";
import styles from "./palette-section.module.css";
import { nameOf, PALETTE_IDS, PALETTES, type PaletteId, type Scheme } from "./seeds.ts";
import { type Slider, slide } from "./sliding-row.ts";

/** How long a row rests at a palette before it is kept. */
const REST_MS = 250;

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
	/** Shows at once, on the page too, and is kept once the row rests: a row run through isn't twenty choices. */
	const waiting = useRef<{
		readonly id: PaletteId;
		readonly save: () => void;
		readonly timer: ReturnType<typeof setTimeout>;
	}>(undefined);
	const show = (id: PaletteId) => {
		if (waiting.current) clearTimeout(waiting.current.timer);
		waiting.current = undefined;
		touched.current = true;
		setPressed(id);
		setRefusal(undefined);
		return tryPalette(scheme, id);
	};
	const keep = async (id: PaletteId, finish: () => boolean) => {
		waiting.current = undefined;
		const answer = await action.overlap((ctx) => set(id, ctx));
		if (!finish()) return;
		setPressed((now) => (now === id ? undefined : now));
		if (answer.kind !== "failed") return;
		setRefusal(answer.error);
		// The page is back in the one kept, and so is the row, unless the reader has gone on.
		const index = PALETTE_IDS.indexOf(kept.current);
		slider.current?.to(index, "glide");
		// Avoid leaving keyboard focus on a rejected card outside the viewport.
		if (row.current?.contains(document.activeElement)) {
			row.current.children[index]?.querySelector("input")?.focus({ preventScroll: true });
		}
	};
	const pick = (id: PaletteId) => {
		const finish = show(id);
		slider.current?.to(PALETTE_IDS.indexOf(id), "glide");
		void keep(id, finish);
	};
	const chosen = pressed ?? saved;
	const stands = useEffectEvent((index: number) => {
		const id = PALETTE_IDS[index];
		if (id === undefined || id === (waiting.current?.id ?? chosen)) return;
		const finish = show(id);
		const save = () => void keep(id, finish);
		waiting.current = { id, save, timer: setTimeout(save, REST_MS) };
	});
	// Settings closed before the row rested: what the page shows is what was chosen.
	const leave = useEffectEvent(() => {
		if (!waiting.current) return;
		clearTimeout(waiting.current.timer);
		waiting.current.save();
	});
	const row = useRef<HTMLDivElement>(null);
	const slider = useRef<Slider>(undefined);
	const kept = useRef(saved);
	const touched = useRef(false);
	const touch = () => {
		touched.current = true;
	};
	useLayoutEffect(() => {
		if (!row.current) return;
		const made = slide(row.current, (index) => stands(index));
		slider.current = made;
		return () => {
			made.off();
			leave();
		};
	}, []);
	// The row stands at the one in use, also when the server's answer comes after the first drawing. From the first
	// touch on, it is the reader's to move.
	useLayoutEffect(() => {
		kept.current = saved;
		if (!touched.current) slider.current?.to(PALETTE_IDS.indexOf(saved), "jump");
	}, [saved]);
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
							onChange={() => pick(id)}
							type="radio"
							value={id}
						/>
						<Swatch id={id} scheme={scheme} />
						<span className={styles.name}>{nameOf(id, scheme)}</span>
					</label>
				))}
			</div>
			{refusal === undefined ? null : (
				<div className={styles.refusal}>
					<ErrorLine text={refusal} />
				</div>
			)}
		</fieldset>
	);
}

// Selection and save status change the radio, but the colour sample only depends on its palette and mode.
const Swatch = memo(function Swatch({ id, scheme }: { readonly id: PaletteId; readonly scheme: Scheme }) {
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
});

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
