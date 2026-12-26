import {
	CheckIcon,
	ErrorLine,
	KeyboardArrowDownIcon,
	Menu,
	useAction,
	useMessages,
	usePopup,
} from "@earendil-works/pi-roam/v1/web";
import { type PreferenceControlProps, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { messages } from "../messages.ts";
import {
	ChatWidth,
	Contrast,
	dimensions,
	Glass,
	type Level,
	PreviewWidth,
	percent,
	ranges,
	type Width,
	widths,
} from "./appearance.ts";

function paint(kind: Level, value: number) {
	const style = document.documentElement.style;
	if (kind === "glass") style.setProperty("--ink-glass", `${value}%`);
	else {
		// Both properties fall back to 0% in appearance.css.
		style.setProperty("--ink-fade", value < 100 ? `${100 - value}%` : "");
		style.setProperty("--ink-emphasis", value > 100 ? `${value - 100}%` : "");
	}
}

export function AppearanceHold() {
	const [chat] = usePreference(ChatWidth);
	const [preview] = usePreference(PreviewWidth);
	const [contrast] = usePreference(Contrast);
	const [glass] = usePreference(Glass);
	useLayoutEffect(() => {
		const root = document.documentElement;
		const sizes = dimensions(chat, preview);
		root.style.setProperty("--ink-chat", sizes.chat);
		root.style.setProperty("--ink-preview", sizes.preview);
		if (root.dataset.inkWidth !== chat) root.dataset.inkWidth = chat;
		if (root.dataset.inkPreview !== preview) root.dataset.inkPreview = preview;
	}, [chat, preview]);
	useLayoutEffect(() => paint("contrast", contrast), [contrast]);
	useLayoutEffect(() => paint("glass", glass), [glass]);
	// Leave previews in place when their saved values arrive. Only unmount clears the root.
	useLayoutEffect(() => {
		const root = document.documentElement;
		return () => {
			delete root.dataset.inkWidth;
			delete root.dataset.inkPreview;
			root.style.removeProperty("--ink-chat");
			root.style.removeProperty("--ink-preview");
			root.style.removeProperty("--ink-fade");
			root.style.removeProperty("--ink-emphasis");
			root.style.removeProperty("--ink-glass");
		};
	}, []);
	return null;
}

function Row({
	label,
	description,
	reset,
	error,
	children,
}: PreferenceControlProps & { reset: (() => void) | undefined; error: string | undefined; children: ReactNode }) {
	const { t } = useMessages(messages);
	return (
		<li>
			<div data-iconless="" data-ink-setting="">
				<div>
					<div data-ink-title="">
						{label}
						{reset && (
							<button
								type="button"
								title={t("resetAppearance")}
								aria-label={`${t("resetAppearance")} ${label}`}
								onClick={(event) => {
									// The reset button disappears as soon as the default is restored.
									event.currentTarget
										.closest("[data-ink-setting]")
										?.querySelector<HTMLElement>("[data-ink-choice],[data-ink-slider]")
										?.focus({ preventScroll: true });
									reset();
								}}
							>
								<svg
									aria-hidden="true"
									viewBox="0 0 16 16"
									width="14"
									height="14"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.5"
									strokeLinecap="round"
									strokeLinejoin="round"
								>
									<path d="M5.5 2 2.5 5l3 3M3 5h6a4 4 0 1 1 0 8H6" />
								</svg>
							</button>
						)}
					</div>
					<div data-ink-description="">{description}</div>
				</div>
				<div data-ink-control="">{children}</div>
			</div>
			<ErrorLine text={error} />
		</li>
	);
}

function WidthPicker({ pref, ...props }: PreferenceControlProps & { pref: typeof ChatWidth }) {
	const [value, set] = usePreference(pref);
	const { t } = useMessages(messages);
	const action = useAction();
	const popup = usePopup();
	const save = (next: Width) => {
		if (next !== value) void action.run((ctx) => set(next, ctx));
	};
	const label = (width: Width) => t(width === "comfortable" && pref === PreviewWidth ? "followChat" : width);
	return (
		<Row {...props} error={action.error} reset={value === "comfortable" ? undefined : () => save("comfortable")}>
			<Menu.Root popup={popup}>
				<Menu.Trigger
					render={
						<button type="button" data-ink-choice={pref.name} aria-label={`${props.label} · ${label(value)}`} />
					}
				>
					<span>{label(value)}</span>
					<KeyboardArrowDownIcon />
				</Menu.Trigger>
				<Menu.Portal>
					<Menu.Positioner align="end" sideOffset={4}>
						<Menu.Popup data-ink-options="">
							{widths.map((width) => (
								<Menu.Item
									key={width}
									data-ink-option={width}
									aria-current={width === value ? true : undefined}
									onClick={() => save(width)}
								>
									<span>
										{label(width)}
										{value === width && <CheckIcon />}
									</span>
								</Menu.Item>
							))}
						</Menu.Popup>
					</Menu.Positioner>
				</Menu.Portal>
			</Menu.Root>
		</Row>
	);
}

// Keep incomplete edits out of the live preview and the preference store.
function Percentage({
	kind,
	label,
	value,
	commit,
}: {
	kind: Level;
	label: string;
	value: number;
	commit: (value: number) => void;
}) {
	const [text, edit] = useState<string>();
	const [error, invalid] = useState(false);
	const { min, max } = ranges[kind];
	const hint = `${min}–${max}%`;
	const finish = (field: HTMLInputElement, enter: boolean) => {
		if (text === undefined) return;
		const next = percent(text, kind);
		if (next === undefined && enter) {
			invalid(true);
			field.select();
			return;
		}
		edit(undefined);
		invalid(false);
		if (next !== undefined && next !== value) commit(next);
	};
	return (
		<span data-ink-percentage="">
			<input
				aria-label={`${label} (%)`}
				title={hint}
				inputMode="numeric"
				autoComplete="off"
				spellCheck={false}
				aria-invalid={error || undefined}
				value={text ?? `${value}%`}
				onFocus={(event) => event.currentTarget.select()}
				onChange={(event) => {
					edit(event.currentTarget.value);
					invalid(false);
				}}
				onBlur={(event) => finish(event.currentTarget, false)}
				onKeyDown={(event) => {
					if (
						event.defaultPrevented ||
						event.nativeEvent.isComposing ||
						event.ctrlKey ||
						event.metaKey ||
						event.altKey
					)
						return;
					if (event.key !== "Escape" && event.key !== "Enter") return;
					// Once the edit has been discarded, Escape belongs to the settings dialog.
					if (event.key === "Escape" && text === undefined) return;
					event.preventDefault();
					event.stopPropagation();
					if (event.key === "Escape") {
						edit(undefined);
						invalid(false);
					} else finish(event.currentTarget, true);
					const field = event.currentTarget;
					requestAnimationFrame(() => {
						if (document.activeElement === field) field.select();
					});
				}}
			/>
			{error && <span role="alert">{hint}</span>}
		</span>
	);
}

function Slider({ kind, ...props }: PreferenceControlProps & { kind: Level }) {
	const glass = kind === "glass";
	const [value, set] = usePreference(glass ? Glass : Contrast);
	const { min, max, initial } = ranges[kind];
	const [draft, show] = useState<number>();
	const action = useAction();
	const pending = useRef<number | undefined>(undefined);
	const latest = useRef(0);
	const [error, fail] = useState<string>();
	const save = async (next = pending.current) => {
		if (next === undefined) return;
		pending.current = undefined;
		const mine = ++latest.current;
		show(next);
		paint(kind, next);
		fail(undefined);
		const result = await action.overlap((ctx) => set(next, ctx));
		if (mine !== latest.current || pending.current !== undefined) return;
		show(undefined);
		if (result.kind === "failed") {
			paint(kind, value);
			fail(result.error);
		}
	};
	useLayoutEffect(
		() => () => {
			if (pending.current !== undefined) paint(kind, value);
		},
		[kind, value],
	);
	return (
		<Row {...props} error={error} reset={value === initial ? undefined : () => void save(initial)}>
			<Percentage kind={kind} label={props.label} value={draft ?? value} commit={(next) => void save(next)} />
			<input
				type="range"
				data-ink-slider={kind}
				aria-label={props.label}
				aria-valuetext={`${String(draft ?? value)}%`}
				min={min}
				max={max}
				style={{ backgroundSize: `${(100 * ((draft ?? value) - min)) / (max - min)}% 4px,100% 4px` }}
				step={1}
				value={draft ?? value}
				onChange={(event) => {
					const next = event.currentTarget.valueAsNumber;
					pending.current = next;
					show(next);
					paint(kind, next);
				}}
				onPointerUp={() => void save()}
				onKeyUp={() => void save()}
				onBlur={() => void save()}
				onPointerCancel={() => {
					pending.current = undefined;
					show(undefined);
					paint(kind, value);
				}}
			/>
		</Row>
	);
}
export const ChatPicker = (props: PreferenceControlProps) => <WidthPicker {...props} pref={ChatWidth} />;
export const PreviewPicker = (props: PreferenceControlProps) => <WidthPicker {...props} pref={PreviewWidth} />;
export const ContrastPicker = (props: PreferenceControlProps) => <Slider {...props} kind="contrast" />;
export const GlassPicker = (props: PreferenceControlProps) => <Slider {...props} kind="glass" />;
