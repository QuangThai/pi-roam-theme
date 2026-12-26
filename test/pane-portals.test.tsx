import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { EndedTerminals } from "../panes/ended-terminals.tsx";
import { FileWrap } from "../panes/file-wrap.tsx";

it("delays portal listeners in file and terminal splits until their first controls appear", async (t) => {
	const page = await pageStandIns({}, context);
	t.after(() => page.close(context));
	const listeners = t.mock.method(window.EventTarget.prototype, "addEventListener");
	const panes = (active: boolean) => (
		<>
			<FileWrap />
			<EndedTerminals />
			{[1, 2, 3, 4].map((id) => (
				<section key={id}>
					<div data-files-file={id}>
						<div data-files-shown={active ? "text" : "image"} data-files-status="shown">
							{active && (
								<div>
									<div data-files-numbered="">
										<pre data-files-gutter="">1</pre>
										<pre data-files-text="">example</pre>
									</div>
								</div>
							)}
						</div>
						<div data-files-foot="">
							<button data-files-download="" type="button">
								Download
							</button>
						</div>
					</div>
					<nav data-terminals-list="">
						<div>
							<button data-terminals-new="" type="button">
								New
							</button>
						</div>
						<div>
							<button type="button" data-terminals-kill="one">
								Close one
							</button>
							{active && (
								<button type="button" data-terminals-kill="two">
									Close two
								</button>
							)}
						</div>
					</nav>
				</section>
			))}
		</>
	);
	page.render(panes(false));
	const hosts = () => [
		...document.querySelectorAll("[data-quangthai-wrap-file], [data-terminals-list] > :first-child"),
	];
	await waitFor(() => assert.equal(hosts().length, 8));
	const original = hosts();
	assert.ok(!listeners.mock.calls.some((call) => original.some((host) => call.this === host)));
	const controls = () => document.querySelectorAll('[aria-label="Wrap lines"], [data-quangthai-close-terminals]');
	assert.equal(controls().length, 0);
	page.render(panes(true));
	await waitFor(() => assert.equal(controls().length, 8));
	assert.ok(original.every((host) => listeners.mock.calls.some((call) => call.this === host)));
	page.render(panes(false));
	await waitFor(() => assert.equal(controls().length, 0));
	assert.deepEqual(page.errors, []);
});
