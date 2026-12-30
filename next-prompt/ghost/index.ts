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
	if (!root || !field || !win)
		return { blocked: () => "field" as const, eligible: () => false, show: noop, clear: noop, destroy: noop };

	const lifetime = new win.AbortController();
	let composing = false;
	let request: AbortController | undefined;
	let remove: (() => void) | undefined;

	// Keep at most one already displayed value, scoped to the current turn and visit.
	let delivered: string | undefined;
	let enterHeld = false;
	const hide = () => {
		remove?.();
		remove = undefined;
	};
	const clear = () => {
		request?.abort();
		request = undefined;
		delivered = undefined;
		enterHeld = false;
		hide();
	};
	const invalidate = () => {
		if (!request) return;
		clear();
		onInvalidate();
	};
	const composingNow = () => {
		composing = true;
		if (delivered) hide();
		else invalidate();
	};
	const finish = () => {
		if (!composing) return;
		composing = false;
		if (delivered) queueMicrotask(refresh);
	};
	// A run may finish mid-composition, before even one character has reached the DOM.
	const options = { signal: lifetime.signal };
	field.addEventListener("compositionstart", composingNow, options);
	field.addEventListener("compositionend", finish, options);
	field.addEventListener("blur", finish, options);

	// Use stable codes only: never send editor contents, attributes or selectors to diagnostics.
	const blocked = () => {
		if (lifetime.signal.aborted || !anchor.isConnected || !root.contains(anchor) || !root.contains(field))
			return "field";
		if (doc.hidden || root.closest("[data-pane-kept], [data-coding-strip-kept]") || field.closest("[hidden]"))
			return "hidden";
		if (root.querySelector('[data-composer-chat-mode="on"]')) return "chat";
		if (root.querySelector("[data-composer-stop], [data-composer-state]")) return "busy";
		if (
			!field.matches('[contenteditable="true"]') ||
			field.closest('[aria-disabled="true"], [aria-readonly="true"], [data-disabled], [data-readonly]')
		)
			return "locked";
		if (composing || field.matches("[data-composing]")) return "ime";
		if (field.matches("[data-popup-open]")) return "popup";
		if (
			root.querySelector(
				"[data-upload], [data-upload-waiting], [data-upload-unheld], [data-upload-stranded], [data-upload-left-out], [data-upload-failed]",
			)
		)
			return "attachment";
		if (!field.matches("[data-empty]")) return "draft";
		if (field.hasChildNodes()) return "nodes";
		if (field.closest('[inert], [aria-hidden="true"]')) return "covered";
		if (root.closest("[data-pane-group]:not([data-focused])")) return "pane";
		if (field.checkVisibility?.({ visibilityProperty: true }) === false) return "hidden";
		return undefined;
	};
	const valid = () => !blocked();

	// Only local edits are reversible. Never call predict from here. Pending requests
	// still abort on input; a later empty field cannot generate a suggestion by itself.
	const refresh = () => {
		if (!request) return;
		const reason = blocked();
		if (delivered) {
			if (!reason) {
				if (!remove && enterHeld) return invalidate();
				if (!remove) show(delivered);
				return;
			}
			if (
				reason === "draft" ||
				reason === "nodes" ||
				reason === "attachment" ||
				reason === "popup" ||
				reason === "ime"
			)
				return hide();
		} else if (reason === "pane" || reason === "covered") return;
		if (reason) invalidate();
	};
	// Arm only while pending or retaining a result. Nothing watches the transcript DOM.
	const eligible = () => {
		if (!valid()) return false;
		if (request) return true;
		request = new win.AbortController();
		const { signal } = request;
		const observer = new win.MutationObserver(refresh);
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
				"data-composer-stop",
				"data-composer-state",
				"data-upload",
				"data-upload-waiting",
				"data-upload-unheld",
				"data-upload-stranded",
				"data-upload-left-out",
				"data-upload-failed",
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
		doc.addEventListener("visibilitychange", refresh, { signal });
		const edit = () => {
			enterHeld = false;
			if (!delivered) invalidate();
		};
		for (const event of ["beforeinput", "input", "paste", "cut"])
			field.addEventListener(event, edit, { signal, capture: true });
		(root.closest("[data-attach-drop]") ?? root).addEventListener("drop", edit, { signal, capture: true });
		// Pi can clear the draft synchronously before the busy view arrives. Do not
		// briefly restore the last answer on Send. Leave the actual shortcut to Pi.
		root.addEventListener(
			"click",
			(e) => {
				if (e.target instanceof win.Element && e.target.closest("[data-composer-send], [data-composer-send-as]"))
					invalidate();
			},
			{ signal, capture: true },
		);
		field.addEventListener(
			"keydown",
			(e) => {
				// Newlines also use Enter; a real edit resets this guard. Never cancel the native event.
				enterHeld =
					e.key === "Enter" &&
					!e.isComposing &&
					e.keyCode !== 229 &&
					!composing &&
					!field.hasAttribute("data-popup-open") &&
					!field.hasAttribute("data-empty");
			},
			{ signal, capture: true },
		);
		field.addEventListener(
			"keyup",
			() => {
				enterHeld = false;
			},
			{ signal },
		);
		return true;
	};

	const show = (text: string) => {
		if (!request || remove || !text.trim() || !valid()) return;
		delivered = text;
		// Each rendering has its own listeners: an old button cannot accept the cached text.
		const presentation = new win.AbortController();
		const { signal } = presentation;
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
			presentation.abort();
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
			hide();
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
	// never retry a request after clearing a draft or dismissing a suggestion.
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
	// A modal or adjacent pane can temporarily cover an otherwise empty editor.
	// Wait before dispatch or before showing a completed prediction, never retry a request.
	const whenActive = (resume: () => void, cancel: () => void, signal: AbortSignal) => {
		const scope = new win.AbortController();
		const observer = new win.MutationObserver(() => {
			const reason = blocked();
			if (reason !== "pane" && reason !== "covered") finish(resume);
		});

		function cleanup() {
			scope.abort();
			observer.disconnect();
			signal.removeEventListener("abort", cleanup);
			lifetime.signal.removeEventListener("abort", cleanup);
		}
		function finish(done: () => void) {
			if (scope.signal.aborted) return;
			cleanup();
			done();
		}
		const opts = { signal: scope.signal, capture: true };
		const stop = () => finish(cancel);
		for (const event of ["beforeinput", "input", "compositionstart", "paste", "cut"])
			field.addEventListener(event, stop, opts);
		(root.closest("[data-attach-drop]") ?? root).addEventListener("drop", stop, opts);
		doc.addEventListener("visibilitychange", stop, opts);
		for (let parent: HTMLElement | null = field; parent; parent = parent.parentElement) {
			observer.observe(parent, {
				attributeFilter: [
					"data-focused",
					"inert",
					"aria-hidden",
					"hidden",
					"data-pane-kept",
					"data-coding-strip-kept",
					"data-empty",
					"data-composing",
					"data-popup-open",
					"contenteditable",
				],
			});
		}
		signal.addEventListener("abort", cleanup, { once: true });
		lifetime.signal.addEventListener("abort", cleanup, { once: true });
	};
	return {
		blocked,
		whenActive,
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

export type ComposerBlock = NonNullable<ReturnType<ReturnType<typeof mount>["blocked"]>>;
