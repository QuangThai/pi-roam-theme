import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { EndedTerminals } from "../panes/ended-terminals.tsx";

it("keeps the same terminal controls when a neighbouring list leaves and restores focus after cleanup", async () => {
	const page = await pageStandIns({}, context);
	try {
		Object.defineProperty(globalThis, "CSS", { configurable: true, value: { escape: String } });
		page.render(
			<>
				<EndedTerminals />
				<nav data-terminals-list="" id="neighbour">
					<div />
				</nav>
				<nav data-terminals-list="">
					<div>
						<button type="button" data-terminals-new="">
							New shell
						</button>
					</div>
					<div tabIndex={-1} data-terminals-item="active" data-current="">
						Active shell
					</div>
					{["one", "two"].map((id) => (
						<div key={id} data-terminals-ended="" data-terminals-item={id}>
							<button type="button" data-terminals-kill={id} onClick={(event) => event.currentTarget.remove()}>
								Remove {id}
							</button>
						</div>
					))}
				</nav>
			</>,
		);
		const close = await page.screen.findByRole("button", { name: /Close.*ended/ });
		close.focus();
		document.querySelector("#neighbour")?.remove();
		await new Promise((resolve) => setTimeout(resolve, 30));
		assert.ok(close.isConnected);
		assert.equal(document.activeElement, close);
		await page.user.click(close);
		await waitFor(() => assert.equal(document.activeElement?.textContent, "Active shell"));
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
