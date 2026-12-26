import assert from "node:assert/strict";
import { test } from "node:test";
import { relativePath } from "../panes/relative-path.ts";

test("paths are relative to the session, by whole names on its machine", () => {
	assert.equal(relativePath("/work/app", "/work/app/src/main.ts"), "src/main.ts");
	assert.equal(relativePath("/work/app", "/work/apple/main.ts"), "../apple/main.ts");
	assert.equal(relativePath("/", "/src/app.ts"), "src/app.ts");
	assert.equal(relativePath("C:\\Work", "c:\\work\\src\\app.ts"), "src\\app.ts");
	assert.equal(relativePath("\\\\pi\\share\\work", "\\\\pi\\share\\pic.png"), "..\\pic.png");
});
test("relative paths cannot cross machines' path formats, drives or shares", () => {
	assert.equal(relativePath("/src", "C:\\file.js"), undefined);
	assert.equal(relativePath("D:\\src", "C:\\file.js"), undefined);
	assert.equal(relativePath("\\\\pi\\one", "\\\\pi\\two\\file.js"), undefined);
});
