// What comes and goes on the page, told once for the whole theme: an answer being written changes the page many times a
// second, so there is one observer, and a part is asked to look again only when something of its own came or went.

type Watcher = { readonly selector: string; readonly changed: () => void };

const watchers = new Set<Watcher>();
let observer: MutationObserver | undefined;

/**
 * Calls `changed` after an element `selector` matches came to the page or left it, itself or within another, until what
 * this returns is called. One that left has nothing above it any more: to hear of it, `selector` names it alone.
 */
export function watchFor(selector: string, changed: () => void): () => void {
	const watcher: Watcher = { selector, changed };
	watchers.add(watcher);
	if (observer === undefined) {
		observer = new MutationObserver(tell);
		observer.observe(document.body, { childList: true, subtree: true });
	}
	return () => {
		watchers.delete(watcher);
		if (watchers.size > 0) return;
		observer?.disconnect();
		observer = undefined;
	};
}

function tell(records: readonly MutationRecord[]): void {
	const moved = new Set<Element>();
	for (const { addedNodes, removedNodes } of records)
		for (const nodes of [addedNodes, removedNodes])
			for (const node of nodes) if (node instanceof Element) moved.add(node);
	if (moved.size === 0) return;
	const elements = [...moved];
	for (const { selector, changed } of [...watchers])
		if (elements.some((element) => element.matches(selector) || element.querySelector(selector) !== null)) changed();
}

/**
 * Calls `changed` with the elements `selector` matches, now and after each change of what is in them (a list whose rows
 * keep their place while their words change with each letter typed), until what this returns is called.
 */
export function watchWithin(selector: string, changed: (found: NodeListOf<Element>) => void): () => void {
	const look = () => changed(document.querySelectorAll(selector));
	const within = new MutationObserver(look);
	const find = () => {
		within.disconnect();
		for (const element of document.querySelectorAll(selector))
			within.observe(element, { characterData: true, childList: true, subtree: true });
		look();
	};
	find();
	const stop = watchFor(selector, find);
	return () => {
		stop();
		within.disconnect();
	};
}
