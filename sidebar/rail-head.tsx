// The sidebar's first row on a desktop: Pi's mark (home), Search and Collapse, where every window has them, with New
// under it. Pi has the mark and Collapse in the sidebar's foot and Search in a row of its own; those are not drawn there
// then (styles/rail-head.css), so each is on the page once. Folded, the row is Expand alone, over New and Search.
//
// Pi draws what a plugin adds after New. This row leads, for the Tab key too, so it stands in a box of its own put
// before New. The box is one for both forms: the button pressed is the same after it.

import { Sidebar } from "@earendil-works/elanor-react";
import { bool } from "@earendil-works/pi-roam/v1";
import { messages as codingMessages } from "@earendil-works/pi-roam/v1/coding";
import {
	DockToRightIcon,
	homePath,
	PiMark,
	plugin,
	useLinkHref,
	useMessages,
	useNarrowViewport,
	usePageSlot,
} from "@earendil-works/pi-roam/v1/web";
import { CommandMenuButton } from "@earendil-works/pi-roam/v1/web/commands";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Tip } from "../page/tip.tsx";
import { watchFor } from "../page/watch.ts";

/** Inbox's word beside its icon in the foot, which styles/rail-head.css writes out: Pi has it in a tooltip only. */
const INBOX = "--quangthai-inbox";

// Pi stores the fold across reloads. Keep track of folds done for room, so the
// next wide layout can undo them without opening a sidebar the user closed.
const AutoFold = plugin("quangthai.theme").pageSlot("auto-fold", {
	initial: false,
	stored: { version: 1, schema: bool() },
});
const FOLDED = "[data-coding-compact-top]";
const OPEN = "[data-coding-rail-actions]";

export function RailHead() {
	return useNarrowViewport() ? null : <Head />;
}

function Head() {
	const { t } = useMessages(codingMessages);
	const href = useLinkHref();
	const [mark, setMark] = useState<HTMLElement | null>(null);
	const [box, setBox] = useState<HTMLElement>();
	const [folded, setFolded] = useState(false);
	/** Pressed, the button moves to the sidebar's other form, and the focus it has goes along. */
	const pressed = useRef(false);
	const [saved, save] = usePageSlot(AutoFold);
	const automatic = useRef(saved);
	const tight = useRef<boolean | undefined>(undefined);
	useLayoutEffect(() => {
		const sidebar = mark?.closest("[data-coding-sidebar]");
		if (!sidebar) return;
		const head = document.createElement("div");
		head.dataset.quangthaiRailHead = "";
		const place = () => {
			const top = sidebar.querySelector(FOLDED);
			const at = top ?? sidebar.querySelector(OPEN);
			setFolded(top !== null);
			if (at === null || head.parentElement === at) return;
			at.prepend(head);
			if (pressed.current)
				head.querySelector<HTMLElement>("[data-quangthai-collapse]")?.focus({ preventScroll: true });
			pressed.current = false;
		};
		place();
		setBox(head);
		const unwatch = watchFor(FOLDED, place);
		return () => {
			unwatch();
			head.remove();
		};
	}, [mark]);
	useEffect(() => {
		const sidebar = mark?.closest("[data-coding-sidebar]");
		if (!sidebar) return;
		const media = window.matchMedia("(min-width: 48rem) and (max-width: 70rem)");

		let frame = 0;
		const measure = () => {
			const button = sidebar.querySelector<HTMLButtonElement>("[data-quangthai-collapse]");
			if (!button) return;
			const session = document.querySelector("[data-coding-session]");
			const cramped =
				media.matches &&
				session &&
				[...session.querySelectorAll("[data-pane-tabs]")].filter((tab) => tab.getClientRects().length > 0).length >=
					3;
			if (!!cramped === tight.current) return;
			tight.current = !!cramped;
			const expanded = button.getAttribute("aria-expanded") === "true";
			if (tight.current && expanded) {
				automatic.current = true;
				save(true);
				button.click();
			} else if (!tight.current && automatic.current) {
				automatic.current = false;
				save(false);
				if (!expanded) button.click();
			}
		};
		const queue = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(measure);
		};

		media.addEventListener("change", queue);
		const stop = watchFor("[data-pane-tabs], [data-quangthai-collapse]", queue);
		queue();
		return () => {
			stop();
			cancelAnimationFrame(frame);
			media.removeEventListener("change", queue);
		};
	}, [mark, save]);
	const inbox = t("inbox");
	useEffect(() => {
		const sidebar = mark?.closest<HTMLElement>("[data-coding-sidebar]");
		if (!sidebar) return;
		const { style } = sidebar;
		style.setProperty(INBOX, JSON.stringify(inbox));
		return () => {
			style.removeProperty(INBOX);
		};
	}, [inbox, mark]);
	const collapse = t(folded ? "expandRail" : "collapseRail");
	return (
		<>
			<span hidden ref={setMark} />
			{box === undefined
				? null
				: createPortal(
						<>
							{folded ? null : (
								<>
									<Tip says={t("home")}>
										<a aria-label={t("home")} data-quangthai-home="" href={href(homePath([]))}>
											<PiMark size={20} />
										</a>
									</Tip>
									<CommandMenuButton tipSide="bottom" />
								</>
							)}
							<Sidebar.Trigger
								aria-expanded={!folded}
								aria-label={collapse}
								// biome-ignore lint/a11y/useValidAriaValues: as Pi's own: it says expanded or not, not pressed.
								aria-pressed={undefined}
								data-quangthai-collapse=""
								onClick={(event) => {
									pressed.current = event.isTrusted;
									if (event.isTrusted && automatic.current) {
										automatic.current = false;
										save(false);
									}
								}}
							>
								<DockToRightIcon aria-hidden="true" />
							</Sidebar.Trigger>
						</>,
						box,
					)}
		</>
	);
}
