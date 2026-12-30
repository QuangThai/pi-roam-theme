import assert from "node:assert/strict";
import { it } from "node:test";
import { Composer, type ComposerValue } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { useState } from "react";
import { FirstSend } from "../conversation/first-send.tsx";

it("only echoes a cleared first draft, leaving submission, rejection and unmount to Pi", async () => {
	const page = await pageStandIns({ builtIns: ["preferences", "transcript"] }, context);
	const words = "Summarize the changes";
	let sends = 0;
	function Start() {
		const [value, set] = useState<ComposerValue>([words]);
		return (
			<div data-coding-start-composer="">
				<div>
					<span data-coding-start-places="" />
				</div>
				<Composer.Root
					value={value}
					onValueChange={set}
					toText={(parts) => parts.join("")}
					onSubmit={() => {
						if (++sends > 1) set([]);
					}}
				>
					<Composer.Panel data-composer="">
						<Composer.InputGroup>
							<Composer.Prompt data-message="" aria-label="Message" />
							<Composer.Controls>
								<FirstSend />
								<Composer.Submit data-composer-send="" aria-label="Send" />
							</Composer.Controls>
						</Composer.InputGroup>
					</Composer.Panel>
				</Composer.Root>
				<button type="button" onClick={() => set([words])}>
					Restore
				</button>
			</div>
		);
	}
	try {
		page.render(<Start />);
		const pending = () => document.querySelector("[data-first-send]");
		const send = await page.screen.findByRole("button", { name: "Send" });
		await page.user.click(send);
		assert.equal(sends, 1);
		assert.ok(!pending());
		await page.user.click(send);
		assert.equal(sends, 2);
		assert.ok(pending()?.textContent?.includes(words));
		assert.ok(pending()?.textContent?.includes("Sending"));
		await page.user.click(page.screen.getByText("Restore"));
		assert.ok(!pending());
		await page.user.click(page.screen.getByLabelText("Message"));
		await page.user.keyboard("{Enter}");
		assert.equal(sends, 3);
		assert.ok(pending());
		const loading = (
			<div data-coding-session="new">
				<div data-pane="transcript">
					<div data-transcript-loading="" data-testid="loading" />
				</div>
			</div>
		);
		page.render(loading);
		await page.screen.findByTestId("loading");
		assert.ok(!pending());
		const handoff = document.querySelector("[data-quangthai-handoff]");
		assert.ok(handoff?.textContent?.includes(words));
		assert.equal(handoff?.getAttribute("aria-hidden"), "true");
		page.render(<div>Session</div>);
		await page.screen.findByText("Session");
		assert.ok(!handoff?.isConnected);
		page.render(<Start />);
		await page.user.click(await page.screen.findByRole("button", { name: "Send" }));
		assert.ok(pending());
		window.dispatchEvent(new window.PopStateEvent("popstate"));
		page.render(loading);
		await page.screen.findByTestId("loading");
		assert.ok(!document.querySelector("[data-quangthai-handoff]"));
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
