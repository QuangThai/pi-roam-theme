// The key of Pi's search, for the end of its row in the sidebar: Pi tells it in a tooltip only. It stands in a custom
// property that touches.css writes out, so the row stays as Pi draws it, and follows a person's own keys.

import { useCommandKeys } from "@earendil-works/pi-roam/v1/web";
import { OpenMenu } from "@earendil-works/pi-roam/v1/web/commands";
import { useEffect } from "react";

const PROPERTY = "--th-search-key";

export function SearchKey() {
	const keys = useCommandKeys(OpenMenu);
	useEffect(() => {
		if (keys === null) return;
		const { style } = document.documentElement;
		style.setProperty(PROPERTY, JSON.stringify(keys));
		return () => {
			style.removeProperty(PROPERTY);
		};
	}, [keys]);
	return null;
}
