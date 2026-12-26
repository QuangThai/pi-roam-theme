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
import { ChatWidth, Contrast, dimensions, Glass, PreviewWidth, type Width, widths } from "./appearance.ts";

function paint(kind: "contrast" | "glass", value: number) {
	const style = document.documentElement.style;
	if (kind === "glass") style.setProperty("--ink-glass", `${value}%`);
	else {
		style.setProperty("--ink-fade", `${Math.max(0, 100 - value)}%`);
		style.setProperty("--ink-emphasis", `${Math.max(0, value - 100)}%`);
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
		root.dataset.inkWidth = chat;
		root.dataset.inkPreview = preview;
		return () => {
			delete root.dataset.inkWidth;
			delete root.dataset.inkPreview;
			root.style.removeProperty("--ink-chat");
			root.style.removeProperty("--ink-preview");
		};
	}, [chat, preview]);
	useLayoutEffect(() => {
		paint("contrast", contrast);
		return () => {
			document.documentElement.style.removeProperty("--ink-fade");
			document.documentElement.style.removeProperty("--ink-emphasis");
		};
	}, [contrast]);
	useLayoutEffect(() => {
		paint("glass", glass);
		return () => {
			document.documentElement.style.removeProperty("--ink-glass");
		};
	}, [glass]);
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
								onClick={reset}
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

function Slider({ kind, ...props }: PreferenceControlProps & { kind: "contrast" | "glass" }) {
	const glass = kind === "glass";
	const [value, set] = usePreference(glass ? Glass : Contrast);
	const initial = glass ? 50 : 100;
	const min = glass ? 40 : 80;
	const max = glass ? 100 : 140;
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
			<output>{draft ?? value}%</output>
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
