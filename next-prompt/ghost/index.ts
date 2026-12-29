import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";

type Labels = { accept(text: string): string; hint(text: string): string };
let serial = 0;

// ComposerButtonProps supplies insertion, not a decoration slot. Keep both decoration and
// announcement OUTSIDE the editable DOM (including its native selection and undo stack).
export function mount(anchor: HTMLElement, props: ComposerButtonProps, onInvalidate: () => void, labels: Labels) {
	const doc = anchor.ownerDocument;
	const win = doc.defaultView;
	const root = anchor.closest<HTMLElement>("[data-composer]");
	const field = root?.querySelector<HTMLElement>('[data-composer-field] [data-message][role="textbox"]');
	const noop = () => {};
	if (!root || !field || !win) return { eligible: () => false, show: noop, clear: noop, destroy: noop };

	const lifetime = new win.AbortController();
	let composing = false;
	let request: AbortController | undefined;
	let remove: (() => void) | undefined;

	const clear = () => {
		request?.abort();
		request = undefined;
		remove?.();
		remove = undefined;
	};
	const invalidate = () => {
		if (!request) return;
		clear();
		onInvalidate();
	};
	const composingNow = () => {
		composing = true;
		invalidate();
	};
	const finish = () => {
		composing = false;
	};
	// A run may finish mid-composition, before even one character has reached the DOM.
	const options = { signal: lifetime.signal };
	field.addEventListener("compositionstart", composingNow, options);
	field.addEventListener("compositionend", finish, options);
	field.addEventListener("blur", finish, options);

	const valid = () =>
		!lifetime.signal.aborted &&
		!composing &&
		!doc.hidden &&
		anchor.isConnected &&
		root.contains(anchor) &&
		root.contains(field) &&
		!root.closest("[data-pane-group]:not([data-focused]), [data-pane-kept], [data-coding-strip-kept]") &&
		!field.closest(
			'[inert], [hidden], [aria-hidden="true"], [aria-disabled="true"], [aria-readonly="true"], [data-disabled], [data-readonly]',
		) &&
		field.matches('[contenteditable="true"][data-empty]:not([data-popup-open], [data-composing])') &&
		!field.hasChildNodes() &&
		!root.querySelector(
			'[data-composer-stop], [data-composer-state], [data-composer-chat-mode="on"], [data-upload], [data-upload-waiting], [data-upload-unheld], [data-upload-stranded], [data-upload-left-out], [data-upload-failed]',
		) &&
		(field.checkVisibility?.({ visibilityProperty: true }) ?? true);

	// Arm only while a prediction is pending or visible. Nothing watches the transcript.
	const eligible = () => {
		if (!valid()) return false;
		if (request) return true;
		request = new win.AbortController();
		const { signal } = request;
		const check = () => {
			if (!valid()) invalidate();
		};
		const observer = new win.MutationObserver(check);
		observer.observe(root, {
			subtree: true,
			childList: true,
			attributeFilter: [
				"contenteditable",
				"data-empty",
				"data-popup-open",
				"data-composing",
				"data-disabled",
				"data-readonly",
				"aria-disabled",
				"aria-readonly",
				"hidden",
				"aria-hidden",
				"inert",
				"data-composer-chat-mode",
			],
		});
		// Pi portals and keeps panes mounted. Their ancestors can change after this part mounts.
		// Watch only the branch containing our field; never subscribe to its siblings or their subtrees.
		for (let parent = root.parentElement; parent; parent = parent.parentElement) {
			if (parent.matches("[data-pane-group], [data-pane-element], [data-coding-strip-body]")) {
				observer.observe(parent, {
					attributeFilter: ["data-focused", "data-pane-kept", "data-coding-strip-kept", "hidden", "inert"],
				});
			}
		}
		signal.addEventListener("abort", () => observer.disconnect());
		doc.addEventListener("visibilitychange", check, { signal });
		for (const event of ["beforeinput", "input", "paste", "cut"])
			field.addEventListener(event, invalidate, { signal, capture: true });
		(root.closest("[data-attach-drop]") ?? root).addEventListener("drop", invalidate, { signal, capture: true });
		return true;
	};

	const show = (text: string) => {
		if (!request || remove || !text.trim() || !valid()) return;
		const { signal } = request;
		const button = doc.createElement("button");
		button.type = "button";
		button.tabIndex = -1;
		button.translate = false;
		button.setAttribute("data-quangthai-next-prompt", "");
		button.setAttribute("aria-label", labels.accept(text));
		button.setAttribute("aria-keyshortcuts", "Tab");
		const words = doc.createElement("bdi");
		words.textContent = text;
		const key = doc.createElement("kbd");
		key.textContent = "Tab";
		button.append(words, key);

		const status = doc.createElement("span");
		status.id = `quangthai-prompt-${++serial}`;
		status.setAttribute("data-quangthai-prompt-hint", "");
		status.setAttribute("role", "status");
		field.after(button, status);
		field.setAttribute(
			"aria-describedby",
			[field.getAttribute("aria-describedby"), status.id].filter(Boolean).join(" "),
		);
		status.textContent = labels.hint(text);

		// Follow the actual editor across native Pi and custom themes, viewport and type changes.
		const align = () => {
			const style = win.getComputedStyle(field);
			// The font shorthand can serialize as empty with variable font settings.
			button.style.fontFamily = style.fontFamily;
			button.style.fontSize = style.fontSize;
			button.style.fontWeight = style.fontWeight;
			button.style.letterSpacing = style.letterSpacing;
			button.style.lineHeight = style.lineHeight;
			button.style.padding = style.padding;
		};
		align();
		const resize = win.ResizeObserver && new win.ResizeObserver(align);
		resize?.observe(field);
		remove = () => {
			resize?.disconnect();
			button.remove();
			status.remove();
			const ids = field
				.getAttribute("aria-describedby")
				?.split(/\s+/)
				.filter((id) => id !== status.id);
			if (ids?.length) field.setAttribute("aria-describedby", ids.join(" "));
			else field.removeAttribute("aria-describedby");
		};
		const accept = () => {
			if (signal.aborted || !valid()) return invalidate();
			invalidate();
			props.insert(text);
			props.focus();
		};
		button.addEventListener("mousedown", (event) => event.preventDefault(), { signal });
		button.addEventListener("click", accept, { signal });
		field.addEventListener(
			"keydown",
			(event) => {
				if (
					event.defaultPrevented ||
					event.repeat ||
					event.isComposing ||
					event.keyCode === 229 ||
					event.shiftKey ||
					event.metaKey ||
					event.ctrlKey ||
					event.altKey
				)
					return;
				// Leave Space to beforeinput, including mobile autocorrection and Telex/VNI.
				if (event.key !== "Tab" && event.key !== "Escape") return;
				if (!valid() || !button.isConnected || button.checkVisibility?.({ visibilityProperty: true }) === false)
					return invalidate();
				event.preventDefault();
				if (event.key === "Tab") accept();
				else invalidate();
			},
			{ signal },
		);
	};
	// Stop can outlive the committed idle view. Only wait for that specific transition;
	// never retry on focus, clearing a draft, or dismissing a suggestion.
	function afterStop(resume: () => void, signal: AbortSignal) {
		if (!root?.querySelector("[data-composer-stop]") || !win || !field) return false;
		const observer = new win.MutationObserver(() => {
			if (!root.querySelector("[data-composer-stop]")) finishWait();
		});
		const timer = win.setTimeout(finishWait, 900);
		function cleanup() {
			observer.disconnect();
			win?.clearTimeout(timer);
			signal.removeEventListener("abort", cleanup);
		}
		function finishWait() {
			cleanup();
			resume();
		}
		signal.addEventListener("abort", cleanup, { once: true });
		observer.observe(root, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-composer-stop"],
		});
		return true;
	}
	return {
		afterStop,
		eligible,
		show,
		clear,
		destroy: () => {
			lifetime.abort();
			clear();
		},
	};
}
