// Pi owns the numbers, localised names and breakdowns. Pair the open Context
// popup with its own footer by aria-controls, including in split panes.
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { watchFor } from "../page/watch.ts";

const CONTEXT = '[data-figure="context"]';
const COST = '[data-figure="cost"]';
const DETAIL = '[data-figure-detail="context"]';

type Place = { popup: HTMLElement; cost: HTMLButtonElement; label: string };

export function UsageDetails() {
	const returnTo = useRef<HTMLElement | null>(null);
	const [place, setPlace] = useState<Place>();
	useLayoutEffect(() => {
		const observer = new MutationObserver(find);
		function find() {
			observer.disconnect();
			for (const trigger of document.querySelectorAll(CONTEXT)) {
				const popup = document.getElementById(trigger.getAttribute("aria-controls") ?? "");
				if (!popup?.matches(DETAIL)) continue;
				const cost = trigger.parentElement?.querySelector<HTMLButtonElement>(COST);
				if (!cost) continue;
				observer.observe(cost, { attributes: true, attributeFilter: ["aria-label"] });
				const label = cost.getAttribute("aria-label");
				if (label) {
					setPlace({ popup, cost, label });
					return;
				}
			}
			setPlace(undefined);
		}
		find();
		const stop = watchFor(DETAIL, find);
		// Pi normally restores focus to Cost. Its trigger is now hidden, so
		// return to the ring unless the user already moved to another control.
		const stopCost = watchFor('[data-figure-detail="cost"]', () => {
			const trigger = returnTo.current;
			if (!trigger || document.querySelector('[data-figure-detail="cost"]')) return;
			returnTo.current = null;
			if (document.activeElement === document.body) trigger.focus({ preventScroll: true });
		});
		return () => {
			stop();
			stopCost();
			observer.disconnect();
		};
	}, []);
	if (!place) return null;
	const { cost, popup, label } = place;
	return createPortal(
		<button
			type="button"
			data-quangthai-cost=""
			aria-haspopup="dialog"
			onClick={() => {
				returnTo.current = cost.parentElement?.querySelector<HTMLElement>(CONTEXT) ?? null;
				cost.click();
			}}
		>
			{label}
		</button>,
		popup,
	);
}
