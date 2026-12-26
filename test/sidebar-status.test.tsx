import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { CutNames, givenName } from "../session-bar/cut-names.ts";
import { useFailed } from "../sidebar/failed-sessions.ts";

function Counts() {
	const { pinned, sessions, projects } = useFailed();
	return <output>{`${pinned} ${sessions} ${projects}`}</output>;
}

function FailedRow({ id }: { id: string }) {
	return (
		<li data-coding-item-of="session">
			<a data-coding-row={id} href="/">
				{id}
			</a>
			<span data-coding-status="">
				<span data-session-mark="failed" />
			</span>
		</li>
	);
}

it("counts nested failures in Projects, omits visible rows and releases removed search labels", async () => {
	const page = await pageStandIns(
		{ tree: { workspace: ids.workspace("pi"), kind: ids.kind("pi.things.pi"), name: "Root", children: [] } },
		context,
	);
	try {
		page.render(
			<>
				<Counts />
				<CutNames />
				<div data-coding-places="">
					<div data-coding-level="">
						<ul>
							<li data-coding-item-of="place">
								<ul>
									<FailedRow id="nested" />
									<FailedRow id="visible" />
								</ul>
							</li>
						</ul>
					</div>
				</div>
				<div data-quangthai-needs-you-row="">
					<span data-coding-row="visible" />
				</div>
				<ul>
					<FailedRow id="unrelated" />
				</ul>
				<div data-command-menu="">
					<div data-command-row="">
						<span data-command-label="">@photo.pngHello</span>
					</div>
				</div>
			</>,
		);
		await page.screen.findByText("0 0 1");
		const label = await page.screen.findByText("@photo.png Hello");
		assert.equal(givenName(label), "@photo.pngHello");
		page.render(
			<>
				<Counts />
				<CutNames />
				<p>Closed</p>
			</>,
		);
		await page.screen.findByText("0 0 0");
		assert.equal(givenName(label), label.textContent);
	} finally {
		await page.close(context);
	}
});
