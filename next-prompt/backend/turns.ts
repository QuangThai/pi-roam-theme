import type { Prediction } from "../contract.ts";
import { empty, outcome, unavailable } from "./prediction.ts";

export const timeoutMs = 10_000;
const lifetimeMs = 45_000;

/** One indivisible claim per observed answer. A cancelled last subscriber spends the claim too. */
export class Turn<T> {
	readonly value: T;
	readonly answer: number;
	readonly #abort = new AbortController();
	#result?: Promise<Prediction>;
	readonly #waiters = new Set<AbortSignal | undefined>();

	constructor(answer: number, value: T) {
		this.answer = answer;
		this.value = value;
	}

	cancel = () => this.#abort.abort();

	async join(
		caller: AbortSignal | undefined,
		work: (signal: AbortSignal) => Promise<Prediction>,
		timeout = timeoutMs,
	): Promise<Prediction> {
		if (caller?.aborted || this.#abort.signal.aborted) return empty;
		if (!this.#result) {
			const signal = AbortSignal.any([this.#abort.signal, AbortSignal.timeout(timeout)]);
			this.#result = untilAbort(
				Promise.resolve()
					.then(() => (signal.aborted || !this.#interested() ? empty : work(signal)))
					.catch(() => unavailable),
				signal,
				outcome("timeout"),
			);
		}
		this.#waiters.add(caller);
		try {
			return caller ? await untilAbort(this.#result, caller, empty) : await this.#result;
		} finally {
			this.#waiters.delete(caller);
			if (caller?.aborted && !this.#interested()) this.cancel();
		}
	}
	// Cancellation can precede the microtask that dispatches a newly claimed request.
	#interested() {
		for (const signal of this.#waiters) if (!signal?.aborted) return true;
		return false;
	}
}

function untilAbort(result: Promise<Prediction>, signal: AbortSignal, fallback: Prediction) {
	return new Promise<Prediction>((resolve) => {
		const cancel = () => resolve(fallback);
		signal.addEventListener("abort", cancel, { once: true });
		result.then((value) => {
			signal.removeEventListener("abort", cancel);
			resolve(value);
		});
	});
}

/** Per worker, never persisted or reconstructed on reload. Only the latest eligible run per conversation. */
export class Turns<T> {
	readonly #turns = new Map<string, { turn: Turn<T>; timer: NodeJS.Timeout }>();

	end(key: string, next?: Turn<T>) {
		const old = this.#turns.get(key);
		if (old) {
			clearTimeout(old.timer);
			old.turn.cancel();
			this.#turns.delete(key);
		}
		if (next) this.#turns.set(key, { turn: next, timer: setTimeout(() => this.end(key), lifetimeMs).unref() });
	}

	get(key: string, answer: number) {
		const found = this.#turns.get(key)?.turn;
		return found?.answer === answer ? found : undefined;
	}

	clear() {
		for (const key of this.#turns.keys()) this.end(key);
	}
}
