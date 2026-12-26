import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { EndedTerminals } from "../panes/ended-terminals.tsx";

it("keeps narrow terminal controls through badge updates and recounts rows, actions and ended sessions", async (t) => {
	const page = await pageStandIns({ viewport: { width: 320, height: 720, phone: true } }, context);
	t.after(() => page.close(context));
	page.render(
		<>
			<EndedTerminals />
			<nav data-terminals-list="">
				<div>
					<button type="button" data-terminals-new="">
						New
					</button>
				</div>
				<div>
					{["first", "second"].map((id) => (
						<div key={id} data-terminals-item={id}>
							<button type="button" data-terminals-kill={id}>
								{id}
							</button>
						</div>
					))}
				</div>
			</nav>
		</>,
	);
	const list = await page.screen.findByRole("navigation");
	const bulk = () => list.querySelector<HTMLButtonElement>("[data-quangthai-close-terminals]");
	const ended = () => list.querySelector("[data-quangthai-close-ended]");
	await waitFor(() => assert.ok(bulk()));
	const first = page.screen.getByText("first").parentElement!;
	const second = page.screen.getByText("second").parentElement!;
	const scans = t.mock.method(list, "querySelectorAll");
	const badge = document.createElement("span");
	first.append(badge);
	await Promise.resolve();
	badge.remove();
	await Promise.resolve();
	assert.equal(scans.mock.callCount(), 0);
	first.setAttribute("data-terminals-ended", "");
	second.setAttribute("data-terminals-ended", "");
	await waitFor(() => assert.ok(ended() && !bulk()));
	const shell = first.parentElement!;
	second.remove();
	await waitFor(() => assert.ok(!ended()));
	shell.append(second);
	await waitFor(() => assert.ok(ended()));
	second.firstElementChild?.remove();
	await waitFor(() => assert.ok(!ended()));
	const replacement = document.createElement("button");
	replacement.setAttribute("data-terminals-kill", "second");
	second.append(replacement);
	await waitFor(() => assert.ok(ended()));
	const head = document.createElement("div");
	list.firstElementChild?.replaceWith(head);
	await waitFor(() => assert.ok(head.contains(ended())));
	assert.deepEqual(page.errors, []);
});
