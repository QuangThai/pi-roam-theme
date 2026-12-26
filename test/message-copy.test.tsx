import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { MessageCopy } from "../conversation/message-copy.tsx";

it("adds one copy control per timestamp line, skipping nested times and print copies", async () => {
	const page = await pageStandIns({}, context);
	try {
		const bubble = (id: string) => (
			<article data-time="" data-transcript-user="own">
				<div>
					<div>
						<span>
							<time>Nested</time>
						</span>
					</div>
					<div id={id}>Original</div>
					<div data-footer={id}>
						<time>11:00</time>
						<time>11:01</time>
					</div>
				</div>
			</article>
		);
		page.render(
			<>
				<MessageCopy />
				{bubble("first")}
				<div data-quangthai-paper="">{bubble("printed")}</div>
				{bubble("second")}
			</>,
		);
		const buttons = await page.screen.findAllByRole("button", { name: "Copy message" });
		assert.deepEqual(
			buttons.map((button) => button.closest("[data-footer]")?.getAttribute("data-footer")),
			["first", "second"],
		);
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
