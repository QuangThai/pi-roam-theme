import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { SlackNames } from "../conversation/slack-names.ts";

it("restores only Slack ARIA values that Pi has not replaced or removed on reused fields", async () => {
	const page = await pageStandIns({}, context);
	try {
		const raw = "Message slack-1798084836-049499";
		const fields = (active: boolean) => (
			<>
				{["unchanged", "replaced", "removed"].map((id) => (
					<input key={id} data-testid={id} aria-label={raw} aria-placeholder={raw} />
				))}
				{active && <SlackNames />}
			</>
		);
		page.render(fields(true));
		const unchanged = await page.screen.findByTestId("unchanged");
		const replaced = page.screen.getByTestId("replaced");
		const removed = page.screen.getByTestId("removed");
		const attributes = ["aria-label", "aria-placeholder"];
		for (const attribute of attributes) {
			for (const field of [unchanged, replaced, removed])
				assert.match(field.getAttribute(attribute) ?? "", /^Message Slack ·/);
			replaced.setAttribute(attribute, "Message Pi");
			removed.removeAttribute(attribute);
		}
		page.render(fields(false));
		await waitFor(() => assert.equal(unchanged.getAttribute("aria-label"), raw));
		for (const field of [unchanged, replaced, removed]) {
			assert.ok(field.isConnected);
			assert.ok(!field.hasAttribute("data-quangthai-label"));
			assert.ok(!field.hasAttribute("data-quangthai-placeholder"));
		}
		assert.deepEqual(
			attributes.map((attribute) => [unchanged, replaced, removed].map((field) => field.getAttribute(attribute))),
			attributes.map(() => [raw, "Message Pi", null]),
		);
		assert.deepEqual(page.errors, []);
	} finally {
		await page.close(context);
	}
});
