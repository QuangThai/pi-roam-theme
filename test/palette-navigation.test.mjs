import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { slide } from "../palettes/sliding-row.ts";

test("palette rows keep the chosen card through resize and support keyboard endpoints", (t) => {
	const { window } = new JSDOM(
		"<div><label><input type=radio name=p></label><label><input type=radio name=p></label><label><input type=radio name=p></label></div>",
	);
	let resized;
	let disconnected = false;
	const overrides = {
		document: window.document,
		Node: window.Node,
		AbortController: window.AbortController,
		matchMedia: () => ({ matches: true }),
		cancelAnimationFrame: () => {},
		ResizeObserver: class {
			constructor(callback) {
				resized = callback;
			}
			observe() {}
			disconnect() {
				disconnected = true;
			}
		},
	};
	for (const [key, value] of Object.entries(overrides)) {
		const prior = Object.getOwnPropertyDescriptor(globalThis, key);
		Object.defineProperty(globalThis, key, { configurable: true, value });
		t.after(() => {
			if (prior) Object.defineProperty(globalThis, key, prior);
			else Reflect.deleteProperty(globalThis, key);
		});
	}
	const row = window.document.querySelector("div");
	const cards = [...row.querySelectorAll("input")];
	let width = 400;
	Object.defineProperties(row, { scrollWidth: { value: 1000 }, clientWidth: { get: () => width } });
	const picks = [];
	const slider = slide(row, (index) => picks.push(index));
	for (const [index, card] of cards.entries()) card.addEventListener("change", () => slider.to(index, "glide"));
	cards[1].click();
	assert.equal(row.scrollLeft, 300);
	width = 200;
	resized();
	assert.equal(row.scrollLeft, 400);
	row.dispatchEvent(new window.WheelEvent("wheel", { deltaX: 1 }));
	row.scrollLeft = 800;
	row.dispatchEvent(new window.Event("scroll"));
	assert.deepEqual(picks, [2]);
	width = 600;
	row.dispatchEvent(new window.Event("scroll"));
	assert.equal(row.scrollLeft, 400);
	assert.deepEqual(picks, [2]);
	const key = (card, key, ctrlKey = false) =>
		card.dispatchEvent(new window.KeyboardEvent("keydown", { key, ctrlKey, bubbles: true, cancelable: true }));
	assert.equal(key(cards[1], "End", true), true);
	assert.equal(cards[1].checked, true);
	assert.equal(key(cards[1], "End"), false);
	assert.equal(window.document.activeElement, cards[2]);
	assert.equal(cards[2].checked, true);
	assert.equal(key(cards[2], "Home"), false);
	assert.equal(window.document.activeElement, cards[0]);
	assert.equal(cards[0].checked, true);
	assert.equal(row.scrollLeft, 0);
	let captured = false;
	row.setPointerCapture = () => {
		captured = true;
	};
	const pointer = (type, buttons, clientX) =>
		row.dispatchEvent(new window.PointerEvent(type, { pointerType: "mouse", pointerId: 1, buttons, clientX }));
	pointer("pointerdown", 1, 100);
	pointer("pointermove", 0, 80);
	assert.equal(captured, false);
	pointer("pointerdown", 1, 100);
	pointer("pointermove", 1, 80);
	assert.equal(captured, true);
	pointer("lostpointercapture", 0, 80);
	assert.equal(row.hasAttribute("data-held"), false);
	slider.off();
	assert.ok(disconnected);
	assert.equal(key(cards[0], "End"), true);
	window.close();
});
