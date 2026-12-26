import { CheckIcon, ChevronLeftIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { CopyIcon } from "./copy-icon.tsx";
import { tableText } from "./table-clipboard.ts";

const TABLE = "[data-fade] > table[data-reveal]";
type Target = { table: HTMLTableElement; bar: HTMLDivElement; key: string };
export function TableTools() {
	const [targets, setTargets] = useState<Target[]>([]);
	useLayoutEffect(() => {
		const known = new Map<HTMLTableElement, Target>();
		let last = 0;
		const find = () => {
			let changed = false;
			for (const [table, { bar }] of known)
				if (!table.isConnected || table.parentElement?.nextElementSibling !== bar) {
					bar.remove();
					known.delete(table);
					changed = true;
				}
			for (const table of document.querySelectorAll<HTMLTableElement>(`[data-transcript-markdown] ${TABLE}`)) {
				if (known.has(table) || table.closest("[data-quangthai-paper]")) continue;
				const bar = document.createElement("div");
				bar.dataset.inkTableTools = "";
				table.parentElement?.after(bar);
				known.set(table, { table, bar, key: String(++last) });
				changed = true;
			}
			if (changed) setTargets([...known.values()]);
		};
		find();
		const stop = watchFor("table[data-reveal]", find);
		return () => {
			stop();
			for (const { bar } of known.values()) bar.remove();
		};
	}, []);
	// Removing an earlier row must not remount every remaining toolbar.
	return targets.map(({ table, bar, key }) => createPortal(<Controls table={table} />, bar, key));
}

const Controls = memo(function Controls({ table }: { table: HTMLTableElement }) {
	const { t } = useMessages(messages);
	const [edges, show] = useState(0);
	useLayoutEffect(() => {
		const box = table.parentElement;
		if (!box) return;
		let previous = -1;
		const update = () => {
			const end = box.scrollWidth - box.clientWidth;
			const x = end === 0 ? 0 : box.matches(":dir(rtl)") ? end + box.scrollLeft : box.scrollLeft;
			const next = (x > 1 ? 1 : 0) | (end - x > 1 ? 2 : 0);
			if (next === previous) return;
			// A resize can remove the arrows while a keyboard reader is on one.
			const bar = box.nextElementSibling;
			if (!next && previous > 0 && bar?.querySelector("[data-ink-direction]:focus")) {
				bar.querySelector<HTMLButtonElement>("[data-ink-copy-table]")?.focus({ preventScroll: true });
			}
			previous = next;
			show(next);
		};
		const resize = new ResizeObserver(update);
		resize.observe(box);
		resize.observe(table);
		box.addEventListener("scroll", update);
		update();
		return () => {
			resize.disconnect();
			box.removeEventListener("scroll", update);
		};
	}, [table]);
	const arrow = (right: boolean) => {
		const label = t(right ? "tableRight" : "tableLeft");
		const enabled = Boolean(edges & (right ? 2 : 1));
		return (
			<button
				type="button"
				aria-label={label}
				title={label}
				aria-disabled={!enabled}
				tabIndex={enabled ? 0 : -1}
				data-ink-direction={right ? "right" : "left"}
				onKeyDown={(event) => {
					if (
						event.defaultPrevented ||
						event.nativeEvent.isComposing ||
						event.altKey ||
						event.metaKey ||
						event.shiftKey ||
						event.ctrlKey
					)
						return;
					if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
					event.preventDefault();
					event.stopPropagation();
					// A focused arrow can become disabled at the edge. Keep the
					// opposite direction reachable without tabbing away and back.
					const direction = event.key === "ArrowRight" ? "right" : "left";
					const target = event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(
						`[data-ink-direction="${direction}"][aria-disabled="false"]`,
					);
					target?.focus({ preventScroll: true });
					target?.click();
				}}
				onMouseDown={(event) => event.preventDefault()}
				onClick={() => {
					const box = table.parentElement;
					if (box && enabled)
						box.scrollBy({
							left: (right ? 1 : -1) * box.clientWidth * 0.8,
							behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
						});
				}}
			>
				<ChevronLeftIcon />
			</button>
		);
	};
	return (
		<>
			{edges !== 0 && (
				<>
					{arrow(false)}
					{arrow(true)}
				</>
			)}
			<CopyTable title={t("copyTable")} text={() => tableText(table)} />
		</>
	);
});

export function CopyTable({
	title,
	text,
	disabled = false,
}: {
	title: string;
	text: () => string;
	disabled?: boolean;
}) {
	const { t } = useMessages(messages);
	const [result, report] = useState<{ key: "copied" | "messageCopyFailed" | "copyTooLarge" }>();
	const latest = useRef(0);
	useEffect(() => {
		if (!result) return;
		const timer = setTimeout(() => report(undefined), result?.key === "copied" ? 1800 : 4000);
		return () => clearTimeout(timer);
	}, [result]);
	const copy = async () => {
		const mine = ++latest.current;
		try {
			await navigator.clipboard.writeText(text());
			if (mine === latest.current) report({ key: "copied" });
		} catch (error) {
			if (mine === latest.current)
				report({ key: error instanceof RangeError ? "copyTooLarge" : "messageCopyFailed" });
		}
	};
	const label = result?.key === "copied" ? t("copied") : title;
	return (
		<>
			<button
				type="button"
				data-ink-copy-table=""
				disabled={disabled}
				aria-label={label}
				title={label}
				onMouseDown={(event) => event.preventDefault()}
				onClick={() => void copy()}
			>
				{result?.key === "copied" ? <CheckIcon /> : <CopyIcon />}
			</button>
			{result && createPortal(<output data-quangthai-message-notice="">{t(result.key)}</output>, document.body)}
		</>
	);
}
