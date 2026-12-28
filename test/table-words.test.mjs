import assert from "node:assert/strict";
import { test } from "node:test";
import { betweenOf, isNumber, matchingRows, tableFilter, tableOf, tableOrder } from "../panes/table-words.ts";

test("incremental searches match a full scan after edits, combining marks and reordering", () => {
	const rows = [["Ha"], ["Hà Nội"], ["Hà", "Nội"], ["Hà Nội".normalize("NFD")], ["Hà Nam"]];
	for (const order of [rows, rows.toReversed()]) {
		const filter = tableFilter(order);
		for (const query of ["Ha", "Ha\u0300", "Hà N", " Hà Nội ", "Nội", "xyz", "xyz1", "Hà", ""]) {
			const found = filter(query);
			const expected = matchingRows(order, query);
			assert.deepEqual(found, expected);
			for (const [i, row] of found.entries()) assert.equal(row, expected[i]);
		}
	}
});

test("quoted spans preserve consecutive escapes, trailing fields and unfinished records", () => {
	assert.deepEqual(tableOf('"""a""""b""",x,\r\n,"a\r\nb",\r\n"unfinished'), [
		['"a""b"', "x", ""],
		["", "a\r\nb", ""],
		["unfinished"],
	]);
});

test("cells in quotes hold separators, line ends and quotes", () => {
	assert.deepEqual(tableOf('a,b\r\n"x, y","say ""hi""\nthere"\r\n'), [
		["a", "b"],
		["x, y", 'say "hi"\nthere'],
	]);
});

test("semicolons and tabs separate too, and a mark at the file's start is no text", () => {
	assert.equal(betweenOf('"a,b,c";d\n1,2,3'), ";");
	assert.deepEqual(tableOf("\uFEFFa\tb\n1\t"), [
		["a", "b"],
		["1", ""],
	]);
});

test("empty lines are left out, and an empty file has no rows", () => {
	assert.deepEqual(tableOf("a\n\nb"), [["a"], ["b"]]);
	assert.deepEqual(tableOf(""), []);
});

test("numbers are told from words and dates", () => {
	for (const one of ["12", "-3.5", "1,200", "40%", "$9"]) assert.ok(isNumber(one), one);
	for (const one of ["", "2026-12-26", "v2", "-"]) assert.ok(!isNumber(one), one);
});

test("blank lines before the header do not hide the separator; bare CR ends a record", () => {
	assert.deepEqual(tableOf("\uFEFF\r\n\nid;name\r1;An\r2;Binh"), [
		["id", "name"],
		["1", "An"],
		["2", "Binh"],
	]);
	assert.deepEqual(tableOf('\n\nname\tmark\r\n"An\rChi"\t82'), [
		["name", "mark"],
		["An\rChi", "82"],
	]);
});
test("matching equivalent accents keeps the original cell text for copying", () => {
	const rows = [["Hà Nội".normalize("NFD")], ["HÀ NỘI"], ["Ha Noi"]];
	assert.deepEqual(matchingRows(rows, " nội ".normalize("NFD")), rows.slice(0, 2));
	assert.equal(rows[0][0], "Hà Nội".normalize("NFD"));
});

test("filter and stable numeric sort cover all pages without changing the source", () => {
	const rows = Array.from({ length: 1200 }, (_, i) => [`Name ${i}`, String(i)]);
	assert.deepEqual(matchingRows(rows, "nAME 1199"), [["Name 1199", "1199"]]);
	assert.equal(matchingRows(rows, "", { column: 1, descending: true })[0][1], "1199");
	assert.equal(rows[0][1], "0");
	const values = [["1,200"], ["-2.6"], ["3.1"], ["3.10"], [""]];
	assert.deepEqual(matchingRows(values, "", { column: 0, descending: false }), [
		["-2.6"],
		["3.1"],
		["3.10"],
		["1,200"],
		[""],
	]);
});

test("decimal commas sort by value, even after filtering out the evidence for the separator", () => {
	const data = [
		["A", "10,2"],
		["A", "9,75"],
		["B", "1.200,50"],
		["B", "2,123"],
		["B", "5"],
	];
	const sort = { column: 1, descending: false };
	assert.deepEqual(
		matchingRows(data, "", sort).map((row) => row[1]),
		["2,123", "5", "9,75", "10,2", "1.200,50"],
	);
	assert.deepEqual(
		matchingRows(data.slice(0, 2).concat(data.slice(3)), "B", sort).map((row) => row[1]),
		["2,123", "5"],
	);
});

test("TSV columns are separated by tabs even when the header contains more commas", () => {
	const text = "Code, campus, class\tStudent\n1\tAn";
	assert.deepEqual(tableOf(text, "SCHOOL.TSV"), [
		["Code, campus, class", "Student"],
		["1", "An"],
	]);
	assert.deepEqual(tableOf("A,B\n1,2", "single.tsv"), [["A,B"], ["1,2"]]);
});

test("backspacing reuses a narrow search and switching terms keeps all eligible rows", () => {
	const rows = [["Hà Nội"], ["Hà Nam"], ["London"], ["Other"]];
	const filter = tableFilter(rows);
	const both = filter("hà");
	assert.deepEqual(filter("HÀ NỘI"), [rows[0]]);
	assert.deepEqual(filter("hà na"), [rows[1]]);
	assert.equal(filter("HÀ".normalize("NFD")), both);
	assert.deepEqual(filter("London"), [rows[2]]);
	assert.equal(filter(""), rows);
	assert.deepEqual(filter("n"), rows.slice(0, 3));
});

test("natural text ordering preserves equal keys and puts absent cells last in either direction", () => {
	const rows = [["Item 10"], [], ["Item 2"], ["item 02"], [""], ["Item 1"]];
	for (const descending of [false, true]) {
		const sorted = matchingRows(rows, "", { column: 0, descending });
		const order = descending ? [0, 2, 3, 5, 1, 4] : [5, 2, 3, 0, 1, 4];
		assert.deepEqual(
			sorted.map((row) => rows.indexOf(row)),
			order,
		);
	}
});

test("simple numbers, grouped amounts and formatted cells share the column convention", () => {
	const column = (values) =>
		matchingRows(
			values.map((value) => [value]),
			"",
			{ column: 0, descending: false },
		).flat();
	assert.deepEqual(column(["1,200", "10.25", "-3", "+4", " $5.00 ", "9%"]), [
		"-3",
		"+4",
		" $5.00 ",
		"9%",
		"10.25",
		"1,200",
	]);
	assert.deepEqual(column(["1.200", "10,25", "2,123", "-3", "€4,00", "1.100,50"]), [
		"-3",
		"2,123",
		"€4,00",
		"10,25",
		"1.100,50",
		"1.200",
	]);
});

test("amounts grouped by dots sort by value, while addresses and versions keep their parts", () => {
	for (const sorted of [
		["950", "950.000", "1.200.000", "12.500.000"],
		["-1.200.000", "0", "9,5", "950.000", "1.200.000,5"],
		["9.1.1.1", "10.0.0.1", "192.168.100.200"],
		["1.5", "1.200.000", "3.25"],
	]) {
		const rows = sorted.map((value) => [value]);
		const sort = { column: 0, descending: false };
		assert.deepEqual(matchingRows(rows.toReversed(), "", sort), rows);
		assert.deepEqual(matchingRows(rows, "", { ...sort, descending: true }), rows.toReversed());
	}
});

test("direction changes keep numeric ties, natural text ties and blanks in source order", () => {
	const rows = [
		["1.200,00", "Item 2", "3.5"],
		["1200", "item 02", "3.50"],
		["-2,5", "Item 10", "0"],
		["", "", ""],
		[],
		["2,123", "Café", "0%"],
		["10,00", "Cafe".normalize("NFD"), "-4.2"],
		["001200", "item 2", "3.50"],
	];
	const original = structuredClone(rows);
	const order = tableOrder(rows);
	for (const column of [0, 1, 2, 3, 1, 0]) {
		for (const descending of [true, false, true, false]) {
			const sort = { column, descending };
			const expected = matchingRows(rows, "", sort);
			const ordered = order(sort);
			assert.equal(order(sort), ordered);
			assert.equal(ordered.length, rows.length);
			for (const [i, row] of ordered.entries()) assert.equal(row, expected[i]);
			assert.deepEqual(tableFilter(ordered)("item"), tableFilter(expected)("item"));
		}
	}
	assert.equal(order(), rows);
	assert.deepEqual(rows, original);
});

test("reversing a long equal run preserves the prior page and resets with a new table", () => {
	const rows = Array.from({ length: 1500 }, (_, i) => [String(i % 2), String(i)]);
	const order = tableOrder(rows);
	const first = order({ column: 0, descending: false });
	const reverse = order({ column: 0, descending: true });
	assert.deepEqual(first, matchingRows(rows, "", { column: 0, descending: false }));
	assert.deepEqual(reverse, matchingRows(rows, "", { column: 0, descending: true }));
	assert.equal(order(undefined), rows);
	const other = tableOrder([]);
	assert.deepEqual(other({ column: 0, descending: true }), []);
	assert.deepEqual(other({ column: 0, descending: false }), []);
});
