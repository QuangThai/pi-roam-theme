// The room a card of changed files took, kept for the tab: its files are read after the page is drawn, and a card coming in
// above what someone reads moves it, as Pi puts a reload or Back where it was left. The card's place stands from the start.

/** A card as it was last seen: its height in pixels, and whether it showed every file. */
export type Room = { readonly height: number; readonly all: boolean };

const KEY = "quangthai.theme/cards";
/** The most cards kept, the oldest going first. */
const MOST = 200;

export class CardRooms {
	readonly #storage: Pick<Storage, "getItem" | "setItem"> | undefined;
	readonly #rooms: Map<string, Room>;

	constructor(storage: Pick<Storage, "getItem" | "setItem"> | undefined) {
		this.#storage = storage;
		this.#rooms = new Map(read(storage));
	}

	of(card: string): Room | undefined {
		return this.#rooms.get(card);
	}

	keep(card: string, room: Room): void {
		const kept = this.#rooms.get(card);
		if (kept?.height === room.height && kept.all === room.all) return;
		this.#rooms.delete(card);
		this.#rooms.set(card, room);
		for (const oldest of this.#rooms.keys()) {
			if (this.#rooms.size <= MOST) break;
			this.#rooms.delete(oldest);
		}
		try {
			this.#storage?.setItem(KEY, JSON.stringify([...this.#rooms]));
		} catch {
			// Full or refused: kept for this page alone.
		}
	}
}

function read(storage: Pick<Storage, "getItem"> | undefined): readonly (readonly [string, Room])[] {
	try {
		const value: unknown = JSON.parse(storage?.getItem(KEY) ?? "[]");
		return Array.isArray(value) ? value.filter(isKept) : [];
	} catch {
		return [];
	}
}

function isKept(value: unknown): value is readonly [string, Room] {
	if (!Array.isArray(value) || value.length !== 2 || typeof value[0] !== "string") return false;
	const room = value[1] as Partial<Room> | null;
	return typeof room === "object" && Number.isFinite(room?.height) && typeof room?.all === "boolean";
}

let shared: CardRooms | undefined;

/** The page's own. */
export function cardRooms(): CardRooms {
	shared ??= new CardRooms(stored());
	return shared;
}

/** A browser told to keep nothing throws at the name alone. */
function stored(): Storage | undefined {
	try {
		return window.sessionStorage;
	} catch {
		return undefined;
	}
}
