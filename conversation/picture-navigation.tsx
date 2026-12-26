// Keep Pi's own full-resolution viewer and its Download, Open in tab and Back actions.
// A step hands off to the adjacent thumbnail once Pi has dismissed the old sheet.
import { messages as fileMessages } from "@earendil-works/pi-roam/v1/files";
import { ChevronLeftIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type KeyboardEvent, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import styles from "./picture-navigation.module.css";

const viewer = "[data-files-viewer]";
function pictures(origin: HTMLElement) {
	return Array.from(
		origin
			.closest("[data-quangthai-pictures]")
			?.querySelectorAll<HTMLButtonElement>("button[data-quangthai-picture]") ?? [],
	);
}

function stepKey(event: globalThis.KeyboardEvent, node: HTMLElement) {
	if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
		return 0;
	if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return 0;
	return (event.key === "ArrowRight") !== node.matches(":dir(rtl)") ? 1 : -1;
}

export function moveThumbnail(event: KeyboardEvent<HTMLButtonElement>) {
	const origin = event.currentTarget;
	const by = stepKey(event.nativeEvent, origin);
	if (!by) return;
	const group = pictures(origin);
	if (group.length < 2) return;
	event.preventDefault();
	event.stopPropagation();
	group[(group.indexOf(origin) + by + group.length) % group.length]?.focus();
}

export function PictureNavigation({ origin, path, end }: { origin: HTMLButtonElement; path: string; end: () => void }) {
	const { t } = useMessages(messages);
	const files = useMessages(fileMessages);
	const [popup, show] = useState<HTMLElement>();
	const next = useRef<HTMLButtonElement | undefined>(undefined);
	const done = useEffectEvent(end);
	const name = path.split(/[\\/]/).at(-1);
	useLayoutEffect(() => {
		let current: HTMLElement | undefined;
		let frame = 0;
		const timeout = setTimeout(() => {
			if (!current) done();
		}, 10000);
		const find = () => {
			if (current) {
				if (current.isConnected || frame) return;
				frame = requestAnimationFrame(() => {
					const target = next.current;
					done();
					if (
						!target?.isConnected ||
						!origin.isConnected ||
						document.querySelector('[role="dialog"][data-open]') ||
						!pictures(origin).includes(target)
					)
						return;
					target.focus({ preventScroll: true });
					target.click();
				});
				return;
			}
			const node = document.querySelector<HTMLElement>(viewer);
			if (node && node.getAttribute("aria-label") === name) {
				current = node;
				show(node);
			}
		};
		const stop = watchFor(viewer, find);
		find();
		return () => {
			stop();
			clearTimeout(timeout);
			cancelAnimationFrame(frame);
		};
	}, [name, origin]);
	const group = popup ? pictures(origin) : [];
	const index = group.indexOf(origin);
	const step = (by: number) => {
		if (!popup || next.current || index < 0 || group.length < 2) return;
		const close = Array.from(popup.querySelectorAll("button")).find(
			(button) => button.ariaLabel === files.t("pictureClose"),
		);
		if (!close || close.disabled) return;
		next.current = group[(index + by + group.length) % group.length];
		close.click();
	};
	const key = useEffectEvent((event: globalThis.KeyboardEvent) => {
		if (!popup || popup.querySelector("[data-zoomed]")) return;
		const by = stepKey(event, popup);
		if (!by) return;
		event.preventDefault();
		event.stopPropagation();
		if (!event.repeat) step(by);
	});
	useLayoutEffect(() => {
		if (!popup) return;
		const press = (event: globalThis.KeyboardEvent) => key(event);
		popup.addEventListener("keydown", press);
		return () => popup.removeEventListener("keydown", press);
	}, [popup]);
	if (!popup || index < 0 || group.length < 2) return null;
	return createPortal(
		<div className={styles.nav} data-ink-picture-nav="">
			<button type="button" aria-label={t("previousPicture")} onClick={() => step(-1)}>
				<ChevronLeftIcon />
			</button>
			<span aria-live="polite">
				{index + 1} / {group.length}
			</span>
			<button type="button" aria-label={t("nextPicture")} onClick={() => step(1)}>
				<ChevronLeftIcon />
			</button>
		</div>,
		popup,
	);
}
