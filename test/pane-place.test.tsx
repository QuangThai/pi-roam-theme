import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { PanePlace } from "../panes/pane-place.ts";

it("puts what was pressed in a moved conversation back where it stood, also as its chip is drawn anew", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	const listening = t.mock.method(window, "addEventListener");
	page.render(
		<>
			<PanePlace />
			<div data-testid="one">
				<div data-pane-element="">
					<div data-transcript-scroller="">
						<div data-scroll-anchor="e:1">
							<p>
								<button type="button">file.ts</button>
							</p>
						</div>
					</div>
				</div>
			</div>
			<div data-testid="two" />
		</>,
	);
	const two = await page.screen.findByTestId("two");
	await waitFor(() => assert.ok(listening.mock.calls.some(({ arguments: [type] }) => type === "scroll")));
	const list = document.querySelector<HTMLElement>("[data-transcript-scroller]")!;
	// jsdom lays nothing out, so it scrolls nothing.
	Object.defineProperties(list, {
		clientHeight: { value: 500 },
		scrollHeight: { value: 5000 },
		scrollTop: { value: 0, writable: true },
	});
	list.scrollTo = ((to: ScrollToOptions) => {
		list.scrollTop = to.top ?? 0;
	}) as typeof list.scrollTo;
	// How far down the list the pressed line is: further once the lines above it fold at the narrower width.
	let down = 1200;
	t.mock.method(window.HTMLButtonElement.prototype, "getBoundingClientRect", () => ({ top: down - list.scrollTop }));
	list.scrollTop = 1000;
	list.dispatchEvent(new Event("scroll"));
	const button = list.querySelector("button")!;
	button.click();
	button.replaceWith(button.cloneNode(true));
	down = 1500;
	list.scrollTop = 0;
	two.append(list.closest("[data-pane-element]")!);
	await waitFor(() => assert.equal(list.scrollTop, 1300));
	assert.deepEqual(page.errors, []);
});
