import assert from "node:assert/strict";
import { test } from "node:test";
import { CardRooms } from "../conversation/card-room.ts";

function storage(first) {
	const held = new Map(first === undefined ? [] : [["quangthai.theme/cards", first]]);
	return { getItem: (key) => held.get(key) ?? null, setItem: (key, value) => void held.set(key, value) };
}

test("a card's room is there after a reload", () => {
	const kept = storage();
	new CardRooms(kept).keep("s/a:1", { height: 259, all: true });
	assert.deepEqual(new CardRooms(kept).of("s/a:1"), { height: 259, all: true });
	assert.equal(new CardRooms(kept).of("s/a:2"), undefined);
});

test("what is stored broken, or can't be stored, is no error", () => {
	for (const broken of ["{", "7", "null", '[["a",null],["b",{"height":"9","all":true}],3]'])
		assert.equal(new CardRooms(storage(broken)).of("a"), undefined);
	const full = new CardRooms({
		getItem: () => null,
		setItem: () => {
			throw new Error("full");
		},
	});
	full.keep("a", { height: 1, all: false });
	assert.deepEqual(full.of("a"), { height: 1, all: false });
});

test("only the newest cards are kept", () => {
	const rooms = new CardRooms(storage());
	for (let card = 0; card < 201; card++) rooms.keep(`${card}`, { height: card, all: false });
	assert.equal(rooms.of("0"), undefined);
	assert.equal(rooms.of("200")?.height, 200);
});
