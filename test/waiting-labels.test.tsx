import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context, type SessionId } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { WaitingLabels } from "../sidebar/waiting.tsx";
import { list, setWaiting } from "../sidebar/waiting-sessions.ts";

it("adds passive waiting labels to both copies of a session and leaves Pi's marks intact", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	const row = (
		<div>
			<span data-coding-row="lesson" />
			<span data-coding-status="">
				<i />
			</span>
		</div>
	);
	page.render(
		<>
			<WaitingLabels />
			{row}
			{row}
			<div data-quangthai-needs-you="">{row}</div>
		</>,
	);
	await waitFor(() => assert.equal(document.querySelectorAll("[data-coding-status]").length, 3));
	const boxes = [...document.querySelectorAll("[data-coding-status]")];
	const listeners = boxes.map((box) => t.mock.method(box, "addEventListener"));
	const labels = () => [...document.querySelectorAll("[data-quangthai-waiting]")];
	setWaiting(["lesson" as SessionId]);
	await waitFor(() => assert.equal(labels().length, 2));
	const first = labels()[0];
	assert.ok(first?.textContent);
	assert.deepEqual(
		labels().map((label) => label.parentElement),
		boxes.slice(0, 2),
	);
	const unlist = list("lesson");
	await waitFor(() => assert.ok(labels().every((label) => label.hasAttribute("data-quangthai-listed"))));
	unlist();
	await waitFor(() => assert.ok(!first.hasAttribute("data-quangthai-listed")));
	assert.equal(labels()[0], first);
	setWaiting([]);
	await waitFor(() => assert.equal(labels().length, 0));
	assert.ok(boxes.every((box) => box.innerHTML === "<i></i>"));
	assert.deepEqual(
		listeners.map((listener) => listener.mock.callCount()),
		[0, 0, 0],
	);
});
