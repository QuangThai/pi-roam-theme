// The theme's parts on the page as Pi runs them, under React's StrictMode (Pi Roam's page stand-ins): every mount is
// replayed, so an effect that doesn't clean up, or a write during render, fails here.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { CodeBlock } from "@earendil-works/elanor-markdown/react";
import type { HighlightedLines } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { RightColors } from "../conversation/code-colors.tsx";
import theme from "../web.tsx";

const pi = ids.workspace("pi");
let page: PageStandIns;
/** What jsdom has not: the page's custom highlights. */
let highlights: Map<string, Set<Range>>;

beforeEach(async () => {
	page = await pageStandIns(
		{
			tree: { workspace: pi, kind: ids.kind("pi.things.pi"), name: "Root" },
			builtIns: ["things", "chrome", "coding", "transcript", "mentions", "preferences", "sessions"],
			facets: [{ name: "quangthai.theme", facet: theme }],
		},
		context,
	);
	highlights = new Map();
	const has = { CSS: { highlights, escape: String, supports: () => true }, Highlight: Set };
	for (const [name, value] of Object.entries(has))
		Object.defineProperty(globalThis, name, { configurable: true, value, writable: true });
});
afterEach(() => page.close(context));

const CODE = "const a = 'b';";
const color = (name: string) => `var(--semantic-color-text-code-${name})`;
/** The line as a page too slow for Shiki's half a second has it: its first word, and the rest in one colour. */
const CUT: HighlightedLines = [
	[
		{ content: "const", color: color("keyword") },
		{ content: " a = 'b';", color: color("variable") },
	],
];

/** Pi's own block of code, coloured `lines`. */
function Code({ lines }: { readonly lines: HighlightedLines }) {
	const [highlighter] = useState(() => ({
		highlight: async () => lines,
		draft: async () => lines,
		peek: () => undefined,
	}));
	const [box, setBox] = useState<HTMLElement | null>(null);
	const block = box?.querySelector("[data-code-snippet]");
	return (
		<div data-transcript-markdown="" ref={setBox}>
			<CodeBlock code={CODE} highlighter={highlighter} language="javascript" open={false} />
			{block ? <RightColors block={block} code={CODE} language="javascript" /> : null}
		</div>
	);
}

const drawnOver = () =>
	[...highlights].flatMap(([name, ranges]) => [...ranges].map((range) => `${name.slice(15)}:${range}`)).sort();

it("draws over what a slow page left out, leaves the page's text alone, and takes it back", async () => {
	page.render(<Code lines={CUT} />);
	await waitFor(() => assert.deepEqual(drawnOver(), ["punctuation:;", "punctuation:=", "string:'b'"]));
	assert.equal(document.querySelector("code")?.textContent, CODE);
	assert.equal(document.querySelectorAll("code span span").length, 2, "Pi's own pieces");
	page.render(<p>gone</p>);
	await page.screen.findByText("gone");
	assert.equal(highlights.size, 0);
	assert.deepEqual(page.errors, []);
});

it("puts one Wrap lines beside Pi's Copy, which leaves the caret where it is", async () => {
	page.render(
		<>
			<input aria-label="field" />
			<Code lines={CUT} />
		</>,
	);
	const wrap = await page.screen.findByRole("button", { name: "Wrap lines" });
	const field = page.screen.getByLabelText("field");
	await page.user.click(field);
	await page.user.click(wrap);
	assert.equal(document.querySelectorAll("[data-code-snippet][data-quangthai-wrapped]").length, 1);
	assert.ok(document.activeElement === field, "the field keeps the focus");
	assert.deepEqual(page.errors, []);
});

it("tells a failure in a sentence once its notice comes, and leaves with it", async () => {
	const notice = (
		<div data-transcript-scroller="">
			<div data-row-key="1">
				<div data-notice="negative">
					<span>The answer failed</span>
					<div data-open="">429 {JSON.stringify({ error: { message: "Too many requests" } })}</div>
				</div>
			</div>
		</div>
	);
	page.render(<p>first</p>);
	await page.screen.findByText("first");
	page.render(notice);
	await page.user.click(await page.screen.findByRole("button", { name: "Show details" }));
	await page.screen.findByRole("button", { name: "Hide details" });
	page.render(<p>gone</p>);
	await page.screen.findByText("gone");
	assert.equal(document.querySelectorAll("[data-quangthai-explanation]").length, 0);
	assert.deepEqual(page.errors, []);
});
