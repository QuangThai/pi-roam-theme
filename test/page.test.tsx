// The theme's parts on the page as Pi runs them, under React's StrictMode (Pi Roam's page stand-ins): every mount is
// replayed, so an effect that doesn't clean up, or a write during render, fails here.

import assert from "node:assert/strict";
import { afterEach, beforeEach, it } from "node:test";
import { CodeBlock } from "@earendil-works/elanor-markdown/react";
import { type HighlightedLines, IconButton, Message } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import { Project } from "@earendil-works/pi-roam/v1/coding";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { MyPreferences } from "@earendil-works/pi-roam/v1/preferences";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { CloseIcon, EditIcon, MoveDialog } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { RightColors } from "../conversation/code-colors.tsx";
import { CODE_COLORS } from "../conversation/code-repairs.ts";
import { ComposerHere } from "../conversation/composers.tsx";
import { moveThumbnail, PictureNavigation } from "../conversation/picture-navigation.tsx";
import { codingTimes, in24, thingsTimes } from "../page/day-clock.ts";
import { watchFor } from "../page/watch.ts";
import { tryPalette } from "../palettes/palette-hold.ts";
import { PaletteSection } from "../palettes/palette-section.tsx";
import { PALETTE_IDS, PALETTES } from "../palettes/seeds.ts";
import { closeFromKey } from "../panes/tab-close.ts";
import { wheelAcross } from "../panes/tab-in-view.ts";
import { TableGrid } from "../panes/table-viewer.tsx";
import { ChatPicker, GlassPicker } from "../settings/appearance-settings.tsx";
import { TextSizePicker } from "../settings/code-type-settings.tsx";
import { useFailed } from "../sidebar/failed-sessions.ts";
import theme from "../web.tsx";

const pi = ids.workspace("pi");
const [school, notes, lesson] = [ids.workspace("school"), ids.workspace("notes"), ids.workspace("lesson")];
let page: PageStandIns;
/** What jsdom has not: the page's custom highlights. */
let highlights: Map<string, Set<Range>>;

beforeEach(async () => {
	page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				children: [
					{
						workspace: school,
						kind: Project.name,
						name: "School",
						children: [{ workspace: lesson, kind: ids.kind("pi.sessions.session"), name: "Lesson" }],
					},
					{ workspace: notes, kind: Project.name, name: "Notes" },
					...[1, 2, 3, 4].map((n) => ({
						workspace: ids.workspace(`extra${n}`),
						kind: Project.name,
						name: n === 4 ? "Hà Nội" : `Extra ${n}`,
					})),
				],
			},
			workspaceKinds: [Project],
			builtIns: ["things", "chrome", "coding", "transcript", "mentions", "preferences", "sessions", "files"],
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

it("clears model filters before dismissing and exposes just one selected model", async () => {
	function Picker() {
		const [query, filter] = useState("");
		const rows = Array.from({ length: 12 }, (_, i) => String(i)).map((id) => (
			<div key={id} tabIndex={-1} role="option" aria-selected={id === "8"} data-providers-model={id}>
				Model {id}
				<span>Provider</span>
			</div>
		));
		return (
			<div data-providers-models="">
				<div>
					<input
						data-providers-search=""
						aria-label="Model search"
						value={query}
						onChange={(e) => filter(e.currentTarget.value)}
					/>
				</div>
				<div role="listbox" aria-label="Models">
					{query ? (
						rows.slice(0, query === "z" ? 0 : 2)
					) : (
						<div data-providers-group="">
							<div>Provider</div>
							{rows}
						</div>
					)}
				</div>
			</div>
		);
	}
	page.render(<Picker />);
	const field = (await page.screen.findByLabelText("Model search")) as HTMLInputElement;
	const box = await page.screen.findByRole("listbox", { name: "Models" });
	await waitFor(() => assert.equal(box.querySelectorAll("[data-quangthai-recent]").length, 1));
	assert.equal(box.querySelectorAll('[aria-selected="true"]').length, 1);
	await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
	box.scrollTop = 260;
	await page.user.type(field, "a");
	const clear = await page.screen.findByRole("button", { name: "Clear search" });
	await waitFor(() => assert.equal(document.querySelector("[data-quangthai-model-search] output")?.textContent, "2"));
	box.scrollTop = 0;
	await page.user.click(clear);
	assert.equal(field.value, "");
	assert.equal(document.activeElement, field);
	assert.equal(box.scrollTop, 260);
	assert.equal(box.querySelectorAll("[role=option]").length, 12);
	await page.user.keyboard("{Control>}a{/Control}z");
	assert.equal(document.querySelector("[data-quangthai-model-search] output")?.textContent, "0");
	await page.user.keyboard("{Escape}");
	assert.equal(field.value, "");
	assert.equal(document.activeElement, field);
	assert.equal(page.screen.queryByRole("button", { name: "Clear search" }), null);
	assert.equal(
		field.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
		true,
	);
});

it("refreshes the shared selector after subscriptions change and reports moved subtrees once", async () => {
	const box = document.createElement("div");
	const child = document.createElement("span");
	child.dataset.benchChild = "";
	box.append(child);
	let first = 0;
	let second = 0;
	const stop = watchFor("[data-bench-child]", () => first++);
	document.body.append(box);
	await Promise.resolve();
	assert.equal(first, 1);
	const other = watchFor("[data-bench-parent]", () => second++);
	try {
		box.dataset.benchParent = "";
		box.remove();
		document.body.append(box);
		await Promise.resolve();
		assert.deepEqual([first, second], [2, 1]);
		stop();
		child.textContent = "typing";
		await Promise.resolve();
		assert.equal(second, 1);
		box.remove();
		await Promise.resolve();
		assert.deepEqual([first, second], [2, 2]);
	} finally {
		stop();
		other();
		box.remove();
	}
});

it("keeps the same pasted preview through typing and upload completion", async (t) => {
	let made = 0;
	const revoked: string[] = [];
	const original = globalThis.URL;
	globalThis.URL = class extends original {
		static override createObjectURL(value: Blob | MediaSource) {
			if (!("type" in value) || value.type !== "image/png") return original.createObjectURL(value);
			return `blob:preview-${++made}`;
		}
		static override revokeObjectURL(url: string) {
			if (!url.startsWith("blob:preview-")) return original.revokeObjectURL(url);
			revoked.push(url);
		}
	};
	t.after(() => {
		globalThis.URL = original;
	});
	page.render(
		<div data-attach-drop="">
			<div data-composer="">
				<div data-message="" />
				<button type="button" data-composer-send="">
					Send
				</button>
			</div>
			<div data-attach-drop="" data-other-chat="" />
		</div>,
	);
	await waitFor(() => assert.ok(document.querySelector("[data-message]")));
	const field = document.querySelector("[data-message]") as HTMLElement;
	const paste = new Event("paste", { bubbles: true });
	const file = { name: "image.png", type: "image/png" };
	Object.defineProperty(paste, "clipboardData", { value: { files: [file, { ...file }] } });
	field.dispatchEvent(paste);
	const pending =
		'<span data-chip-id="pending"><span data-chip-kind="upload"><i></i><i></i><i></i><span>image.png</span></span></span>';
	field.innerHTML = pending + pending.replace("pending", "second");
	const picture = () => document.querySelector<HTMLImageElement>("[data-quangthai-attached] img");
	await waitFor(() => assert.ok(document.querySelector('[data-preview-for="second"] img[src]')));
	const image = picture();
	const count = made;
	field.append("describe this");
	field.firstElementChild!.outerHTML =
		'<span data-chip-id="done"><span data-file-chip="place">Upload</span><span data-file-chip="name">image.png</span></span>';
	await waitFor(() => assert.equal(picture()?.parentElement?.dataset.previewFor, "done"));
	assert.ok(picture() === image);
	assert.equal(made, count);
	const composer = field.closest("[data-composer]") as HTMLElement;
	const reserved = () => composer.hasAttribute("data-quangthai-sending-picture");
	field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, shiftKey: true }));
	assert.equal(reserved(), false);
	const pressSend = () =>
		field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", bubbles: true }));
	field.setAttribute("data-popup-open", "");
	pressSend();
	assert.equal(reserved(), false);
	field.removeAttribute("data-popup-open");
	pressSend();
	assert.equal(reserved(), true);
	const previous = document.createElement("article");
	previous.dataset.transcriptUser = "own";
	composer.before(previous);
	await Promise.resolve();
	assert.equal(reserved(), false);
	composer.querySelector<HTMLButtonElement>("[data-composer-send]")?.click();
	assert.equal(reserved(), true);
	field.replaceChildren();
	const row = document.createElement("article");
	row.dataset.transcriptUser = "own";
	document.querySelector("[data-other-chat]")?.append(row);
	await Promise.resolve();
	assert.ok(!picture());
	assert.equal(reserved(), true);
	composer.before(row);
	await Promise.resolve();
	assert.equal(reserved(), false);
	assert.equal(revoked.length, made);
});

it("keeps image previews and pending sends independent across panes", async () => {
	page.render(
		<div>
			{["left", "right"].map((side) => (
				<div data-attach-drop="" key={side}>
					<div data-composer={side}>
						<div data-message="" />
						<button type="button" data-composer-send="">
							Send
						</button>
					</div>
				</div>
			))}
		</div>,
	);
	await waitFor(() => assert.ok(document.querySelector('[data-composer="right"]')));
	const attach = (side: string) => {
		const composer = document.querySelector(`[data-composer="${side}"]`)!;
		const field = composer.querySelector("[data-message]")!;
		const paste = new Event("paste", { bubbles: true });
		const file = Object.assign(new Blob(["image"], { type: "image/png" }), { name: "image.png" });
		Object.defineProperty(paste, "clipboardData", { value: { files: [file] } });
		field.dispatchEvent(paste);
		field.innerHTML = `<span data-chip-id="${side}"><span data-file-chip="place">Upload</span><span data-file-chip="name">image.png</span></span>`;
		return {
			field,
			preview: () => composer.querySelector("[data-quangthai-attached] img"),
			send: () => composer.querySelector<HTMLButtonElement>("[data-composer-send]")!.click(),
			reserved: () => composer.hasAttribute("data-quangthai-sending-picture"),
		};
	};
	const left = attach("left");
	const right = attach("right");
	await waitFor(() => assert.ok(left.preview() && right.preview()));
	const image = right.preview();
	left.send();
	right.send();
	left.field.replaceChildren();
	await Promise.resolve();
	assert.equal(left.preview(), null);
	assert.equal(right.preview(), image);
	assert.ok(left.reserved() && right.reserved());
	const row = document.createElement("article");
	row.dataset.transcriptUser = "own";
	left.field.closest("[data-attach-drop]")!.append(row);
	await Promise.resolve();
	assert.ok(!left.reserved() && right.reserved());
});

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
	const sheets = () =>
		document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules].map((rule) => rule.cssText)).join("\n");
	assert.doesNotMatch(sheets(), /quangthai-code-/);
	page.render(<Code lines={CUT} />);
	await waitFor(() => assert.deepEqual(drawnOver(), ["punctuation:;", "punctuation:=", "string:'b'"]));
	for (const name of CODE_COLORS) assert.ok(sheets().includes(`::highlight(quangthai-code-${name})`), name);
	assert.equal(document.querySelector("code")?.textContent, CODE);
	assert.equal(document.querySelectorAll("code span span").length, 2, "Pi's own pieces");
	page.render(
		<>
			<Code lines={CUT} />
			<Code lines={CUT} />
		</>,
	);
	await waitFor(() => assert.equal(drawnOver().length, 6));
	assert.equal(sheets().split("code::highlight(quangthai-code-string)").length - 1, 1);
	page.render(<Code lines={CUT} />);
	await waitFor(() => assert.equal(drawnOver().length, 3));
	assert.match(sheets(), /quangthai-code-string/);
	page.render(<p>gone</p>);
	await page.screen.findByText("gone");
	assert.equal(highlights.size, 0);
	assert.doesNotMatch(sheets(), /quangthai-code-/);
	assert.deepEqual(page.errors, []);
});

it("repairs adjacent tokens across split spans and within the last span", async () => {
	const lines = [
		[
			{ content: "const", color: color("keyword") },
			{ content: " a = '", color: color("variable") },
			{ content: "b", color: color("keyword") },
			{ content: "';", color: color("variable") },
		],
	];
	page.render(<Code lines={lines} />);
	await waitFor(() => assert.deepEqual(drawnOver(), ["punctuation:;", "punctuation:=", "string:'b'"]));
	assert.equal(document.querySelector("code")?.textContent, CODE);
});

it("repairs late tokens and drops obsolete ranges when lines move or change", async () => {
	const block = document.createElement("div");
	const code = document.createElement("code");
	block.append(code);
	const lines = ["// before", CODE, "// after", "// end"];
	const rows = lines.map((text) => {
		const row = document.createElement("span");
		row.textContent = text;
		code.append(row);
		return row;
	});
	page.render(<RightColors block={block} code={lines.join("\n")} language="javascript" />);
	const line = rows[1]!;
	const pieces = CUT[0]!.map(({ content, color }) => {
		const piece = document.createElement("span");
		piece.style.color = color ?? "";
		piece.textContent = content;
		return piece;
	});
	const expected = ["punctuation:;", "punctuation:=", "string:'b'"];
	line.replaceChildren(...pieces);
	await waitFor(() => assert.deepEqual(drawnOver(), expected));
	// A second line can arrive while the first still needs its repairs.
	const late = document.createElement("span");
	late.textContent = lines[2]!;
	rows[2]!.replaceChildren(late);
	await waitFor(() => assert.deepEqual(drawnOver(), ["comment:// after", ...expected]));
	late.style.color = color("comment");
	await waitFor(() => assert.deepEqual(drawnOver(), expected));
	code.prepend(line);
	await waitFor(() => assert.equal(highlights.size, 0));
	rows[0]!.after(line);
	await waitFor(() => assert.deepEqual(drawnOver(), expected));
	const tail = pieces[1]!.firstChild!;
	const text = tail.nodeValue;
	tail.nodeValue = " changed";
	await waitFor(() => assert.equal(highlights.size, 0));
	tail.nodeValue = text;
	await waitFor(() => assert.deepEqual(drawnOver(), expected));
	line.remove();
	await waitFor(() => assert.equal(highlights.size, 0));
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

it("restores only the wrapped snippet after rebuilding a row with a missing Copy control", async () => {
	const row = (
		<div data-row-key="wrap-restore">
			<Code lines={CUT} />
			<div data-transcript-markdown="">
				<div data-code-snippet="" />
			</div>
			<Code lines={CUT} />
		</div>
	);
	page.render(row);
	const buttons = () => page.screen.getAllByRole("button", { name: "Wrap lines" });
	await waitFor(() => assert.equal(buttons().length, 2));
	await page.user.click(buttons()[1]!);
	page.render(<p>away</p>);
	await page.screen.findByText("away");
	page.render(row);
	await waitFor(() =>
		assert.deepEqual(
			buttons().map((b) => b.getAttribute("aria-pressed")),
			["false", "true"],
		),
	);
	await page.user.click(buttons()[1]!);
	assert.equal(document.querySelectorAll("[data-quangthai-wrapped]").length, 0);
});

it("keeps the code line under the pinned toolbar while toggling wrap", async () => {
	page.render(
		<div data-transcript-scroller="">
			<div data-row-key="sticky-example">
				<Code lines={CUT} />
			</div>
		</div>,
	);
	const wrap = await page.screen.findByRole("button", { name: "Wrap lines" });
	const block = wrap.closest<HTMLElement>("[data-code-snippet]");
	const list = block?.closest<HTMLElement>("[data-transcript-scroller]");
	assert.ok(block && list);
	list.scrollTop = 600;
	block.getBoundingClientRect = () => new window.DOMRect(0, -450, 360, 1800);
	const original = Object.getOwnPropertyDescriptor(window.Range.prototype, "getBoundingClientRect");
	const caret = Object.getOwnPropertyDescriptor(document, "caretPositionFromPoint");
	try {
		Object.defineProperty(document, "caretPositionFromPoint", {
			configurable: true,
			value: () => ({ offsetNode: document.createTreeWalker(block, NodeFilter.SHOW_TEXT).nextNode(), offset: 0 }),
		});
		Object.defineProperty(window.Range.prototype, "getBoundingClientRect", {
			configurable: true,
			value: () =>
				new window.DOMRect(
					20,
					(block.hasAttribute("data-quangthai-wrapped") ? 900 : 600) - list.scrollTop + 44,
					0,
					20,
				),
		});
		await page.user.click(wrap);
		assert.deepEqual(page.errors, []);
		assert.ok(block.hasAttribute("data-quangthai-wrapped"));
		assert.equal(list.scrollTop, 900);
		await page.user.click(wrap);
		assert.equal(list.scrollTop, 600);
		assert.deepEqual(page.errors, []);
	} finally {
		if (original) Object.defineProperty(window.Range.prototype, "getBoundingClientRect", original);
		else Reflect.deleteProperty(window.Range.prototype, "getBoundingClientRect");
		if (caret) Object.defineProperty(document, "caretPositionFromPoint", caret);
		else Reflect.deleteProperty(document, "caretPositionFromPoint");
	}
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
	const hide = await page.screen.findByRole("button", { name: "Hide details" });
	const raw = document.getElementById(hide.getAttribute("aria-controls") ?? "");
	assert.ok(raw?.textContent?.includes("Too many requests"));
	assert.equal(raw?.tabIndex, 0);
	const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
	const copied: string[] = [];
	try {
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: {
				writeText: async (text: string) => {
					if (copied.length) throw Error("denied");
					copied.push(text);
				},
			},
		});
		const copy = page.screen.getByRole("button", { name: "Copy details" });
		await page.user.click(copy);
		await page.screen.findByText("Copied");
		assert.deepEqual(copied, ['429 {"error":{"message":"Too many requests"}}']);
		await page.user.click(copy);
		await page.screen.findByText(/Couldn’t copy/);
	} finally {
		if (original) Object.defineProperty(navigator, "clipboard", original);
		else Reflect.deleteProperty(navigator, "clipboard");
	}
	await page.user.click(hide);
	await waitFor(() => assert.equal(raw?.hidden, true));
	page.render(<p>gone</p>);
	await page.screen.findByText("gone");
	assert.equal(document.querySelectorAll("[data-quangthai-explanation]").length, 0);
	assert.deepEqual(page.errors, []);
});

/** A sidebar row as Pi draws it: its link, and its mark in its status box. */
function Row({ id, mark, active }: { readonly id: string; readonly mark?: string; readonly active?: boolean }) {
	return (
		<div>
			<a data-active={active ? "" : undefined} data-coding-row={id} href="/">
				{id}
			</a>
			<span data-coding-status="">{mark === undefined ? null : <span data-session-mark={mark} />}</span>
		</div>
	);
}

function Rail({ last, open }: { readonly last: string; readonly open?: string }) {
	const { pinned, sessions, projects } = useFailed();
	return (
		<>
			<output>{`${pinned} ${sessions} ${projects}`}</output>
			<div data-coding-pinned="">
				<li data-coding-pinned-item="p">
					<Row id="p" mark="failed" />
				</li>
			</div>
			<div data-coding-places="">
				<div data-coding-level="">
					<ul>
						<li data-coding-item-of="session">
							<Row active={open === "a"} id="a" mark="failed" />
						</li>
						<li data-coding-item-of="session">
							<Row id="b" mark={last} />
						</li>
						<li data-coding-item-of="place">
							<div>
								<button aria-expanded="false" data-coding-fold="" type="button" />
								<a data-coding-row="project" href="/">
									project
								</a>
								<span data-coding-status="">
									<span data-quangthai-failed-sessions="c p" data-quangthai-place-status="">
										<span data-session-mark="working" />
									</span>
								</span>
							</div>
						</li>
					</ul>
				</div>
			</div>
		</>
	);
}

it("counts the failed sessions each group hides: a mark that turns, a folded project's, none twice nor in sight", async () => {
	page.render(<Rail last="working" />);
	await page.screen.findByText("1 1 1");
	page.render(<Rail last="failed" />);
	await page.screen.findByText("1 2 1");
	page.render(<Rail last="failed" open="a" />);
	await page.screen.findByText("1 1 1");
	assert.deepEqual(page.errors, []);
});

it("says a Slack thread's name in a sentence of Pi's, and a request to an agent in one, its words a press away", async () => {
	const name = "slack-1798084836-049499";
	const asked =
		"Someone mentions you again in the Slack thread 1798084836.049499 of #dev. It gets a subagent of its own.";
	page.render(
		<>
			<span>
				Messaged <bdi>{name}</bdi>
			</span>
			<button aria-label={`Archive ${name}`} type="button" />
			<div data-transcript-user="plugin">
				<p>{asked}</p>
			</div>
		</>,
	);
	await page.screen.findByRole("button", { name: /^Archive Slack · Dec \d+ \d\d:\d\d$/ });
	assert.match(document.querySelector("bdi")?.getAttribute("data-quangthai-name") ?? "", /^Slack · Dec/);
	const raw = page.screen.getByText(asked);
	assert.ok(raw.hasAttribute("data-quangthai-slack-raw"));
	await page.user.click(page.screen.getByRole("button", { name: "Show details" }));
	assert.ok(!raw.hasAttribute("data-quangthai-slack-raw"));
	assert.deepEqual(page.errors, []);
});

it("keeps Slack labels readable as cards, menus and tooltips appear and leave", async () => {
	const name = "slack-1798084836-049499";
	page.render(<div data-testid="labels" />);
	const host = await page.screen.findByTestId("labels");
	for (const markup of [
		`<bdi>${name}</bdi>`,
		`<div data-subagent-card="${name}"><button>${name}</button></div>`,
		`<div data-subagents-row="${name}"><span>${name}</span></div>`,
		`<div data-pane-pick><span>${name}</span></div>`,
		`<div data-command-menu><div role="option"><span>${name}</span></div></div>`,
		`<div role="presentation"><span data-side="top">${name}</span></div>`,
	]) {
		host.innerHTML = markup;
		const label = page.screen.getByText(name);
		await waitFor(() => assert.match(label.getAttribute("data-quangthai-name") ?? "", /^Slack ·/));
		assert.equal(label.textContent, name);
	}
	assert.deepEqual(page.errors, []);
});

it("shares Slack headers only among sibling paragraphs and reads new paragraphs on arrival", async () => {
	const message = (more: boolean) => (
		<>
			<div data-transcript-user="plugin">
				<p>{"[Slack #dev, thread 1798084836.049499: 2 messages of the thread]\nAnn (<@UA1>): hi"}</p>
				{more && <p>{"Pat (<@UB2>): next"}</p>}
				<p>
					<span>chip</span>
				</p>
			</div>
			<div data-transcript-user="plugin">
				<p>Ordinary message</p>
				<p>{"Pat (<@UB2>): unchanged"}</p>
			</div>
			<div data-transcript-user="own">
				<p>{"[Slack #dev, thread 1798084836.049499: 1 message of the thread]"}</p>
			</div>
		</>
	);
	const shown = () => document.querySelectorAll("[data-quangthai-slack]");
	page.render(message(false));
	await waitFor(() => assert.equal(shown().length, 1));
	assert.match(shown()[0]?.textContent ?? "", /#dev.*Ann: hi/);
	page.render(message(true));
	await waitFor(() => assert.equal(shown().length, 2));
	assert.equal(shown()[1]?.textContent, "Pat: next");
	assert.equal(document.querySelectorAll("[data-quangthai-slack-raw]").length, 2);
	assert.deepEqual(page.errors, []);
});

it("reports empty Slack filters, updates live matches and leaves Archived independent", async () => {
	page.render(
		<div>
			<input data-subagents-filter="" placeholder="Filter by name" />
			<div data-subagents-rows="">
				<div data-subagents-group="done">
					<div data-subagents-row="slack-1798084836-049499" />
					<div data-subagents-row="Reviewer" />
				</div>
				<div data-subagents-archived="">
					<div data-subagents-row="Old" />
				</div>
			</div>
		</div>,
	);
	const field = await page.screen.findByRole("searchbox");
	const group = document.querySelector("[data-subagents-group]");
	assert.ok(group);
	await page.user.type(field, "dec");
	assert.equal(group.firstElementChild?.hasAttribute("data-quangthai-out"), false);
	assert.equal(group.lastElementChild?.hasAttribute("data-quangthai-out"), true);
	await page.user.clear(field);
	await page.user.type(field, "Tester");
	const status = page.screen.getByText(/No matching subagents/);
	assert.equal(status.tagName, "OUTPUT");
	assert.ok(group.hasAttribute("data-quangthai-out"));
	assert.equal(document.querySelector('[data-subagents-row="Old"]')?.hasAttribute("data-quangthai-out"), false);
	const row = document.createElement("div");
	row.dataset.subagentsRow = "Tester";
	group.append(row);
	await waitFor(() => assert.equal(status.textContent, ""));
	row.remove();
	await waitFor(() => assert.ok(group.hasAttribute("data-quangthai-out")));
	await page.user.keyboard("{Escape}");
	assert.equal(status.textContent, "");
	assert.equal(document.querySelector("[data-quangthai-out]"), null);
	assert.deepEqual(page.errors, []);
});

it("opens a terminal of the list and a file by Enter and Space, and leaves alone the × in a row and a key Pi answers", async () => {
	const shown: string[] = [];
	const row = (name: string, answers = false, file = false) => (
		<div
			aria-label={name}
			data-terminals-item={file ? undefined : name}
			onClick={() => shown.push(name)}
			onKeyDown={(event) => answers && event.preventDefault()}
			role="treeitem"
			tabIndex={-1}
		>
			<button aria-label={`Kill ${name}`} onClick={(event) => event.stopPropagation()} type="button" />
		</div>
	);
	page.render(
		<>
			<div role="tree">
				{row("one")}
				{row("two", true)}
			</div>
			<div data-files-rows="">{row("file", false, true)}</div>
		</>,
	);
	(await page.screen.findByRole("treeitem", { name: "one" })).focus();
	await page.user.keyboard("{Enter}");
	await page.user.keyboard(" ");
	assert.deepEqual(shown, ["one", "one"]);
	await page.user.keyboard("{Control>}{Enter}{/Control}");
	page.screen.getByRole("button", { name: "Kill one" }).focus();
	await page.user.keyboard("{Enter}");
	page.screen.getByRole("treeitem", { name: "two" }).focus();
	await page.user.keyboard("{Enter}");
	assert.deepEqual(shown, ["one", "one"]);
	page.screen.getByRole("treeitem", { name: "file" }).focus();
	await page.user.keyboard("{Enter}");
	await page.user.keyboard(" ");
	assert.deepEqual(shown, ["one", "one", "file", "file"]);
	assert.deepEqual(page.errors, []);
});

it("offers Wrap lines at the foot of a file read as text alone, and leaves Pi's text as it was once pressed again", async () => {
	const file = (status: string) => (
		<div data-files-file="/a.js">
			<div data-files-shown="pi.files.text" data-files-status={status}>
				<div>
					<div data-files-numbered="">
						<pre data-files-gutter="">1</pre>
						<pre data-files-text="">{CODE}</pre>
					</div>
				</div>
			</div>
			<div data-files-foot="">
				<button data-files-download="" type="button">
					Download
				</button>
			</div>
		</div>
	);
	page.render(file("loading"));
	await waitFor(() => assert.ok(document.querySelector("[data-quangthai-wrap-file]")));
	assert.equal(page.screen.queryByRole("button", { name: "Wrap lines" }), null);
	page.render(file("shown"));
	const button = await page.screen.findByRole("button", { name: "Wrap lines" });
	const text = document.querySelector("[data-files-numbered]");
	const before = text?.outerHTML;
	await page.user.click(button);
	assert.equal(button.getAttribute("aria-pressed"), "true");
	assert.ok(text?.hasAttribute("data-quangthai-wrapped"));
	await page.user.click(button);
	assert.equal(text?.outerHTML.replace(' style=""', ""), before);
	const download = page.screen.getByRole("button", { name: "Download" });
	const footer = download.parentElement;
	download.remove();
	await waitFor(() => assert.equal(footer?.querySelector("[data-quangthai-wrap-file]"), null));
	footer?.append(download);
	await page.screen.findByRole("button", { name: "Wrap lines" });
	assert.equal(footer?.querySelectorAll("[data-quangthai-wrap-file]").length, 1);
	page.render(<p>gone</p>);
	await page.screen.findByText("gone");
	assert.deepEqual(page.errors, []);
});

it("says a sidebar's row whole beside it where its name is cut, and no longer once it is pressed", async () => {
	page.render(
		<nav data-coding-sidebar="">
			{["cut", "whole"].map((name) => (
				<a href="#here" key={name}>
					<span data-coding-row-name="">A session of a {name} name</span>
				</a>
			))}
		</nav>,
	);
	const whole = await page.screen.findByText("A session of a whole name");
	const cut = page.screen.getByText("A session of a cut name");
	Object.defineProperty(cut, "scrollWidth", { value: 300 });
	const said = () => document.querySelector("[data-quangthai-whole-name]");
	await page.user.hover(whole);
	await page.user.hover(cut);
	await waitFor(() => assert.equal(said()?.textContent, "A session of a cut name"), { timeout: 3000 });
	cut.textContent = "Renamed while reading";
	await waitFor(() => assert.equal(said()?.textContent, "Renamed while reading"));
	await page.user.click(cut);
	await waitFor(() => assert.ok(said() === null));
	assert.deepEqual(page.errors, []);
});

it("says what a +'s dot is about over the first thing not open, and nothing where there is none", async () => {
	const menu = (things: readonly string[]) => (
		<div data-coding-add-menu="">
			<p>Files</p>
			{things.map((thing) => (
				<p data-coding-add-thing={thing} key={thing}>
					{thing}
				</p>
			))}
		</div>
	);
	const rows = () => [...document.querySelectorAll("[data-coding-add-menu] > *")].map((row) => row.textContent);
	page.render(menu(["Board", "Plan"]));
	await waitFor(() => assert.deepEqual(rows(), ["Files", "In this session, not open", "Board", "Plan"]));
	page.render(menu(["Plan"]));
	await waitFor(() => assert.deepEqual(rows(), ["Files", "In this session, not open", "Plan"]));
	page.render(menu([]));
	await waitFor(() => assert.deepEqual(rows(), ["Files"]));
	assert.deepEqual(page.errors, []);
});

it("lists the five newest unopened things and keeps the rest behind one reversible action", async () => {
	const menu = (ids: readonly number[]) => (
		<div data-coding-add-menu="">
			<button type="button" data-coding-add-item="files">
				Files
			</button>
			{ids.map((id) => (
				<button type="button" data-coding-add-thing={`00000000-000${id}-7000-8000-000000000000`} key={id}>
					{id}
				</button>
			))}
			<button type="button" data-coding-add-new="">
				New thing
			</button>
		</div>
	);
	const visible = () =>
		[...document.querySelectorAll("[data-coding-add-thing]:not([data-quangthai-older-thing])")].map(
			(el) => el.textContent,
		);
	const more = () => document.querySelector<HTMLButtonElement>("[data-quangthai-more-things]");
	page.render(menu([3, 1, 4, 5, 2]));
	await waitFor(() => assert.deepEqual(visible(), ["5", "4", "3", "2", "1"]));
	assert.equal(more(), null);
	page.render(menu([3, 1, 4, 5, 2, 6, 7]));
	await waitFor(() => assert.deepEqual(visible(), ["7", "6", "5", "4", "3"]));
	const button = more();
	assert.ok(button);
	assert.equal(button.textContent, "Show 2 more");
	assert.ok(button.nextElementSibling?.hasAttribute("data-coding-add-new"));
	await page.user.click(button);
	assert.equal(button.getAttribute("aria-expanded"), "true");
	assert.deepEqual(visible(), ["7", "6", "5", "4", "3", "2", "1"]);
	await page.user.click(button);
	assert.equal(visible().length, 5);
	page.render(menu([3, 1, 4, 5, 2]));
	await waitFor(() => assert.equal(more(), null));
	assert.deepEqual(visible(), ["5", "4", "3", "2", "1"]);
	assert.deepEqual(page.errors, []);
});

it("leads home from a page that is not available, not from a pane that is", async () => {
	const notice = (
		<div data-things-not-available="">
			<div />
			<div>
				<h2>Not available</h2>
			</div>
		</div>
	);
	page.render(<div data-frame="unavailable">{notice}</div>);
	const link = await page.screen.findByRole("link", { name: "Go to the home page" });
	assert.equal(link.getAttribute("href"), "/");
	page.render(<main data-frame="shown">{notice}</main>);
	await waitFor(() => assert.ok(page.screen.queryByRole("link") === null));
	assert.deepEqual(page.errors, []);
});

it('says once what a row of the "@" list would say at both its ends', async () => {
	const list = (hint: string) => (
		<div data-suggestions="">
			<div data-suggestion="Board">
				<span>Board</span>
				<span>{hint}</span>
			</div>
		</div>
	);
	const twice = () => document.querySelector("[data-quangthai-twice]") !== null;
	page.render(list("Board"));
	await waitFor(() => assert.ok(twice()));
	page.render(list("In Mono"));
	await waitFor(() => assert.ok(!twice()));
	assert.deepEqual(page.errors, []);
});

it("slides a row of palettes under the wheel, and gives the wheel back at its end", async () => {
	page.render(<PaletteSection />);
	const row = (await page.screen.findByText("Dark mode")).closest("fieldset")?.querySelector("div") as HTMLElement;
	Object.defineProperties(row, { scrollWidth: { value: 1000 }, clientWidth: { value: 400 } });
	const wheel = (init: WheelEventInit) => {
		const event = new WheelEvent("wheel", { bubbles: true, cancelable: true, ...init });
		row.dispatchEvent(event);
		return event.defaultPrevented;
	};
	assert.equal(wheel({ deltaY: -100 }), false, "at its start");
	assert.equal(wheel({ deltaX: 100 }), false, "a sideways swipe is the browser's");
	assert.equal(wheel({ deltaY: 100, ctrlKey: true }), false, "zoom");
	const title = page.screen.getByText("Dark mode");
	title.dispatchEvent(new WheelEvent("wheel", { bubbles: true, clientX: 50, clientY: 50 }));
	assert.equal(wheel({ deltaY: 5000, clientX: 50, clientY: 50 }), false, "a turn that began beside it is the page's");
	assert.equal(wheel({ deltaY: 5000, clientX: 90, clientY: 50 }), false, "until it stops");
	await new Promise((done) => setTimeout(done, 300));
	assert.equal(wheel({ deltaY: 5000, clientX: 50, clientY: 50 }), false, "and the pointer moves to the row");
	await new Promise((done) => setTimeout(done, 300));
	assert.equal(wheel({ deltaY: 5000, clientX: 90, clientY: 50 }), true);
	await waitFor(() => assert.equal(row.scrollLeft, 600));
	row.dispatchEvent(new Event("scroll"));
	const last = PALETTE_IDS.at(-1) as string;
	const drawn = () => document.documentElement.getAttribute("data-quangthai-dark");
	await waitFor(() => assert.equal(drawn(), last, "the page takes the one the row comes to"));
	await waitFor(() => assert.equal((row.querySelector(`input[value="${last}"]`) as HTMLInputElement).checked, true));
	assert.equal(wheel({ deltaY: 100 }), false, "at its end");
	assert.deepEqual(page.errors, []);
});

it("puts the page and the row back when a palette can't be kept", async () => {
	page.behavior.failHolds(MyPreferences, "no room");
	page.render(<PaletteSection />);
	const row = (await page.screen.findByText("Dark mode")).closest("fieldset")?.querySelector("div") as HTMLElement;
	Object.defineProperties(row, { scrollWidth: { value: 1000 }, clientWidth: { value: 400 } });
	const radio = (id: string) => row.querySelector(`input[value="${id}"]`) as HTMLInputElement;
	await page.user.click(radio("nightowl"));
	await page.screen.findByRole("alert");
	await waitFor(() => assert.equal(radio("ink").checked, true));
	assert.equal(document.documentElement.hasAttribute("data-quangthai-dark"), false);
	await waitFor(() => assert.equal(row.scrollLeft, 0));
	assert.equal(document.activeElement, radio("ink"));
});

it("draws a card per palette, says which mode shows, and puts the palette pressed on the page's root", async () => {
	const root = document.documentElement;
	page.render(<PaletteSection />);
	const group = async (title: string) => (await page.screen.findByText(title)).closest("fieldset") as HTMLElement;
	const [light, dark] = [await group("Light mode"), await group("Dark mode")];
	const radio = (of: HTMLElement, id: string) => of.querySelector(`input[value="${id}"]`) as HTMLInputElement;
	for (const one of [light, dark]) {
		assert.equal(one.querySelectorAll('input[type="radio"]').length, PALETTE_IDS.length);
		assert.ok(radio(one, "ink").checked);
	}
	root.setAttribute("data-color-scheme", "dark");
	await waitFor(() => assert.match(dark.textContent ?? "", /^Dark mode – Active/));
	root.setAttribute("data-color-scheme", "light");
	await waitFor(() => assert.match(light.textContent ?? "", /^Light mode – Active/));
	await page.user.click(radio(dark, "ember"));
	await waitFor(() => assert.equal(root.getAttribute("data-quangthai-dark"), "ember"));
	assert.ok(radio(dark, "ember").checked);
	assert.equal(root.hasAttribute("data-quangthai-light"), false);
	assert.equal(root.getAttribute("data-color-scheme"), "light");
	await page.user.click(radio(dark, "ink"));
	await waitFor(() => assert.equal(root.hasAttribute("data-quangthai-dark"), false));
	assert.deepEqual(page.errors, []);
});

it("gives the browser's bar the colour of the page, ahead of Pi's own tags", async () => {
	const root = document.documentElement;
	const bar = () => document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.content;
	page.render(<p>Drawn</p>);
	await waitFor(() => assert.equal(bar(), "#fcfcfc"));
	root.setAttribute("data-color-scheme", "dark");
	await waitFor(() => assert.equal(bar(), "#000000"));
	const pi = document.createElement("meta");
	pi.name = "theme-color";
	pi.content = "#1b1b1b";
	document.head.prepend(pi);
	await waitFor(() => assert.equal(bar(), "#000000"));
	await waitFor(() => {
		// Again at each look: the person's own palette, when its answer comes, takes this one away.
		root.setAttribute("data-quangthai-dark", "dracula");
		assert.equal(bar(), PALETTES.dracula.dark.canvas);
	});
	root.setAttribute("data-color-scheme", "light");
	await waitFor(() => assert.equal(bar(), PALETTES.ink.light.canvas));
	root.removeAttribute("data-quangthai-dark");
	pi.remove();
});

it("shows the live cost from the footer that opened Context and returns focus there", async () => {
	let opened = 0;
	page.render(
		<>
			<div>
				<button type="button" data-figure="context" />
				<button type="button" data-figure="cost" aria-label="Other conversation" />
			</div>
			<div>
				<button type="button" data-figure="context" aria-controls="usage" aria-label="Context" />
				<button type="button" data-figure="cost" aria-label="Cost" onClick={() => opened++} />
			</div>
			<div id="usage" data-figure-detail="context" />
		</>,
	);
	const button = await page.screen.findByText("Cost");
	const cost = document.querySelector('[aria-label="Cost"]');
	assert.ok(cost);
	cost.setAttribute("aria-label", "Cost $0.18");
	await page.screen.findByText("Cost $0.18");
	button.click();
	assert.equal(opened, 1);
	const detail = document.createElement("div");
	detail.dataset.figureDetail = "cost";
	document.body.append(detail);
	detail.remove();
	await waitFor(() => assert.equal(document.activeElement?.getAttribute("aria-label"), "Context"));
});

it("prints a page read in the dark in the light colours, and takes the dark back after", async () => {
	const root = document.documentElement;
	page.render(<p>Drawn</p>);
	await page.screen.findByText("Drawn");
	for (const kept of ["dark", null]) {
		if (kept === null) root.removeAttribute("data-color-scheme");
		else root.setAttribute("data-color-scheme", kept);
		window.dispatchEvent(new Event("beforeprint"));
		assert.equal(root.getAttribute("data-color-scheme"), "light");
		window.dispatchEvent(new Event("afterprint"));
		assert.equal(root.getAttribute("data-color-scheme"), kept);
	}
});

it("keeps search headings on distinct conversations with identical titles", async () => {
	page.render(
		<div data-command-menu="">
			{["/w/a/~c/1/~entry/1", "/w/a/~c/1/~entry/2", "/w/b/~c/1/~entry/3", "/w/b/~c/2/~entry/4", "/unknown"].map(
				(href) => (
					<a data-search-hit="" href={href} key={href}>
						<span data-search-title="" title="Notes">
							Notes
						</span>
					</a>
				),
			)}
		</div>,
	);
	await waitFor(() =>
		assert.deepEqual(
			[...document.querySelectorAll("[data-search-hit]")].map((hit) => hit.hasAttribute("data-quangthai-again")),
			[false, true, false, false, false],
		),
	);
});

it("lists every place a session can move to at once, the one it is in not to be chosen", async () => {
	page.render(
		<MoveDialog
			kind={ids.kind("pi.sessions.session")}
			moving="workspace"
			onClose={() => {}}
			parent={school}
			workspace={lesson}
		/>,
	);
	await page.screen.findByText("School");
	const here = page.screen.getByRole("button", { name: /School/ });
	assert.ok(here.textContent?.includes("Current"));
	await page.screen.findByText("Notes");
	const other = page.screen.getByRole("button", { name: "Notes" });
	assert.ok(here.matches(":disabled, [aria-disabled='true']"));
	assert.equal(page.screen.queryByRole("button", { name: "Lesson" }), null);
	await page.user.click(other);
	assert.equal(other.querySelectorAll("svg").length, 2, "its icon and the check");
	const search = page.screen.getByPlaceholderText("Search projects");
	await page.user.type(search, "NỘI".normalize("NFD"));
	assert.ok(page.screen.getByRole("button", { name: "Hà Nội" }));
	await page.user.keyboard("{Escape}");
	await page.user.type(search, "notes");
	await page.user.keyboard("{ArrowDown}");
	assert.equal(document.activeElement?.textContent, "Notes");
	await page.user.keyboard("{ArrowUp}");
	assert.equal(document.activeElement, search);
	await page.user.keyboard("{Escape}");
	assert.equal(document.activeElement, search);
	assert.ok(page.screen.getByText("School"));
	await page.user.type(search, "notes");
	await page.user.keyboard("{ArrowDown}{Escape}");
	assert.equal(document.activeElement, search);
	assert.equal((search as HTMLInputElement).value, "");
	assert.ok(page.screen.getByText("School"));
	await page.user.type(search, "sCH");
	assert.equal(page.screen.queryByText("Notes"), null);
	assert.ok(page.screen.getByText("School"));
	await page.user.type(search, "xyz");
	assert.ok(page.screen.getByText("No matching projects"));
	await page.user.click(page.screen.getByRole("button", { name: "Clear search" }));
	assert.equal(document.activeElement, search);
	await page.user.keyboard("{ArrowUp}{Home}");
	const first = document.activeElement;
	assert.ok(first?.hasAttribute("data-things-move-destination"));
	await page.user.keyboard("{End}");
	assert.notEqual(document.activeElement, first);
	assert.notEqual(document.activeElement, here);
	assert.equal(page.screen.getByRole("button", { name: "Notes" }).querySelectorAll("svg").length, 1);
	assert.ok(document.querySelector("[data-things-move-confirm]")?.matches(":disabled,[aria-disabled=true]"));
	assert.deepEqual(page.errors, []);
});

it("copies a sent message's words, and gives the reader's selection back", async () => {
	const copied: string[] = [];
	Object.defineProperty(document, "execCommand", {
		configurable: true,
		value: () => {
			copied.push(document.getSelection()?.toString() ?? "");
			return true;
		},
	});
	page.render(
		<>
			<p>kept</p>
			<article data-time="" data-transcript-user="own">
				<div>
					<div id="said">
						<p>Say hi.</p>
					</div>
					<div>
						<time>10:00</time>
					</div>
				</div>
			</article>
		</>,
	);
	const copy = await page.screen.findByRole("button", { name: "Copy message" });
	document.getSelection()?.selectAllChildren(page.screen.getByText("kept"));
	copy.click();
	await page.screen.findByText("Copied");
	assert.deepEqual(copied, ["Say hi."]);
	Object.defineProperty(document, "execCommand", {
		configurable: true,
		value: () => {
			throw new Error("denied");
		},
	});
	copy.click();
	await page.screen.findByText(/Couldn’t copy/);
	assert.equal(page.screen.queryByText("Copied"), null);
	assert.equal(document.getSelection()?.toString(), "kept");
	assert.deepEqual(page.errors, []);
});

it("starts Rename in the command menu with the name there is", async () => {
	page.render(
		<div data-command-menu="">
			<button data-command-chip="page" type="button">
				Rename session
			</button>
			<input placeholder="Search…" role="combobox" aria-controls="list" aria-expanded="true" />
			<div data-command-group="" id="list">
				<div>New name for “Lesson”</div>
			</div>
		</div>,
	);
	const field = await page.screen.findByRole<HTMLInputElement>("combobox");
	await waitFor(() => assert.equal(field.value, "Lesson"));
	assert.equal(field.placeholder, "New name");
	assert.equal(field.selectionEnd, "Lesson".length);
	assert.deepEqual(page.errors, []);
});

it("says times on the clock of 24 hours", () => {
	assert.deepEqual(["9:15 PM", "12:05 AM", "12:30 PM", "9:15\u202fAM", "21:15"].map(in24), [
		"21:15",
		"00:05",
		"12:30",
		"09:15",
		"21:15",
	]);
	const evening = new Date(2026, 11, 25, 21, 5).getTime();
	const midnight = new Date(2026, 11, 25, 0, 5).getTime();
	assert.match(thingsTimes.signInsLastUsed(evening), /^Last used .*21:05$/);
	assert.match(codingTimes.inboxClosedAt(midnight), /^Closed .*00:05$/);
	assert.equal(thingsTimes.elevatedHere("Ann", null), "elevated here by Ann until taken back");
});

it("filters Files without losing ancestors, then restores all entries on Escape", async () => {
	page.render(
		<section data-files-path="/root">
			<section data-files-rows="" data-files-drop="">
				<div role="tree" aria-label="Files">
					<div role="treeitem" tabIndex={-1} aria-level={1} aria-expanded="true" data-files-entry="app">
						app
					</div>
					<div role="treeitem" tabIndex={-1} aria-level={2} data-files-entry="main.ts">
						main.ts
					</div>
					<div role="treeitem" tabIndex={-1} aria-level={1} data-files-entry="notes">
						notes
					</div>
				</div>
			</section>
		</section>,
	);
	const field = await page.screen.findByPlaceholderText("Filter files");
	await page.user.type(field, "app/MAIN");
	await page.user.keyboard("{ArrowDown}");
	assert.equal(document.activeElement?.textContent, "main.ts");
	await page.user.keyboard("{Escape}");
	assert.equal(document.activeElement, field);
	await page.user.type(field, "MAIN");
	const hidden = () => [...document.querySelectorAll("[data-quangthai-filtered]")].map((el) => el.textContent);
	assert.deepEqual(hidden(), ["notes"]);
	const notes = page.screen.getByText("notes");
	const changes: MutationRecord[] = [];
	const observer = new MutationObserver((records) => changes.push(...records));
	observer.observe(notes, { attributes: true, attributeFilter: ["data-quangthai-filtered"] });
	await page.user.type(field, "xyz");
	observer.disconnect();
	assert.equal(changes.length, 0, "a hidden row stays hidden through narrower queries");
	assert.ok(page.screen.getByText("No matches"));
	await page.user.keyboard("{Escape}");
	assert.deepEqual(hidden(), []);
	assert.deepEqual(page.errors, []);
});

it("finds literal text across syntax spans, cycles both ways and removes every range", async () => {
	page.render(
		<div data-files-file="/a.js">
			<div data-files-shown="pi.files.text" data-files-status="shown">
				<div>
					<div data-files-numbered="">
						<pre data-files-text="">
							<span>A</span>
							<span>.b </span>
							<span>a.b axb</span>
							<span>{"x".repeat(800)}</span>
						</pre>
					</div>
				</div>
			</div>
			<div data-files-foot="">
				<button data-files-download="" type="button">
					Download
				</button>
			</div>
		</div>,
	);
	const button = await page.screen.findByRole("button", { name: "Find in file" });
	const code = document.querySelector("[data-files-text]");
	const before = code?.innerHTML;
	await page.user.click(button);
	const field = page.screen.getByPlaceholderText("Find in file");
	await page.user.type(field, "a.b");
	const hasFindStyles = () =>
		document.adoptedStyleSheets.some((sheet) =>
			[...sheet.cssRules].some((rule) => rule.cssText.includes("::highlight(quangthai-file-current)")),
		);
	assert.ok(hasFindStyles());
	const active = () => [...(highlights.get("quangthai-file-current") ?? [])][0]?.toString();
	assert.equal(active(), "A.b");
	await page.user.keyboard("{Enter}");
	assert.equal(active(), "a.b");
	await page.user.keyboard("{Shift>}{Enter}{/Shift}");
	assert.equal(active(), "A.b");
	await page.user.clear(field);
	await page.user.type(field, "x");
	await page.user.keyboard("{Shift>}{Enter}{/Shift}");
	assert.ok(page.screen.getByText("801 / 801"));
	const preview = [...(highlights.get("quangthai-file-hit") ?? [])];
	assert.equal(preview.length, 500);
	assert.equal(preview.at(-1)?.endOffset, 800);
	const reader = document.querySelector<HTMLElement>("[data-files-shown]");
	assert.ok(reader);
	reader.focus();
	await page.user.keyboard("{F3}");
	assert.ok(page.screen.getByText("1 / 801"));
	await page.user.keyboard("{Shift>}{F3}{/Shift}");
	assert.ok(page.screen.getByText("801 / 801"));
	await page.user.keyboard("{Escape}");
	assert.equal(document.activeElement, reader);
	assert.equal(highlights.has("quangthai-file-hit"), false);
	await page.user.keyboard("{F3}");
	assert.ok(page.screen.getByText("1 / 801"));
	assert.equal(document.activeElement, reader);
	await page.user.keyboard("{Control>}f{/Control}");
	await page.user.keyboard("{Escape}");
	assert.equal(document.activeElement, button);
	assert.equal(highlights.has("quangthai-file-hit"), false);
	assert.equal(highlights.has("quangthai-file-current"), false);
	assert.equal(hasFindStyles(), false);
	assert.equal(code?.innerHTML, before);
	assert.deepEqual(page.errors, []);
});

it("uses only the visible file selection, remembers case and tracks replacement text", async () => {
	page.render(
		<div data-files-file="/find.ts">
			<div data-files-shown="pi.files.text" data-files-status="shown">
				<div>
					<div data-files-numbered="">
						<pre data-files-text="">
							<span>Red</span>
							{" red RED"}
						</pre>
					</div>
				</div>
			</div>
			<div data-files-foot="">
				<button data-files-download="" type="button">
					Download
				</button>
			</div>
		</div>,
	);
	const button = await page.screen.findByRole("button", { name: "Find in file" });
	const code = document.querySelector("pre");
	assert.ok(code?.firstElementChild);
	const selection = document.getSelection();
	selection?.selectAllChildren(code.firstElementChild);
	button.click();
	const field = (await page.screen.findByPlaceholderText("Find in file")) as HTMLInputElement;
	assert.equal(field.value, "Red");
	assert.ok(page.screen.getByText("1 / 3"));
	await page.user.click(page.screen.getByRole("button", { name: "Match case" }));
	assert.ok(page.screen.getByText("1 / 1"));
	assert.equal(document.activeElement, field);
	await page.user.keyboard("{Escape}");
	selection?.selectAllChildren(button);
	await page.user.click(button);
	const again = page.screen.getByPlaceholderText("Find in file") as HTMLInputElement;
	assert.equal(again.value, "Red");
	assert.equal(again.selectionEnd, 3);
	assert.equal(page.screen.getByRole("button", { name: "Match case" }).getAttribute("aria-pressed"), "true");
	const next = code.cloneNode(false) as HTMLElement;
	next.textContent = "Red RED Red";
	code.replaceWith(next);
	await page.screen.findByText("1 / 2");
	await page.user.keyboard("{Enter}{Escape}");
	await page.user.click(button);
	assert.ok(page.screen.getByText("2 / 2"));
	assert.deepEqual(page.errors, []);
});

it("jumps to the last table page, rejects an invalid page and filters across pages", async () => {
	const table = [["id"], ...Array.from({ length: 1201 }, (_, i) => [String(i + 1)])];
	page.render(<TableGrid name="large.csv" table={table} />);
	const field = await page.screen.findByRole("textbox", { name: "Page number" });
	await page.user.click(field);
	await page.user.keyboard("13{Enter}");
	assert.equal(document.querySelector("tbody")?.textContent, "1201");
	await page.user.clear(field);
	await page.user.keyboard("1e1{Enter}");
	assert.equal(document.querySelector("tbody")?.textContent, "1201");
	await page.user.clear(field);
	await page.user.keyboard("999{Enter}");
	assert.equal(document.querySelector("tbody")?.textContent, "1201");
	await page.user.type(page.screen.getByPlaceholderText("Filter rows"), "1111");
	assert.equal(document.querySelector("tbody")?.textContent, "1111");
	assert.equal(page.screen.queryByRole("textbox", { name: "Page number" }), null);
	await page.user.keyboard("{Escape}");
	assert.equal(document.querySelector("tbody")?.textContent, "1201", "Escape returns to the page before filtering");
	await page.user.click(page.screen.getByRole("button", { name: "id" }));
	assert.equal(document.querySelectorAll("tbody tr").length, 100);
	await page.user.keyboard("{Control>}f{/Control}");
	assert.equal(document.activeElement, page.screen.getByPlaceholderText("Filter rows"));
	await page.user.keyboard("nothing");
	assert.ok(page.screen.getByText("No matches"));
	assert.deepEqual(page.errors, []);
});

for (const platform of ["MacIntel", "Win32", "Linux x86_64"]) {
	it(`uses Pi's mod for file search on ${platform} and leaves other combinations alone`, async () => {
		const descriptor = Object.getOwnPropertyDescriptor(navigator, "platform");
		Object.defineProperty(navigator, "platform", { configurable: true, value: platform });
		try {
			page.render(
				<>
					{" "}
					<TextSizePicker label="Text size" description="Size" />
					<div data-files-file="/a.js">
						<div data-files-shown="pi.files.text" data-files-status="shown">
							<div>
								<div data-files-numbered="">
									<pre data-files-text="">hello</pre>
								</div>
							</div>
						</div>
						<div data-files-foot="">
							<button data-files-download="" type="button">
								Download
							</button>
						</div>
					</div>
				</>,
			);
			const button = await page.screen.findByRole("button", { name: "Find in file" });
			const apple = platform === "MacIntel";
			const hint = page.screen.getByText(/Bigger text/).textContent ?? "";
			assert.ok(hint.includes(apple ? "⌘" : "Ctrl+"), hint);
			assert.ok(hint.includes("Smaller text"), hint);
			const press = (ctrlKey: boolean, metaKey: boolean, extra: KeyboardEventInit = {}) =>
				button.dispatchEvent(
					new KeyboardEvent("keydown", {
						key: "f",
						code: "KeyF",
						ctrlKey,
						metaKey,
						bubbles: true,
						cancelable: true,
						...extra,
					}),
				);
			assert.ok(press(apple, !apple));
			assert.ok(press(true, true));
			assert.ok(press(!apple, apple, { shiftKey: true }));
			assert.ok(press(!apple, apple, { isComposing: true }));
			assert.equal(page.screen.queryByPlaceholderText("Find in file"), null);
			assert.equal(press(!apple, apple), false);
			await page.screen.findByPlaceholderText("Find in file");
			assert.deepEqual(page.errors, []);
		} finally {
			if (descriptor) Object.defineProperty(navigator, "platform", descriptor);
			else Reflect.deleteProperty(navigator, "platform");
		}
	});
}

it("keeps an existing draft, uses the matching composer and never offers another person's input", async () => {
	const focused: string[] = [];
	const pane = (id: string, who: string) => (
		<div data-attach-drop="">
			<div data-row-key="e:12">
				<article data-time="" data-transcript-user={who}>
					<div>
						<div id={id}>Original</div>
						<div>
							<time>12:00</time>
						</div>
					</div>
				</article>
			</div>
			<div data-composer="">
				<div
					data-message=""
					ref={(node) => {
						if (node)
							Object.defineProperties(node, {
								isContentEditable: { value: true, configurable: true },
								checkVisibility: { value: () => true, configurable: true },
							});
					}}
				>
					Unsaved
				</div>
				<ComposerHere
					where={{ workspace: lesson, session: lesson as SessionId, conversation: id as ConversationKey }}
					insert={() => assert.fail("draft was overwritten")}
					focus={() => focused.push(id)}
				/>
			</div>
		</div>
	);
	page.render(
		<>
			{pane("1", "person")}
			{pane("2", "own")}
		</>,
	);
	const button = await page.screen.findByRole("button", { name: "Use as draft" });
	await page.user.click(button);
	await page.screen.findByText(/Your draft is still here/);
	assert.deepEqual(focused, ["2"]);
	assert.deepEqual(page.errors, []);
});

it("keeps the queue label with the original controls and clears it after delivery", async () => {
	const actions: string[] = [];
	const row = (note: string | null, controls: boolean, pending = true) => (
		<Message.Root data-transcript-user="own" align="end" pending={pending} aria-label="You">
			<Message.Bubble>
				<Message.Text>Check the test results before making changes.</Message.Text>
				{note && (
					<Message.Info>
						<span data-transcript-note="">{note}</span>
					</Message.Info>
				)}
			</Message.Bubble>
			{controls && (
				<Message.Footer>
					<Message.Actions data-transcript-actions="">
						<IconButton data-transcript-action="edit" aria-label="Edit" onClick={() => actions.push("edit")}>
							<EditIcon />
						</IconButton>
						<IconButton
							data-transcript-action="cancel"
							aria-label="Cancel"
							onClick={() => actions.push("cancel")}
						>
							<CloseIcon />
						</IconButton>
					</Message.Actions>
				</Message.Footer>
			)}
		</Message.Root>
	);
	const label = () => document.querySelector("[data-quangthai-queue]");
	page.render(row("Queued · Steer", true));
	await waitFor(() => assert.equal(label()?.textContent, "Queued · Steer"));
	const edit = page.screen.getByRole("button", { name: "Edit" });
	assert.ok(edit.parentElement?.parentElement === label()?.parentElement);
	await page.user.click(edit);
	await page.user.click(page.screen.getByRole("button", { name: "Cancel" }));
	assert.deepEqual(actions, ["edit", "cancel"]);
	page.render(row("Queued · Follow-up", true));
	await waitFor(() => assert.equal(label()?.textContent, "Queued · Follow-up"));
	page.render(row(null, true));
	await waitFor(() => assert.equal(label() === null, true));
	page.render(row("Queued · Steer", false));
	await waitFor(() => assert.equal(label()?.parentElement?.tagName, "ARTICLE"));
	page.render(row(null, false, false));
	await waitFor(() => assert.equal(label() === null, true));
	assert.deepEqual(page.errors, []);
});

it("reserves image space while queued and leaves other attachments and their actions intact", async () => {
	let opened = "";
	const attachment = (name: string) => (
		<button
			type="button"
			data-mention-look=""
			onClick={() => {
				opened = name;
			}}
		>
			<span data-file-chip="place">Upload</span>
			<span data-file-chip="name">{name}</span>
		</button>
	);
	page.render(
		<div data-row-key="q:42">
			<article data-transcript-user="own" data-pending="">
				<div>
					<div>
						<p>
							{attachment("log.txt")}
							{attachment("image.png")}
						</p>
					</div>
				</div>
			</article>
		</div>,
	);
	const preview = () => document.querySelector<HTMLButtonElement>('[data-quangthai-picture="coming"]');
	await waitFor(() => assert.equal(preview()?.textContent, "image.png"));
	assert.equal(document.querySelector("[data-quangthai-pictured]")?.textContent, "Uploadimage.png");
	assert.equal(document.querySelectorAll("[data-quangthai-pictures-alone]").length, 0);
	preview()?.click();
	assert.equal(opened, "image.png");
	page.render(<div />);
	await waitFor(() => assert.ok(!preview()));
	assert.deepEqual(page.errors, []);
});

it("labels each queued message without borrowing labels across timelines or handed sends", async () => {
	const item = (id: string, label?: string) => (
		<div data-row-key={id}>
			<article data-transcript-user="own" data-pending="">
				<div>{label && <span data-transcript-note="">{label}</span>}</div>
				<div>
					<div data-transcript-actions="" />
				</div>
			</article>
		</div>
	);
	const list = (note: string) => (
		<>
			<section>{item("q:1")}</section>
			<section>
				{item("q:2")}
				{item("q:3", note)}
				{item("q:4", "Follow-up")}
				{item("handed")}
			</section>
		</>
	);
	const labels = () => [...document.querySelectorAll("[data-quangthai-queue]")].map((el) => el.textContent);
	page.render(list("Steer"));
	await waitFor(() => assert.deepEqual(labels(), ["Steer", "Steer", "Follow-up"]));
	page.render(list("New label"));
	await waitFor(() => assert.deepEqual(labels(), ["New label", "New label", "Follow-up"]));
	page.render(<p>Delivered</p>);
	await waitFor(() => assert.equal(labels().length, 0));
	assert.deepEqual(page.errors, []);
});

it("only hides a matching run echo and refreshes a replaced failure in place", async () => {
	const row = (id: string, text: string) => (
		<div data-row-key={id}>
			<div data-notice="negative">
				<div data-open="">{JSON.stringify({ message: text })}</div>
			</div>
		</div>
	);
	const list = (latest: string) => (
		<div data-transcript-scroller="">
			{row("fail:1", "Busy")}
			{row("fail:2", "Busy")}
			{row("rf:3", latest)}
		</div>
	);
	page.render(list("Busy"));
	await waitFor(() =>
		assert.equal(document.querySelector("[data-quangthai-repeated]")?.getAttribute("data-row-key"), "rf:3"),
	);
	assert.equal(document.querySelectorAll("[data-quangthai-explanation]").length, 2);
	page.render(list("Timeout"));
	await page.screen.findByText("Timeout");
	assert.equal(document.querySelectorAll("[data-quangthai-repeated]").length, 0);
	assert.equal(document.querySelectorAll("[data-quangthai-explanation]").length, 3);
	assert.deepEqual(page.errors, []);
});

it("keeps focus on the selected tab after Delete and ignores modified Delete", async () => {
	function Strip() {
		const [open, setOpen] = useState(true);
		return (
			<div data-coding-strip="">
				<div role="tablist">
					<button type="button" role="tab" aria-selected={!open}>
						Chat
					</button>
					{open && (
						<button
							type="button"
							role="tab"
							aria-selected="true"
							onKeyDown={(event) => closeFromKey(event, () => setOpen(false))}
						>
							File
						</button>
					)}
				</div>
			</div>
		);
	}
	page.render(<Strip />);
	const file = await page.screen.findByRole("tab", { name: "File" });
	file.focus();
	await page.user.keyboard("{Shift>}{Delete}{/Shift}");
	assert.equal(document.activeElement, file);
	await page.user.keyboard("{Delete}");
	await waitFor(() => assert.equal(document.activeElement?.textContent, "Chat"));
	assert.equal(file.isConnected, false);
	assert.deepEqual(page.errors, []);
});

it("only closes the terminals named at confirmation and leaves new ones running", async () => {
	const closed: string[] = [];
	function Rows() {
		const [ids, setIds] = useState(["one", "two"]);
		return (
			<nav data-terminals-list="">
				<div>
					<button type="button" onClick={() => setIds((current) => [...current, "three"])}>
						New shell
					</button>
				</div>
				{ids.map((id) => (
					<div key={id} data-terminals-item={id}>
						<span title={id}>{id}</span>
						<button
							type="button"
							data-terminals-kill={id}
							onClick={() => {
								closed.push(id);
								setIds((current) => current.filter((other) => other !== id));
							}}
						>
							Stop {id}
						</button>
					</div>
				))}
			</nav>
		);
	}
	page.render(<Rows />);
	const add = await page.screen.findByText("New shell");
	const close = await page.screen.findByRole("button", { name: "Close 2 terminals" });
	await page.user.click(close);
	const all = await page.screen.findByRole("checkbox", { name: /Select all/ });
	await page.user.click(all);
	assert.equal(page.screen.getByText("Close selected").closest("button")?.disabled, true);
	await page.user.click(await page.screen.findByRole("checkbox", { name: "two" }));
	assert.equal((all as HTMLInputElement).indeterminate, true);
	await page.user.click(await page.screen.findByText("Cancel"));
	assert.deepEqual(closed, []);
	await page.user.click(close);
	const confirm = await page.screen.findByText("Kill and close all");
	add.click();
	await page.screen.findByText("three");
	await page.user.click(confirm);
	await waitFor(() => assert.deepEqual(closed, ["one", "two"]));
	assert.ok(page.screen.getByText("three"));
	assert.deepEqual(page.errors, []);
});

it("keeps the unchecked current shell while closing the other two", async () => {
	const closed: string[] = [];
	page.render(
		<nav data-terminals-list="">
			<div>
				<span>Actions</span>
			</div>
			{["alpha", "beta", "gamma"].map((id, index) => (
				<div key={id} data-terminals-item={id} data-current={index === 0 ? "" : undefined}>
					<span title={id}>{id}</span>
					<button
						type="button"
						data-terminals-kill={id}
						onClick={(event) => {
							closed.push(id);
							event.currentTarget.remove();
						}}
					>
						Stop {id}
					</button>
				</div>
			))}
		</nav>,
	);
	await page.user.click(await page.screen.findByRole("button", { name: "Close 3 terminals" }));
	await page.user.click(await page.screen.findByRole("checkbox", { name: /alpha.*Current/ }));
	await page.user.click(page.screen.getByText("Close selected"));
	await waitFor(() => assert.deepEqual(closed, ["beta", "gamma"]));
	assert.deepEqual(page.errors, []);
});

it("stops a batch when Pi asks about an unrelated terminal", async () => {
	const actions: string[] = [];
	function Shells() {
		const [busy, setBusy] = useState(false);
		return (
			<>
				<nav data-terminals-list="">
					<div>
						<span>Actions</span>
					</div>
					{["one", "two"].map((id) => (
						<div data-terminals-item={id} key={id}>
							<span title={id}>{id}</span>
							<button
								type="button"
								data-terminals-kill={id}
								onClick={() => {
									actions.push(id);
									setBusy(true);
								}}
							>
								Stop {id}
							</button>
						</div>
					))}
				</nav>
				{busy ? (
					<div data-terminals-busy="third">
						<button type="button" data-things-confirm-go="" onClick={() => actions.push("wrong")}>
							Kill
						</button>
					</div>
				) : null}
			</>
		);
	}
	page.render(<Shells />);
	await page.user.click(await page.screen.findByRole("button", { name: "Close 2 terminals" }));
	await page.user.click(await page.screen.findByText("Kill and close all"));
	const warning = await page.screen.findByText(/Close interrupted/);
	assert.deepEqual(actions, ["one"]);
	await page.user.click(warning);
	assert.equal(warning.isConnected, false);
	assert.deepEqual(page.errors, []);
});

it("distinguishes a header-only table from an unsuccessful search", async () => {
	page.render(<TableGrid name="names.csv" table={[["Name"]]} />);
	await page.screen.findByText("No data rows");
	assert.ok(page.screen.getByRole("table", { name: "names.csv" }));
	assert.equal(page.screen.queryByText("No matches"), null);
});

it("previews both schemes together and ignores late results even after returning to the same card", async () => {
	page.render(<PaletteSection />);
	await page.screen.findByText("Light mode");
	const root = document.documentElement;
	const first = tryPalette("dark", "ember");
	const other = tryPalette("dark", "nightowl");
	const last = tryPalette("dark", "ember");
	const light = tryPalette("light", "nightowl");
	assert.equal(first(), false);
	assert.equal(other(), false);
	await waitFor(() => {
		assert.equal(root.getAttribute("data-quangthai-dark"), "ember");
		assert.equal(root.getAttribute("data-quangthai-light"), "nightowl");
	});
	assert.equal(last(), true);
	assert.equal(light(), true);
	assert.equal(root.hasAttribute("data-quangthai-dark"), false);
	assert.equal(root.hasAttribute("data-quangthai-light"), false);
});

it("scrolls overflow strips in reading order without taking zoom, touchpad or vertical scroll", () => {
	const strip = document.createElement("div");
	document.body.append(strip);
	let left = 0;
	let height = 40;
	Object.defineProperties(strip, {
		scrollWidth: { value: 400 },
		clientWidth: { value: 200 },
		clientHeight: { value: 40 },
		scrollHeight: { get: () => height },
		scrollLeft: {
			get: () => left,
			set: (value: number) => {
				left = strip.dir === "rtl" ? Math.max(-200, Math.min(0, value)) : Math.max(0, Math.min(200, value));
			},
		},
	});
	const stop = wheelAcross(strip);
	const wheel = (opts: WheelEventInit = {}) =>
		!strip.dispatchEvent(new WheelEvent("wheel", { deltaY: 1, deltaMode: 1, cancelable: true, ...opts }));
	try {
		assert.equal(wheel({ deltaY: -1 }), false);
		for (const options of [{ ctrlKey: true }, { shiftKey: true }, { altKey: true }, { metaKey: true }, { deltaX: 2 }])
			assert.equal(wheel(options), false);
		height = 200;
		assert.equal(wheel(), false);
		height = 40;
		assert.equal(wheel(), true);
		assert.equal(left, 16);
		assert.equal(wheel({ deltaMode: 2 }), true);
		assert.equal(left, 200);
		assert.equal(wheel(), false);
		strip.dir = "rtl";
		left = 0;
		assert.equal(wheel(), true);
		assert.equal(left, -16);
		stop();
		assert.equal(wheel(), false);
	} finally {
		stop();
		strip.remove();
	}
});

it("keeps skill text selectable without blocking keyboard disclosure", async () => {
	page.render(
		<div data-things-settings="thing">
			<div data-skills-skill="notes">
				<span>{"@notes \u00b7 Project skills\nRead notes\n/docs/SKILL.md"}</span>
			</div>
		</div>,
	);
	const button = await page.screen.findByRole("button", { name: /Read notes/ });
	button.focus();
	const selection = document.getSelection();
	assert.ok(selection);
	const range = document.createRange();
	range.selectNodeContents(button.children[1] ?? button);
	selection.removeAllRanges();
	selection.addRange(range);
	assert.equal(selection.toString(), "Read notes");
	button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
	await new Promise((resolve) => setTimeout(resolve, 0));
	assert.equal(button.getAttribute("aria-expanded"), "false");
	// Native keyboard activation dispatches a click with detail zero.
	button.click();
	await waitFor(() => assert.equal(button.getAttribute("aria-expanded"), "true"));
	selection.removeAllRanges();
	await page.user.keyboard(" ");
	assert.equal(button.getAttribute("aria-expanded"), "false");
	assert.deepEqual(page.errors, []);
});

it("respects a reader's wheel before the first scroll but corrects an untouched opening", async () => {
	page.render(
		<>
			<div data-transcript-scroller="">reader</div>
			<div data-transcript-scroller="">opening</div>
		</>,
	);
	const reader = await page.screen.findByText("reader");
	const opening = page.screen.getByText("opening");
	for (const list of [reader, opening]) {
		Object.defineProperties(list, { scrollHeight: { value: 1200 }, clientHeight: { value: 400 } });
		list.scrollTop = 700;
	}
	reader.dispatchEvent(new WheelEvent("wheel", { deltaY: -100, bubbles: true }));
	for (const list of [reader, opening]) list.dispatchEvent(new window.Event("scroll"));
	assert.equal(reader.scrollTop, 700);
	assert.equal(opening.scrollTop, 800);
});

it("holds a restored line through row replacement and lets go on input", async () => {
	page.render(
		<div data-transcript-scroller="">
			<div>
				<div data-scroll-anchor="saved">line</div>
			</div>
		</div>,
	);
	const row = await page.screen.findByText("line");
	const list = row.closest<HTMLElement>("[data-transcript-scroller]");
	assert.ok(list);
	Object.defineProperties(list, { scrollHeight: { value: 1200 }, clientHeight: { value: 400 } });
	list.scrollTop = 400;
	let position = 380;
	let reads = 0;
	const measure = () => {
		reads++;
		return new DOMRect(0, position - list.scrollTop, 100, 60);
	};
	row.getBoundingClientRect = measure;
	Object.defineProperty(row, "offsetHeight", { value: 60 });
	window.dispatchEvent(new window.Event("beforeprint"));
	position += 50;
	list.dataset.restoring = "value";
	window.dispatchEvent(new window.Event("afterprint"));
	const frames = () =>
		new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
	await frames();
	assert.equal(list.scrollTop, 400);
	delete list.dataset.restoring;
	await waitFor(() => assert.equal(list.scrollTop, 450));
	const next = row.cloneNode(true) as HTMLElement;
	next.getBoundingClientRect = measure;
	position += 75;
	row.replaceWith(next);
	await waitFor(() => assert.equal(list.scrollTop, 525));
	const settled = reads;
	await frames();
	assert.equal(reads, settled);
	list.dispatchEvent(new WheelEvent("wheel", { deltaY: -80, bubbles: true }));
	position += 100;
	next.append(" changed");
	await frames();
	assert.equal(list.scrollTop, 525);
	assert.deepEqual(page.errors, []);
});

it("guides a pasted path through a collapsed folder and skips hidden siblings", async () => {
	page.render(
		<section data-files-path="/root">
			<section data-files-rows="" data-files-drop="">
				<div role="tree" aria-label="Files">
					<div role="treeitem" tabIndex={-1} aria-level={1} aria-expanded="false" data-files-entry="app">
						app
					</div>
				</div>
			</section>
		</section>,
	);
	const field = (await page.screen.findByPlaceholderText("Filter files")) as HTMLInputElement;
	const folder = page.screen.getByText("app");
	folder.addEventListener(
		"click",
		() => {
			folder.setAttribute("aria-expanded", "true");
			for (const name of ["a.js", "main.ts"]) {
				const row = document.createElement("div");
				row.tabIndex = -1;
				row.setAttribute("role", "treeitem");
				row.setAttribute("aria-level", "2");
				row.dataset.filesEntry = name;
				row.textContent = name;
				folder.parentElement?.append(row);
			}
		},
		{ once: true },
	);
	await page.user.type(field, "app/main.ts(12,5): error TS2322: Type mismatch");
	await page.screen.findByText(/Expand.*app/);
	await page.user.keyboard("{Enter}");
	const hit = await page.screen.findByText("main.ts");
	await waitFor(() => assert.ok(page.screen.getByText("a.js").hasAttribute("data-quangthai-filtered")));
	folder.focus();
	await page.user.keyboard("{ArrowRight}");
	assert.equal(document.activeElement, hit);
	await page.user.keyboard("{Control>}f{/Control}");
	assert.equal(document.activeElement, field);
	assert.equal(field.selectionEnd, field.value.length);
	await page.user.clear(field);
	await page.user.type(field, "app");
	assert.equal(document.querySelectorAll("[data-quangthai-filtered]").length, 0);
	await page.user.keyboard("{Escape}");
	assert.equal(field.value, "");
	assert.deepEqual(page.errors, []);
});

it("keeps table sorting, filter and page within the same tab and pages only at scroll edges", async () => {
	const table = [["ID"], ...Array.from({ length: 301 }, (_, i) => [`row ${i + 1}`])];
	function Pane() {
		const [show, change] = useState(true);
		return (
			<div data-pane-group="">
				<button type="button" data-pane-tab="file" onClick={() => change(!show)}>
					Toggle tab
				</button>
				<div data-pane-body="" data-pane="file">
					{show ? <TableGrid name="demo.csv" table={table} /> : null}
				</div>
			</div>
		);
	}
	page.render(<Pane />);
	await page.user.type(await page.screen.findByPlaceholderText("Filter rows"), "row");
	const sort = page.screen.getByRole("button", { name: "ID" });
	await page.user.click(sort);
	await page.user.click(sort);
	const box = document.querySelector("table")?.parentElement;
	assert.ok(box);
	Object.defineProperties(box, { scrollHeight: { value: 900 }, clientHeight: { value: 400 } });
	box.focus();
	const first = () => document.querySelector("td")?.textContent;
	await page.user.keyboard("{PageDown}");
	assert.equal(first(), "row 301");
	box.scrollTop = 500;
	await page.user.keyboard("{PageDown}");
	assert.equal(first(), "row 201");
	box.scrollTop = 145;
	box.scrollLeft = 80;
	box.dispatchEvent(new window.Event("scroll"));
	const tab = page.screen.getByText("Toggle tab");
	await page.user.click(tab);
	assert.ok(!document.querySelector("table"));
	await page.user.click(tab);
	await waitFor(() => assert.equal(first(), "row 201"));
	const restored = document.querySelector("table")?.parentElement;
	assert.ok(restored);
	assert.equal(restored.scrollTop, 145);
	assert.equal(restored.scrollLeft, 80);
	assert.equal((page.screen.getByPlaceholderText("Filter rows") as HTMLInputElement).value, "row");
	restored.focus();
	restored.scrollTop = 0;
	await page.user.keyboard("{PageUp}");
	assert.equal(first(), "row 301");
	assert.deepEqual(page.errors, []);
});

it("uses Pi menus for widths and labels the glass opacity slider", async () => {
	page.render(
		<ul>
			<ChatPicker label="Chat width" description="Measure" />
			<GlassPicker label="Glass opacity" description="Surface" />
		</ul>,
	);
	const trigger = await page.screen.findByRole("button", { name: /Chat width.*Comfortable/ });
	assert.equal(trigger.getAttribute("aria-haspopup"), "menu");
	const glass = page.screen.getByRole("slider", { name: "Glass opacity" }) as HTMLInputElement;
	assert.equal(glass.value, "50");
	assert.equal(document.querySelector("[data-ink-setting] select"), null);
	await page.user.click(trigger);
	assert.ok(await page.screen.findByRole("menuitem", { name: "Wide" }));
	await page.user.keyboard("{Escape}");
	assert.deepEqual(page.errors, []);
});

it("edits percentages without saving invalid values and returns focus after reset", async () => {
	page.render(
		<ul>
			<GlassPicker label="Glass opacity" description="Surface" />
		</ul>,
	);
	const entry = (await page.screen.findByRole("textbox", { name: "Glass opacity (%)" })) as HTMLInputElement;
	const slider = page.screen.getByRole("slider") as HTMLInputElement;
	await page.user.click(entry);
	await page.user.keyboard("108{Enter}");
	assert.equal(entry.getAttribute("aria-invalid"), "true");
	assert.equal(slider.value, "50");
	await page.user.keyboard("{Escape}");
	assert.equal(entry.value, "50%");
	assert.equal(
		entry.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
		true,
	);
	await page.user.clear(entry);
	await page.user.keyboard(" seventy{Tab}");
	assert.equal(entry.value, "50%");
	await page.user.clear(entry);
	await page.user.keyboard("74%{Enter}");
	const reset = await page.screen.findByRole("button", { name: "Reset Glass opacity" });
	assert.equal(slider.value, "74");
	reset.focus();
	await page.user.keyboard("{Enter}");
	await waitFor(() => assert.equal(slider.value, "50"));
	assert.equal(document.activeElement, slider);
	assert.deepEqual(page.errors, []);
});

it("keeps a focused table control mounted when the previous row leaves", async () => {
	const tables = (ids: string[]) => (
		<div data-transcript-markdown="">
			{ids.map((id) => (
				<div key={id} data-row-key={id}>
					<div data-fade="">
						<table data-reveal="with-next" />
					</div>
				</div>
			))}
		</div>
	);
	page.render(tables(["a", "b"]));
	const buttons = await page.screen.findAllByRole("button", { name: "Copy table" });
	assert.equal(buttons.length, 2);
	buttons[1]!.focus();
	page.render(tables(["b"]));
	await waitFor(() => assert.equal(page.screen.getAllByRole("button", { name: "Copy table" }).length, 1));
	assert.ok(document.activeElement === buttons[1]);
});

it("copies filtered file rows across pages in sort order without changing the current page", async () => {
	const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
	const writes: string[] = [];
	try {
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: {
				writeText: async (text: string) => {
					writes.push(text);
				},
			},
		});
		const rows = Array.from({ length: 103 }, (_, i) => [String(i + 1), "keep", i === 102 ? "=1+1" : "two\nlines"]);
		page.render(<TableGrid name="export.tsv" table={[["ID", "Label", "Value"], ...rows, ["104", "skip"]]} />);
		await page.user.click(await page.screen.findByRole("button", { name: "Copy all rows with headers" }));
		assert.equal(writes[0]?.split("\n").at(-1), "104\tskip\t");
		const filter = page.screen.getByPlaceholderText("Filter rows");
		await page.user.type(filter, "keep");
		const sort = page.screen.getByRole("button", { name: "ID" });
		await page.user.click(sort);
		await page.user.click(sort);
		await page.user.click(page.screen.getByRole("button", { name: "Next page" }));
		const visible = document.querySelector("tbody")?.textContent;
		await page.user.click(page.screen.getByRole("button", { name: "Copy filtered rows with headers" }));
		const lines = writes[1]?.split("\n");
		assert.equal(lines?.length, 104);
		assert.equal(lines?.[0], "ID\tLabel\tValue");
		assert.equal(lines?.[1], "103\tkeep\t'=1+1");
		assert.equal(lines?.at(-1), "1\tkeep\ttwo lines");
		assert.equal(document.querySelector("tbody")?.textContent, visible);
		await page.user.type(filter, "zzz");
		assert.ok(page.screen.getByRole("button", { name: "Copy filtered rows with headers" }).hasAttribute("disabled"));
	} finally {
		if (original) Object.defineProperty(navigator, "clipboard", original);
		else Reflect.deleteProperty(navigator, "clipboard");
	}
});

it("copies only the chosen Markdown table, leaving text and merged columns intact", async () => {
	const original = Object.getOwnPropertyDescriptor(navigator, "clipboard");
	const copies: string[] = [];
	try {
		Object.defineProperty(navigator, "clipboard", {
			configurable: true,
			value: {
				writeText: async (text: string) => {
					if (copies.length) throw Error("denied");
					copies.push(text);
				},
			},
		});
		page.render(
			<div data-transcript-markdown="">
				<div data-text-context="prose">
					<div data-fade="">
						<table data-reveal="with-next">
							<thead>
								<tr>
									<th>A</th>
									<th colSpan={2}>B</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<td rowSpan={2}>Name</td>
									<td>
										<strong>12</strong>
									</td>
									<td>-3.5</td>
								</tr>
								<tr>
									<td>{"two\nwords"}</td>
									<td>=1+1</td>
								</tr>
							</tbody>
						</table>
					</div>
					<div data-fade="">
						<table data-reveal="with-next">
							<tbody>
								<tr>
									<td>Other</td>
								</tr>
							</tbody>
						</table>
					</div>
				</div>
			</div>,
		);
		const buttons = await page.screen.findAllByRole("button", { name: "Copy table" });
		assert.equal(buttons.length, 2);
		const root = document.querySelector("[data-transcript-markdown]");
		const previous = root?.textContent;
		await page.user.click(buttons[0]!);
		await page.screen.findByText("Copied");
		assert.deepEqual(copies, ["A\tB\t\nName\t12\t-3.5\n\ttwo words\t'=1+1"]);
		assert.equal(root?.textContent, previous);
		await page.user.click(buttons[1]!);
		await page.screen.findByText(/Couldn’t copy/);
		assert.deepEqual(page.errors, []);
	} finally {
		if (original) Object.defineProperty(navigator, "clipboard", original);
		else Reflect.deleteProperty(navigator, "clipboard");
	}
});

it("navigates only the open message's pictures and leaves zoom and modified keys alone", async () => {
	const visited: string[] = [];
	function Gallery() {
		const [origin, open] = useState<HTMLButtonElement>();
		const [shown, show] = useState(false);
		return (
			<>
				<div data-quangthai-pictures="">
					{["A", "B", "C"].map((label) => (
						<button
							key={label}
							data-quangthai-picture="shown"
							type="button"
							onKeyDown={moveThumbnail}
							onClick={(event) => {
								visited.push(label);
								open(event.currentTarget);
								show(true);
							}}
						>
							{label}
						</button>
					))}
				</div>
				{origin && (
					<PictureNavigation
						key={origin.textContent}
						origin={origin}
						path={`/test/${origin.textContent}.png`}
						end={() => open(undefined)}
					/>
				)}
				{shown && (
					<div data-files-viewer="" role="dialog" aria-label={`${origin?.textContent}.png`}>
						<span data-image-viewer-picture="" />
						<button type="button" onClick={() => show(false)} aria-label="Close">
							Close
						</button>
					</div>
				)}
			</>
		);
	}
	page.render(<Gallery />);
	const a = await page.screen.findByText("A");
	a.focus();
	await page.user.keyboard("{ArrowLeft}");
	assert.equal(document.activeElement?.textContent, "C");
	await page.user.keyboard("{ArrowRight}{Enter}");
	const close = await page.screen.findByRole("button", { name: "Close" });
	close.focus();
	await page.screen.findByText("1 / 3");
	const picture = document.querySelector("[data-image-viewer-picture]");
	picture?.setAttribute("data-zoomed", "");
	await page.user.keyboard("{ArrowRight}");
	picture?.removeAttribute("data-zoomed");
	await page.user.keyboard("{Control>}{ArrowRight}{/Control}");
	assert.deepEqual(visited, ["A"]);
	await page.user.keyboard("{ArrowRight}");
	await page.screen.findByText("2 / 3");
	await page.user.click(page.screen.getByRole("button", { name: "Previous image" }));
	await page.screen.findByText("1 / 3");
	assert.deepEqual(visited, ["A", "B", "A"]);
	assert.deepEqual(page.errors, []);
});

it("retires only the cancelled queue row whose words Pi returned to its own composer", async () => {
	const row = (id: number) => (
		<div data-row-key={`q:${id}`} data-testid={`row-${id}`}>
			<article data-transcript-user="own" data-pending="">
				<div>
					<div>Line {id}</div>
				</div>
				<div data-transcript-actions="">
					<button type="button" data-transcript-action="cancel">
						Cancel {id}
					</button>
				</div>
			</article>
		</div>
	);
	page.render(
		<div data-attach-drop="">
			{row(1)}
			{row(2)}
			{row(3)}
			{row(4)}
			{row(5)}
			{row(6)}
			{row(7)}
			<div data-composer="">
				<div data-testid="draft" data-message="">
					Draft
				</div>
			</div>
		</div>,
	);
	const field = await page.screen.findByTestId("draft");
	const hidden = (n: number) => page.screen.getByTestId(`row-${n}`).hasAttribute("data-quangthai-withdrawn");
	await page.user.click(page.screen.getByText("Cancel 1"));
	assert.ok(!hidden(1));
	field.textContent = "Line 1\nDraft";
	await waitFor(() => assert.ok(hidden(1)));
	assert.ok(!hidden(2));
	await page.user.click(page.screen.getByText("Cancel 2"));
	field.textContent = "Line 1\nLine 2\nDraft";
	await waitFor(() => assert.ok(hidden(2)));
	await page.user.click(page.screen.getByText("Cancel 3"));
	field.dispatchEvent(new Event("beforeinput"));
	field.textContent = "Line 1\nLine 2\nLine 3\nDraft";
	await Promise.resolve();
	assert.ok(!hidden(3));
	// The restored copy follows earlier identical lines and an intervening line.
	const repeated = `${"Line 4\n".repeat(250)}Other\nDraft`;
	field.textContent = repeated;
	await page.user.click(page.screen.getByText("Cancel 4"));
	field.textContent = repeated.replace("Other\n", "Other\nLine 4\n");
	await waitFor(() => assert.ok(hidden(4)));
	field.textContent = "Original";
	await page.user.click(page.screen.getByText("Cancel 5"));
	field.textContent = "Line 5\nModified";
	await Promise.resolve();
	assert.ok(!hidden(5));
	const log = "sample\r\n".repeat(2000);
	field.textContent = log;
	await page.user.click(page.screen.getByText("Cancel 6"));
	field.textContent = `${log}\nLine 6`;
	await waitFor(() => assert.ok(hidden(6)));
	await page.user.click(page.screen.getByText("Cancel 7"));
	field.textContent += " Line 7";
	await Promise.resolve();
	assert.ok(!hidden(7), "a space is not a restored line boundary");
	assert.deepEqual(page.errors, []);
});
it("tracks queue text edits and replacement controls without retaining the previous note", async () => {
	const queued = (key: string) => (
		<div key={key} data-row-key={key}>
			<article data-transcript-user="own" data-pending="">
				<div>
					<span data-transcript-note="">{key}</span>
				</div>
				<div>
					<div data-transcript-actions="">
						<button type="button" data-transcript-action="cancel" aria-label="Cancel" />
					</div>
				</div>
			</article>
		</div>
	);
	const label = () => document.querySelector("[data-quangthai-queue]")?.textContent;
	page.render(queued("q:1"));
	await waitFor(() => assert.equal(label(), "q:1"));
	const old = document.querySelector("[data-transcript-note]")!;
	old.firstChild!.nodeValue = "Updated";
	await waitFor(() => assert.equal(label(), "Updated"));
	page.render(queued("q:2"));
	await waitFor(() => assert.equal(label(), "q:2"));
	const button = page.screen.getByRole("button", { name: "Cancel" });
	assert.equal(button.getAttribute("title"), "Cancel");
	old.textContent = "Detached";
	const active = document.querySelector("[data-transcript-note]")!;
	active.replaceChildren(document.createTextNode("Follow-up"));
	await waitFor(() => assert.equal(label(), "Follow-up"));
	assert.equal(document.querySelectorAll("[data-quangthai-queue]").length, 1);
	assert.ok(button.isConnected);
	assert.deepEqual(page.errors, []);
});

it("a recent model resolves the current row for the right provider after a list replacement", async () => {
	const picks: string[] = [];
	const picker = (version: string) => (
		<div data-providers-models="">
			<div role="listbox" aria-label="Models">
				{["North", "South"].map((provider) => (
					<div key={provider + version} data-providers-group={provider}>
						<div>{provider}</div>
						{[0, 1, 2, 3, 4, 5].map((i) => (
							<button
								type="button"
								key={i}
								role="option"
								aria-selected={provider === "South" && i === 4}
								data-providers-model={`demo/${i}`}
								onClick={() => picks.push(`${version}:${provider}:${i}`)}
							>
								Model {i}
								<span>{provider}</span>
								<span data-providers-check="" />
							</button>
						))}
					</div>
				))}
			</div>
		</div>
	);
	page.render(picker("old"));
	const recent = () => document.querySelector<HTMLElement>('[data-quangthai-recent] [data-providers-model="demo/4"]');
	await waitFor(() => assert.ok(recent()));
	const shortcut = recent()!;
	assert.equal(shortcut.getAttribute("role"), null);
	const first = document.querySelector("[data-providers-group]")!;
	page.render(picker("new"));
	await waitFor(() => assert.ok(!first.isConnected));
	assert.equal(recent(), shortcut);
	await page.user.click(shortcut);
	assert.deepEqual(picks, ["new:South:4"]);
	assert.equal(document.querySelectorAll('[aria-selected="true"]').length, 1);
	assert.deepEqual(page.errors, []);
});
it("refreshes a reused Slack row and keeps accent-insensitive subagent searches", async () => {
	page.render(
		<div>
			<input data-subagents-filter="" placeholder="Filter by name" />
			<div data-subagents-rows="">
				<div data-subagents-group="done">
					<div data-subagents-row="slack-1798084836-049499" data-testid="thread" />
					<div data-subagents-row="Kiểm tra giao diện" data-testid="review" />
				</div>
			</div>
		</div>,
	);
	const field = await page.screen.findByRole("searchbox");
	const hidden = (id: string) => page.screen.getByTestId(id).hasAttribute("data-quangthai-out");
	await page.user.type(field, "dec");
	assert.equal(hidden("thread"), false);
	page.screen.getByTestId("thread").dataset.subagentsRow = "slack-1768478400-123456";
	// Keep the same trimmed query so only the row rename can change the match.
	await page.user.type(field, " ");
	assert.ok(hidden("thread"));
	await page.user.clear(field);
	await page.user.type(field, "jan");
	assert.equal(hidden("thread"), false);
	await page.user.clear(field);
	await page.user.type(field, "KIEM dien");
	assert.equal(hidden("review"), false);
	assert.ok(hidden("thread"));
	await page.user.clear(field);
	await page.user.type(field, "...");
	assert.equal(hidden("thread"), false);
	assert.equal(hidden("review"), false);
	assert.deepEqual(page.errors, []);
});
