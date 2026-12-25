// A page of nothing but "Not available" (a link to what was deleted, or isn't the reader's to see) says what may have
// come of it and leads home: Pi has the words alone, and its mark in the corner as the one way out. In a pane, or beside
// the sidebar, the rest of the page is still there: those stay as they are.

import { ButtonLink } from "@earendil-works/elanor-react";
import { homePath, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "./watch.ts";

/** Its words, under the icon. */
const NOTICE = '[data-frame="unavailable"] [data-things-not-available] > div:last-child';

export function WayHome() {
	const { t } = useMessages(messages);
	const [place, setPlace] = useState<HTMLElement>();
	useLayoutEffect(() => {
		const box = document.createElement("div");
		box.setAttribute("data-quangthai-way-home", "");
		const find = () => {
			const notice = document.querySelector(NOTICE);
			if (notice === null) box.remove();
			else if (box.parentElement !== notice) notice.append(box);
			setPlace(notice === null ? undefined : box);
		};
		find();
		const stop = watchFor("[data-things-not-available]", find);
		return () => {
			stop();
			box.remove();
		};
	}, []);
	return place === undefined
		? null
		: createPortal(
				<>
					<p>{t("notAvailableWhy")}</p>
					<ButtonLink hierarchy="secondary" href={homePath([])}>
						{t("goHome")}
					</ButtonLink>
				</>,
				place,
			);
}
