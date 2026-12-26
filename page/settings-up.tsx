// "‹ Global Settings" over the Plugins and the Policy page, as over a thing's settings: both are opened from there, in an
// app of their own without the sidebar, and Pi leaves its mark in the corner as the one way out, to the home page.

import { ButtonLink } from "@earendil-works/elanor-react";
import { PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import { CodingApp } from "@earendil-works/pi-roam/v1/coding";
import { ChevronLeftIcon, useLinks, useMessageText, useNames, useWorkspace } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { watchFor } from "./watch.ts";

/** The two pages; a plugin's own has its way up to the list. */
const PAGES = "[data-chrome-plugins], [data-chrome-policy]";

export function SettingsUp() {
	const [place, setPlace] = useState<HTMLElement>();
	useLayoutEffect(() => {
		const box = document.createElement("div");
		const find = () => {
			const page = document.querySelector(PAGES);
			if (page === null) box.remove();
			else if (box.parentElement !== page) page.prepend(box);
			setPlace(page === null ? undefined : box);
		};
		find();
		const stop = watchFor(PAGES, find);
		return () => {
			stop();
			box.remove();
		};
	}, []);
	return place === undefined ? null : createPortal(<Up />, place);
}

/** The settings beside the sidebar, where both pages are opened from. */
const SETTINGS = { kind: "app", app: CodingApp, piece: ["~settings"] } as const;
const INFO = ["info"] as const;

function Up() {
	const text = useMessageText();
	const names = useNames();
	const links = useLinks();
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	const info = pi.kind === "ready" ? pi.held.data.info : undefined;
	if (info?.present !== true) return null;
	const name = names.place(info.kind, info.name);
	return (
		<ButtonLink
			data-quangthai-settings-up=""
			density="compact"
			hierarchy="tertiary"
			href={links.href({ kind: "workspace", workspace: info.workspace }, SETTINGS)}
			iconStart={<ChevronLeftIcon />}
		>
			{text({ namespace: "pi.things.page", key: "settingsUp", params: [name] })}
		</ButtonLink>
	);
}
