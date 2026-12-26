// The composers on the page, for a part that stands elsewhere to write in one: Pi gives the way in only to what is drawn
// in the composer itself.

import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useState } from "react";

const composers = new Map<Element, ComposerButtonProps>();

/** The first composer in sight: the conversation's own stands before those of its subagents. */
export function composerInSight(): ComposerButtonProps | undefined {
	const seen = [...composers].filter(([mark]) => mark.closest("[data-composer]")?.checkVisibility());
	seen.sort(([one], [other]) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
	return seen[0]?.[1];
}

export function ComposerHere(props: ComposerButtonProps) {
	const [mark, setMark] = useState<HTMLElement | null>(null);
	useEffect(() => {
		if (mark === null) return;
		composers.set(mark, props);
		return () => {
			composers.delete(mark);
		};
	}, [mark, props]);
	return <span hidden ref={setMark} />;
}
