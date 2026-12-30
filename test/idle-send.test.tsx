import assert from "node:assert/strict";
import { it } from "node:test";
import { Composer, type ComposerValue } from "@earendil-works/elanor-react";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { useState } from "react";
import { IdlePreview } from "../conversation/idle-send.tsx";

it("echoes only an idle send, yields to Pi and preserves real queue controls", async () => {
	const page = await pageStandIns({ builtIns: ["preferences", "transcript"] }, context);
	let sends = 0,
		withdrawals = 0;
	const words = "Summarize the changes";
	function Chat({ idle, accept = true }: { idle: boolean; accept?: boolean }) {
		const [value, set] = useState<ComposerValue>([words]);
		return (
			<div data-attach-drop="" data-testid={!idle ? "busy" : accept ? "idle" : "reject"}>
				<div data-transcript-scroller="" data-follows-end="">
					<div data-selectable="" />
				</div>
				<Composer.Root
					value={value}
					onValueChange={set}
					toText={(parts) => parts.join("")}
					onSubmit={() => {
						sends++;
						if (accept) set([]);
					}}
				>
					<Composer.Panel data-composer="">
						<Composer.InputGroup>
							<Composer.Prompt data-message="" aria-label="Message" />
							<Composer.Controls>
								<IdlePreview idle={idle} />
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
		const send = async () => page.user.click(await page.screen.findByRole("button", { name: "Send" }));
		const echo = () => document.querySelector("[data-quangthai-echo]");
		page.render(<Chat idle={false} />);
		await send();
		assert.equal(sends, 1);
		assert.ok(!echo());
		page.render(<Chat key="rejected" idle accept={false} />);
		await page.screen.findByTestId("reject");
		await send();
		assert.equal(sends, 2);
		assert.ok(!echo());
		page.render(<Chat key="idle" idle />);
		await page.screen.findByTestId("idle");
		await send();
		assert.equal(sends, 3);
		assert.equal(echo()?.textContent, words);
		await page.user.click(page.screen.getByText("Restore"));
		assert.ok(!echo());
		await page.user.click(page.screen.getByLabelText("Message"));
		await page.user.keyboard("{Enter}");
		assert.equal(sends, 4);
		assert.equal(echo()?.textContent, words);
		const list = document.querySelector("[data-selectable]")!;
		const row = document.createElement("div");
		row.dataset.rowKey = "q:1";
		row.innerHTML = `<article data-transcript-user="own" data-pending><div><div>${words}</div><div><span data-transcript-note>Queued (steer)</span></div></div><div data-transcript-actions><button>Cancel</button></div></article>`;
		const cancel = row.querySelector("button")!;
		cancel.onclick = () => {
			withdrawals++;
		};
		list.append(row);
		await waitFor(() => assert.ok(!echo()));
		assert.ok(row.querySelector("[data-quangthai-idle-send]"));
		await page.user.click(cancel);
		assert.equal(withdrawals, 1);
		assert.equal(sends, 4);
		page.render(<Chat key="other" idle />);
		await waitFor(() => assert.ok(!row.isConnected));
		assert.ok(!row.querySelector("[data-quangthai-idle-send]"));
		await send();
		assert.ok(echo());
		const follow = document.createElement("div");
		follow.dataset.rowKey = "q:2";
		follow.innerHTML = row.innerHTML.replace("Queued (steer)", "Queued (follow-up)");
		document.querySelector("[data-selectable]")!.append(follow);
		await waitFor(() => assert.ok(!echo()));
		assert.ok(!follow.querySelector("[data-quangthai-idle-send]"));
		await page.user.click(page.screen.getByText("Restore"));
		await send();
		assert.ok(!echo());
		assert.equal(sends, 6);
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
