// The composers on the page, for a part that stands elsewhere to write in one: Pi gives the way in only to what is drawn
// in the composer itself.

import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useRef } from "react";

const composers = new Map<Element, ComposerButtonProps>();

/** The first composer in sight: the conversation's own stands before those of its subagents. */
export function composerInSight(): ComposerButtonProps | undefined {
	const seen = [...composers].filter(([mark]) => mark.closest("[data-composer]")?.checkVisibility());
	seen.sort(([one], [other]) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
	return seen[0]?.[1];
}

export function ComposerHere(props: ComposerButtonProps) {
	const marker = useRef<HTMLSpanElement>(null);
	useEffect(() => {
		const mark = marker.current;
		if (mark === null) return;
		composers.set(mark, props);
		return () => {
			composers.delete(mark);
		};
	}, [props]);
	return <span hidden ref={marker} />;
}

/** The way into `composer`, an element of the page. */
export function wayInto(composer: Element): ComposerButtonProps | undefined {
	for (const [mark, props] of composers) if (mark.closest("[data-composer]") === composer) return props;
}

/** A transcript and its own composer share a drop zone, including in a subagent pane. */
export function draftTarget(words: Element) {
	const scope = words.closest("[data-attach-drop]");
	if (!scope || !scope.isConnected) return;
	for (const [mark, props] of composers) {
		if (mark.closest("[data-attach-drop]") !== scope) continue;
		const field = mark.closest("[data-composer]")?.querySelector<HTMLElement>("[data-message]");
		const { session, conversation } = props.where;
		if (field?.isContentEditable && field.checkVisibility() && session !== undefined && conversation !== undefined)
			return { field, props, session, conversation };
	}
}
