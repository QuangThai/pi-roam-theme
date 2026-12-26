import assert from "node:assert/strict";
import { test } from "node:test";
import { rowsText } from "../conversation/table-clipboard.ts";

test("copy keeps simple cells intact and sanitizes every exceptional field", () => {
	const head = ["Item", "Detail", "Price"];
	const rows = [
		["A", "Hà Nội", "19"],
		["B", "a\tb\r\nc", "-4.2%"],
		[" =1", "+SUM(A1)", "\u00a0@name"],
		['"hi"', "-cmd", "+2,5"],
		["X", "\ufeff=1 "],
		[],
		["\r\n", "a\u2028b", "ok"],
	];
	assert.equal(
		rowsText(head, rows, 3),
		[
			"Item\tDetail\tPrice",
			"A\tHà Nội\t19",
			"B\ta b c\t-4.2%",
			"'=1\t'+SUM(A1)\t'@name",
			`"""hi"""\t'-cmd\t+2,5`,
			"X\t'=1\t",
			"\t\t",
			"\ta\u2028b\tok",
		].join("\n"),
	);
	assert.equal(rowsText([" @header", "plain"], [], 2), "'@header\tplain");
	assert.throws(() => rowsText([], [], 1000001), RangeError);
});

test("one exceptional cell never changes the escaping of neighbouring fields", () => {
	for (const value of [
		"",
		"abc",
		"a b",
		"a\tb",
		"a\rb",
		"a\nb",
		"\u2003=42",
		" -3%",
		"x\u00a0",
		'"a"b',
		"+1",
		"-2.0",
		"@name",
		"=A1",
		"😀",
	]) {
		const simple = rowsText([value], [], 1);
		assert.equal(rowsText([value, "\n"], [], 2), `${simple}\t`);
	}
});
