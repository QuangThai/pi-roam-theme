// A row that scrolls sideways, moved by a mouse as a finger moves it: the wheel over it slides it along, and it can be
// taken anywhere and thrown. Touch, a touchpad's sideways swipe, Shift with the wheel and the bar stay the browser's.

/** How far a press may stray and still be a click on a card. */
const SLACK = 5;
/** The share of the way left after a millisecond of gliding: about a third of a second for all of it. */
const LEFT_PER_MS = 0.988;
/** A throw goes on for as far as the hand would have come in this many milliseconds. */
const THROW_MS = 180;
/** A hand still for this long before it lets go doesn't throw. */
const STILL_MS = 60;
/** What a wheel's line is in pixels, where a browser counts in lines. */
const LINE = 40;

/** Makes `box` slide; the answer takes it back. */
export function slide(box: HTMLElement): () => void {
	const calm = matchMedia("(prefers-reduced-motion: reduce)");
	const end = () => box.scrollWidth - box.clientWidth;
	const within = (left: number) => Math.min(end(), Math.max(0, left));

	let frame = 0;
	let target = 0;
	const stop = () => {
		cancelAnimationFrame(frame);
		frame = 0;
	};
	const glide = (to: number) => {
		target = within(to);
		if (calm.matches) {
			box.scrollLeft = target;
			return;
		}
		if (frame) return;
		// Kept here: the browser rounds what it is given, and a slow end would never come.
		let left = box.scrollLeft;
		let last = performance.now();
		const step = (now: number) => {
			left = target + (left - target) * LEFT_PER_MS ** Math.max(0, now - last);
			last = now;
			const there = Math.abs(target - left) < 0.5;
			box.scrollLeft = there ? target : left;
			frame = there ? 0 : requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
	};

	const wheel = (event: WheelEvent) => {
		if (event.ctrlKey) return;
		if (event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
			stop();
			return;
		}
		const unit = event.deltaMode === 1 ? LINE : event.deltaMode === 2 ? box.clientWidth : 1;
		const from = frame ? target : box.scrollLeft;
		const to = within(from + event.deltaY * unit);
		// At its end the wheel is the page's again.
		if (Math.abs(to - from) < 1) return;
		event.preventDefault();
		glide(to);
	};

	let hand:
		| { id: number; x: number; left: number; moved: boolean; lastX: number; at: number; speed: number }
		| undefined;
	let thrown = false;
	const down = (event: PointerEvent) => {
		stop();
		thrown = false;
		if (event.pointerType !== "mouse" || event.button !== 0) return;
		// On the bar, which is under the cards.
		if (event.clientY > box.getBoundingClientRect().top + box.clientTop + box.clientHeight) return;
		const x = event.clientX;
		hand = { id: event.pointerId, x, left: box.scrollLeft, moved: false, lastX: x, at: event.timeStamp, speed: 0 };
	};
	const move = (event: PointerEvent) => {
		if (!hand || event.pointerId !== hand.id) return;
		if (!hand.moved) {
			if (Math.abs(event.clientX - hand.x) <= SLACK) return;
			hand.moved = true;
			box.setPointerCapture(hand.id);
			box.dataset.held = "";
		}
		const time = event.timeStamp - hand.at;
		if (time > 0) hand.speed = 0.6 * ((event.clientX - hand.lastX) / time) + 0.4 * hand.speed;
		hand.lastX = event.clientX;
		hand.at = event.timeStamp;
		box.scrollLeft = hand.left - (event.clientX - hand.x);
	};
	const up = (event: PointerEvent) => {
		if (!hand || event.pointerId !== hand.id) return;
		const { moved, speed, at } = hand;
		hand = undefined;
		delete box.dataset.held;
		if (!moved) return;
		thrown = event.type === "pointerup";
		if (thrown && event.timeStamp - at < STILL_MS) glide(box.scrollLeft - speed * THROW_MS);
	};
	// The click that ends a drag picks nothing.
	const click = (event: MouseEvent) => {
		if (!thrown || event.detail === 0) return;
		thrown = false;
		event.preventDefault();
		event.stopPropagation();
	};

	const gone = new AbortController();
	const { signal } = gone;
	box.addEventListener("wheel", wheel, { signal, passive: false });
	box.addEventListener("pointerdown", down, { signal });
	box.addEventListener("pointermove", move, { signal });
	box.addEventListener("pointerup", up, { signal });
	box.addEventListener("pointercancel", up, { signal });
	box.addEventListener("click", click, { signal, capture: true });
	box.addEventListener("keydown", stop, { signal });
	return () => {
		stop();
		gone.abort();
	};
}
