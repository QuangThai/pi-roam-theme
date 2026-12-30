import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { mount } from "../ghost/index.ts";

const suggestion = "Show me before-and-after screenshots.";
const labels = { accept: (text) => `Draft: ${text}`, hint: (text) => `Tab: ${text}` };

function setup(t) {
	const { window } = new JSDOM("", { pretendToBeVisual: true });
	t.after(() => window.close());
	return () => {
		const group = window.document.createElement("section");
		group.setAttribute("data-pane-group", "");
		group.setAttribute("data-focused", "");
		group.innerHTML = `<div data-pane-element data-attach-drop><div data-composer>
			<div data-composer-field><div><div role="textbox" data-message data-empty contenteditable="true" aria-placeholder="Ask anything…" aria-describedby="other"></div></div><button data-composer-send disabled></button></div>
			<div data-composer-footer><span hidden></span></div></div></div>`;
		window.document.body.append(group);
		const root = group.querySelector("[data-composer]");
		const field = root.querySelector("[data-message]");
		const anchor = root.querySelector("[hidden]");
		const button = () => root.querySelector("[data-quangthai-next-prompt]");
		const calls = [];
		const attach = () =>
			mount(
				anchor,
				{ insert: (text) => calls.push(["insert", text]), focus: () => calls.push("focus") },
				() => calls.push("invalidate"),
				labels,
			);
		const ghost = attach();
		const show = (text = suggestion) => {
			assert.equal(ghost.eligible(), true);
			ghost.show(text);
			assert.ok(button());
		};
		const key = (key, modifiers = {}) =>
			field.dispatchEvent(
				new window.KeyboardEvent("keydown", { key, cancelable: true, bubbles: true, ...modifiers }),
			);
		const fire = (type, target = field) =>
			target.dispatchEvent(new window.Event(type, { cancelable: true, bubbles: true }));
		return { ghost, field, root, group, calls, button, attach, show, key, fire };
	};
}

test("ghost is text, outside the editable; describes without replacing the existing description or placeholder", (t) => {
	const { show, root, calls, field, button, ghost } = setup(t)();
	const text = "<img src=x> & a few words";
	show(text);
	assert.equal(field.hasChildNodes(), false);
	assert.equal(field.getAttribute("aria-placeholder"), "Ask anything…");
	assert.equal(root.querySelector("[data-composer-send]").disabled, true);
	assert.equal(root.querySelector("img"), null);
	assert.equal(button().querySelector("bdi").textContent, text);
	assert.equal(button().type, "button");
	assert.equal(button().tabIndex, -1);
	assert.equal(button().getAttribute("aria-label"), labels.accept(text));
	const hint = root.querySelector('[role="status"]');
	assert.equal(hint.textContent, labels.hint(text));
	assert.equal(field.getAttribute("aria-describedby"), `other ${hint.id}`);
	ghost.clear();
	assert.equal(field.getAttribute("aria-describedby"), "other");
	assert.equal(hint.isConnected, false);
	assert.deepEqual(calls, []);
});

test("only plain Tab consumes, inserts once through Pi, then yields to native navigation", (t) => {
	const { show, key, calls, button } = setup(t)();
	assert.ok(key("Tab"));
	show();
	for (const k of ["Enter", " ", "ArrowUp", "ArrowDown", "/", "@", "x"]) assert.ok(key(k));
	for (const modifier of ["shiftKey", "metaKey", "ctrlKey", "altKey", "repeat", "isComposing"])
		assert.ok(key("Tab", { [modifier]: true }));
	assert.ok(key("Tab", { keyCode: 229 }));
	assert.ok(key("Escape", { ctrlKey: true }));
	assert.deepEqual(calls, []);
	assert.equal(key("Tab"), false);
	assert.equal(button(), null);
	assert.ok(key("Tab"));
	assert.deepEqual(calls, [["insert", suggestion], "focus"]);
});

test("Escape dismisses; edits while pending still invalidate before any suggestion has been delivered", (t) => {
	const { show, key, calls, button, ghost, fire, root } = setup(t)();
	show();
	assert.equal(key("Escape"), false);
	assert.ok(key("Escape"));
	assert.ok(ghost.eligible());
	assert.ok(fire("compositionstart"));
	assert.equal(ghost.eligible(), false);
	assert.ok(key("Tab"));
	assert.ok(fire("compositionend"));
	ghost.show(suggestion);
	assert.equal(button(), null);
	for (const event of ["beforeinput", "input", "paste", "drop"]) {
		assert.ok(ghost.eligible());
		assert.ok(key(" "));
		assert.ok(fire(event, event === "drop" ? root.parentElement : undefined));
		assert.equal(button(), null);
	}
	assert.deepEqual(calls, Array(6).fill("invalidate"));
});

test("read-only, hidden field, chat, stop and pane switch invalidate the current turn", async (t) => {
	const make = setup(t);
	for (const change of [
		({ field }) => field.setAttribute("aria-readonly", "true"),
		({ field }) => field.setAttribute("contenteditable", "false"),
		({ root }) => root.setAttribute("inert", ""),
		({ root }) => root.insertAdjacentHTML("afterbegin", '<button data-composer-chat-mode="on"></button>'),
		({ root }) => root.insertAdjacentHTML("afterbegin", "<button data-composer-stop></button>"),
		({ group }) => group.removeAttribute("data-focused"),
		({ root }) => root.parentElement.setAttribute("data-pane-kept", "other"),
	]) {
		const target = make();
		target.show();
		change(target);
		assert.equal(target.ghost.eligible(), false);
		await Promise.resolve();
		assert.equal(target.button(), null);
		assert.deepEqual(target.calls, ["invalidate"]);
	}
});

test("two composers, tap, synchronous stale guards, repeated destroy and strict effect remount", (t) => {
	const make = setup(t);
	const first = make();
	const second = make();
	first.show();
	second.show();
	const stale = first.button();
	first.ghost.destroy();
	first.ghost.destroy();
	stale.click();
	assert.ok(first.key("Tab"));
	assert.equal(first.ghost.eligible(), false);
	assert.deepEqual(first.calls, []);
	second.button().click();
	assert.deepEqual(second.calls, [["insert", suggestion], "focus"]);
	const remount = first.attach();
	assert.ok(remount.eligible());
	remount.show(suggestion);
	first.field.textContent = "mine";
	assert.ok(first.key("Tab"));
	assert.deepEqual(first.calls, ["invalidate"]);
	assert.equal(first.field.textContent, "mine");
	remount.destroy();
});

test("late Stop removal is event driven, once only, cancellable", async (t) => {
	const { root, ghost } = setup(t)();
	let calls = 0;
	const stop = root.querySelector("button");
	const resume = () => calls++;
	const life = new AbortController();
	assert.equal(ghost.afterStop(resume, life.signal), false);
	stop.setAttribute("data-composer-stop", "");
	assert.ok(ghost.afterStop(resume, life.signal));
	life.abort();
	assert.ok(ghost.afterStop(resume, new AbortController().signal));
	stop.remove();
	await Promise.resolve();
	assert.equal(calls, 1);
	ghost.destroy();
});

test("distinguish an inactive pane, modal, editor residue and upload; resume once after both focus guards clear", async (t) => {
	const { ghost, root, field, group } = setup(t)();
	const signal = new AbortController().signal;
	field.append(field.ownerDocument.createElement("br"));
	assert.equal(ghost.blocked(), "nodes");
	field.replaceChildren();
	root.insertAdjacentHTML("afterbegin", "<div data-upload-waiting></div>");
	assert.equal(ghost.blocked(), "attachment");
	root.firstChild.remove();
	group.removeAttribute("data-focused");
	assert.equal(ghost.blocked(), "pane");
	group.setAttribute("inert", "");
	assert.equal(ghost.blocked(), "covered");
	let resumed = 0;
	ghost.whenActive(
		() => resumed++,
		() => assert.fail("unexpected cancellation"),
		signal,
	);
	group.removeAttribute("inert");
	await Promise.resolve();
	assert.equal(resumed, 0);
	group.setAttribute("data-focused", "");
	await Promise.resolve();
	assert.equal(resumed, 1);
	group.removeAttribute("data-focused");
	group.setAttribute("data-focused", "");
	await Promise.resolve();
	assert.equal(resumed, 1);
	ghost.destroy();
});

test("deferred prediction cannot survive input, IME, visibility change, cancellation or unmount", async (t) => {
	const make = setup(t);
	for (const action of ["beforeinput", "compositionstart", "paste", "visibilitychange", "abort", "destroy"]) {
		const { ghost, fire, group } = make();
		group.removeAttribute("data-focused");
		const controller = new AbortController();
		let resumed = 0,
			cancelled = 0;
		ghost.whenActive(
			() => resumed++,
			() => cancelled++,
			controller.signal,
		);
		if (action === "abort") controller.abort();
		else if (action === "destroy") ghost.destroy();
		else if (action === "visibilitychange") fire(action, group.ownerDocument);
		else fire(action);
		group.setAttribute("data-focused", "");
		await Promise.resolve();
		assert.equal(resumed, 0);
		assert.equal(cancelled, ["abort", "destroy"].includes(action) ? 0 : 1);
		ghost.destroy();
	}
});

test("a covered pending editor survives observer callbacks, but input or attachments still invalidate it", async (t) => {
	const make = setup(t);
	for (const change of ["input", "attachment", "hidden", "kept"]) {
		const { ghost, field, root, group, calls, fire, button } = make();
		assert.ok(ghost.eligible());
		group.removeAttribute("data-focused");
		await Promise.resolve();
		root.setAttribute("inert", "");
		root.append(field.ownerDocument.createComment("layout"));
		await Promise.resolve();
		assert.deepEqual(calls, []);
		ghost.show(suggestion);
		assert.equal(button(), null);
		if (change === "input") fire("beforeinput");
		if (change === "attachment") root.insertAdjacentHTML("afterbegin", "<span data-upload-waiting></span>");
		if (change === "hidden") root.setAttribute("hidden", "");
		if (change === "kept") root.parentElement.setAttribute("data-pane-kept", "");
		await Promise.resolve();
		assert.deepEqual(calls, ["invalidate"]);
		group.setAttribute("data-focused", "");
		root.removeAttribute("inert");
		await Promise.resolve();
		ghost.show(suggestion);
		assert.equal(button(), null);
		ghost.destroy();
	}
});

test("temporarily conceal a delivered ghost for drafts, chips, uploads, menus and IME; Escape is final", async (t) => {
	const { field, fire, key, show, button, root, calls } = setup(t)();
	show();
	const stale = button();
	for (const [start, end] of [
		[
			() => {
				field.textContent = " ";
			},
			() => field.replaceChildren(),
		],
		[() => field.append(field.ownerDocument.createElement("span")), () => field.replaceChildren()],
		[() => field.removeAttribute("data-empty"), () => field.setAttribute("data-empty", "")],
		[() => field.setAttribute("data-popup-open", ""), () => field.removeAttribute("data-popup-open")],
		[() => field.setAttribute("data-composing", ""), () => field.removeAttribute("data-composing")],
		[() => fire("compositionstart"), () => fire("compositionend")],
		[() => root.insertAdjacentHTML("afterbegin", "<div data-upload-waiting></div>"), () => root.firstChild.remove()],
	]) {
		start();
		await Promise.resolve();
		assert.equal(button(), null);
		assert.ok(key("Tab"));
		assert.equal(field.getAttribute("aria-describedby"), "other");
		end();
		await Promise.resolve();
		assert.equal(button()?.querySelector("bdi").textContent, suggestion);
		assert.equal(root.querySelectorAll("[role=status]").length, 1);
	}
	stale.click();
	assert.deepEqual(calls, []);
	assert.equal(key("Escape"), false);
	field.textContent = "x";
	await Promise.resolve();
	field.replaceChildren();
	await Promise.resolve();
	assert.equal(button(), null);
	assert.deepEqual(calls, ["invalidate"]);
});

test("never resurrect a masked result after send, cancellation or unmount", async (t) => {
	const make = setup(t);
	for (const action of ["send", "enter", "clear", "destroy"]) {
		const { root, field, ghost, button, show, key } = make();
		show();
		field.textContent = "x";
		field.removeAttribute("data-empty");
		await Promise.resolve();
		assert.equal(button(), null);
		if (action === "send") {
			const send = root.querySelector("[data-composer-send]");
			send.disabled = false;
			send.click();
		} else if (action === "enter") assert.ok(key("Enter"));
		else ghost[action]();
		field.replaceChildren();
		field.setAttribute("data-empty", "");
		await Promise.resolve();
		assert.equal(button(), null);
		ghost.destroy();
	}
});
