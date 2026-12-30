// What comes and goes on the page, told once for the whole theme: an answer being written changes the page many times a
// second, so there is one observer, and a part is asked to look again only when something of its own came or went.

type Watcher = { readonly selector: string; readonly changed: () => void };

const watchers = new Set<Watcher>();
/** What any part waits for, asked first: most of what comes is an answer's words, which nobody does. */
let any: string | undefined;
let observer: MutationObserver | undefined;

/**
 * Calls `changed` after an element `selector` matches came to the page or left it, itself or within another, until what
 * this returns is called. One that left has nothing above it any more: to hear of it, `selector` names it alone.
 */
export function watchFor(selector: string, changed: () => void): () => void {
	const watcher: Watcher = { selector, changed };
	watchers.add(watcher);
	any = undefined;
	if (observer === undefined) {
		observer = new MutationObserver(tell);
		observer.observe(document.body, { childList: true, subtree: true });
	}
	return () => {
		watchers.delete(watcher);
		any = undefined;
		if (watchers.size > 0) return;
		observer?.disconnect();
		observer = undefined;
	};
}

function tell(records: readonly MutationRecord[]): void {
	// Most updates only replace text. Build the combined selector once after a
	// batch of mounts/unmounts, and allocate a set only for matching elements.
	let elements: Set<Element> | undefined;
	for (const { addedNodes, removedNodes } of records) {
		for (const nodes of [addedNodes, removedNodes]) {
			// Mutation records hold static NodeLists. Index them to avoid two DOM iterators per record.
			const count = nodes.length;
			for (let i = 0; i < count; i++) {
				const node = nodes[i];
				if (!(node instanceof Element) || elements?.has(node)) continue;
				any ??= [...new Set([...watchers].map(({ selector }) => selector))].join(", ");
				if (!has(node, any)) continue;
				elements ??= new Set();
				elements.add(node);
			}
		}
	}
	if (!elements) return;
	const nested = elements.size > 1 && records.some(({ target }) => target instanceof Element && elements.has(target));
	for (const watcher of [...watchers]) {
		// A previous callback can synchronously unmount another watcher in this batch.
		if (!watchers.has(watcher)) continue;
		const { selector, changed } = watcher;
		// Keep pseudo-classes such as :scope relative to the original search root.
		const canSkipChildren = nested && !selector.includes(":");
		for (const element of elements) {
			// A session and its rows can arrive in one batch. The parent's search already
			// covers its children. Recheck after each callback in case it moved a row.
			if (canSkipChildren && element.parentElement && elements.has(element.parentElement)) continue;
			if (!has(element, selector)) continue;
			changed();
			break;
		}
	}
}

const has = (element: Element, selector: string): boolean =>
	element.matches(selector) || (element.firstElementChild !== null && element.querySelector(selector) !== null);

/**
 * Calls `changed` with the elements `selector` matches, now and after each change of what is in them (a list whose rows
 * keep their place while their words change with each letter typed), until what this returns is called. An optional
 * `edited` handles changes inside those elements directly, avoiding a document query for each batch.
 */
export function watchWithin(
	selector: string,
	changed: (found: NodeListOf<Element>) => void,
	edited?: (records: readonly MutationRecord[]) => void,
): () => void {
	const within = new MutationObserver(edited ?? (() => changed(document.querySelectorAll(selector))));
	const find = () => {
		within.disconnect();
		const found = document.querySelectorAll(selector);
		for (const element of found) within.observe(element, { characterData: true, childList: true, subtree: true });
		changed(found);
	};
	find();
	const stop = watchFor(selector, find);
	return () => {
		stop();
		within.disconnect();
	};
}
