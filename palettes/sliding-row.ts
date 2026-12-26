// A row that scrolls sideways, moved by a mouse as a finger moves it: the wheel over it slides it along, and it can be
// taken anywhere and thrown. The card it stands at is told on the way: the first at the row's start, the last at its end,
// the others evenly between, so each has its place without empty room at the ends. Touch, a touchpad's sideways swipe, Shift with the wheel and the bar stay the browser's.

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

/** What a wheel must have moved the row by to have meant it: one notch, however small the screen's scaling makes it. */
const NOTCH = 20;
/** A wheel turned again within this long is still the same turn. */
const TURN_MS = 250;
/** How far a hand on the wheel strays without meaning to. */
const STRAY = 4;
/** How long the wheel rests before the row comes to stand at a card. */
const REST_MS = 140;

export interface Slider {
	/** Puts the row at a card, without telling it. */
	readonly to: (index: number, how: "glide" | "jump") => void;
	readonly off: () => void;
}

/** Makes `box` slide; `stands` hears the card a reader's scrolling has come to. */
export function slide(box: HTMLElement, stands: (index: number) => void): Slider {
	const calm = matchMedia("(prefers-reduced-motion: reduce)");
	const end = () => box.scrollWidth - box.clientWidth;
	const within = (left: number) => Math.min(end(), Math.max(0, left));

	const last = () => box.children.length - 1;
	const cardAt = (left: number) => Math.round((within(left) / end()) * last());
	const place = (index: number) => (index / last()) * end();

	/** Whether what moves the row is the reader scrolling it, not a card picked or the page. */
	let reading = false;
	let selected = 0;
	let extent = end();
	let frame = 0;
	let target = 0;
	let rest: ReturnType<typeof setTimeout> | undefined;
	/** Where the row was when the wheel began to turn. */
	let started: number | undefined;
	const settle = () => {
		// Still gliding, it is where it goes that counts.
		const left = frame ? target : box.scrollLeft;
		const from = started;
		started = undefined;
		if (!reading || hand || end() <= 0) return;
		let to = cardAt(left);
		// A notch is a card at least: never back to where it began.
		if (from !== undefined && to === cardAt(from) && Math.abs(left - from) >= NOTCH) to += Math.sign(left - from);
		glide(place(to));
	};
	const stop = () => {
		clearTimeout(rest);
		started = undefined;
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
		let before = performance.now();
		const step = (now: number) => {
			left = target + (left - target) * LEFT_PER_MS ** Math.max(0, now - before);
			before = now;
			const there = Math.abs(target - left) < 0.5;
			box.scrollLeft = there ? target : left;
			frame = there ? 0 : requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
	};

	/** The last turn of the wheel that began beside the row: the page's, also once it has brought the row under it. */
	let beside: { x: number; y: number; at: number } | undefined;
	const wheelAnywhere = (event: WheelEvent) => {
		if (event.target instanceof Node && box.contains(event.target)) return;
		beside = { x: event.clientX, y: event.clientY, at: event.timeStamp };
	};
	/** Whether the turn is still the page's: it hasn't stopped, or the pointer hasn't been moved to the row since. */
	const passing = (event: WheelEvent) => {
		if (!beside) return false;
		const near = Math.hypot(event.clientX - beside.x, event.clientY - beside.y) <= STRAY;
		if (near || event.timeStamp - beside.at < TURN_MS) {
			beside.at = event.timeStamp;
			return true;
		}
		beside = undefined;
		return false;
	};
	const wheel = (event: WheelEvent) => {
		if (event.ctrlKey || event.metaKey || passing(event)) return;
		extent = end();
		reading = true;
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
		started ??= from;
		glide(to);
		clearTimeout(rest);
		rest = setTimeout(settle, REST_MS);
	};

	let hand:
		| { id: number; x: number; left: number; moved: boolean; lastX: number; at: number; speed: number }
		| undefined;
	let thrown = false;
	const down = (event: PointerEvent) => {
		stop();
		extent = end();
		reading = true;
		thrown = false;
		if (event.pointerType !== "mouse" || event.button !== 0) return;
		// On the bar, which is under the cards.
		if (event.clientY > box.getBoundingClientRect().top + box.clientTop + box.clientHeight) return;
		const x = event.clientX;
		hand = { id: event.pointerId, x, left: box.scrollLeft, moved: false, lastX: x, at: event.timeStamp, speed: 0 };
	};
	const move = (event: PointerEvent) => {
		if (!hand || event.pointerId !== hand.id) return;
		// The button can be released outside the row before capture starts.
		if (!(event.buttons & 1)) {
			hand = undefined;
			delete box.dataset.held;
			return;
		}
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
		if (!thrown) return;
		const on = event.timeStamp - at < STILL_MS ? speed * THROW_MS : 0;
		if (end() > 0) glide(place(cardAt(box.scrollLeft - on)));
	};
	// The click that ends a drag picks nothing.
	const click = (event: MouseEvent) => {
		if (!thrown || event.detail === 0) return;
		thrown = false;
		event.preventDefault();
		event.stopPropagation();
	};

	// Rotation, sidebar resizing and text scaling can all move the scrollbar.
	// Keep the chosen card visible without interpreting layout changes as a pick.
	const resize = () => {
		const next = end();
		if (next === extent) return;
		extent = next;
		stop();
		reading = false;
		box.scrollLeft = place(selected);
	};
	const observer = new ResizeObserver(resize);
	observer.observe(box);
	if (box.firstElementChild) observer.observe(box.firstElementChild);
	const scrolled = () => {
		resize();
		if (!reading || extent <= 0) return;
		selected = cardAt(box.scrollLeft);
		stands(selected);
	};
	const key = (event: KeyboardEvent) => {
		if (
			event.defaultPrevented ||
			event.isComposing ||
			event.ctrlKey ||
			event.metaKey ||
			event.altKey ||
			event.shiftKey
		)
			return;
		if (!["Home", "End", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) return;
		stop();
		reading = false;
		if (event.key !== "Home" && event.key !== "End") return;
		const card = event.key === "Home" ? box.firstElementChild : box.lastElementChild;
		const radio = card?.querySelector<HTMLInputElement>('input[type="radio"]');
		if (!radio) return;
		event.preventDefault();
		event.stopPropagation();
		radio.focus({ preventScroll: true });
		if (!radio.checked) radio.click();
		else box.scrollLeft = place(selected);
	};

	const gone = new AbortController();
	const { signal } = gone;
	document.addEventListener("wheel", wheelAnywhere, { signal, passive: true, capture: true });
	box.addEventListener("wheel", wheel, { signal, passive: false });
	box.addEventListener("pointerdown", down, { signal });
	box.addEventListener("pointermove", move, { signal });
	box.addEventListener("pointerup", up, { signal });
	box.addEventListener("pointercancel", up, { signal });
	box.addEventListener("lostpointercapture", up, { signal });
	box.addEventListener("click", click, { signal, capture: true });
	box.addEventListener("keydown", key, { signal });
	box.addEventListener("scroll", scrolled, { signal });
	return {
		to: (index, how) => {
			selected = index;
			extent = end();
			stop();
			reading = false;
			if (how === "glide") glide(place(index));
			else box.scrollLeft = place(index);
		},
		off: () => {
			stop();
			observer.disconnect();
			gone.abort();
		},
	};
}
