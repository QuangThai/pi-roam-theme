import assert from "node:assert/strict";
import { it } from "node:test";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { pageStandIns } from "@earendil-works/pi-roam/v1/testing/page";
import { waitFor } from "@testing-library/dom";
import { ArchiveFoot } from "../sidebar/archive-foot.ts";

it("keeps Archive above the changing drawer footer in Places (Pi 1.11)", () => checkDrawer(false));
it("keeps Archive above the changing drawer footer in its own section (Pi 1.12)", () => checkDrawer(true));

async function checkDrawer(section: boolean) {
	const page = await pageStandIns(
		{
			tree: { workspace: ids.workspace("pi"), kind: ids.kind("pi.things.pi"), name: "Root", children: [] },
		},
		context,
	);
	const original = window.ResizeObserver;
	const watched = new Map<Element, () => void>();
	try {
		window.ResizeObserver = class implements ResizeObserver {
			private readonly callback: ResizeObserverCallback;
			constructor(callback: ResizeObserverCallback) {
				this.callback = callback;
			}
			observe(target: Element) {
				watched.set(target, () => this.callback([], this));
			}
			unobserve(target: Element) {
				watched.delete(target);
			}
			disconnect() {}
		};
		const row = <div data-coding-archive="">Archive</div>;
		page.render(
			<>
				<ArchiveFoot />
				<section data-coding-drawer="">
					<div data-coding-rail-scroll="">
						{section ? (
							<section data-coding-section="pi.coding.archive-section">{row}</section>
						) : (
							<div data-coding-level="">{row}</div>
						)}
					</div>
					<div data-coding-rail-foot="">Footer</div>
				</section>
			</>,
		);
		const archive = await page.screen.findByText("Archive");
		const footer = page.screen.getByText("Footer");
		const drawer = archive.closest<HTMLElement>("[data-coding-drawer]");
		assert.ok(drawer);
		Object.defineProperties(archive, { offsetParent: { value: drawer }, offsetHeight: { value: 36 } });
		let top = 760;
		drawer.getBoundingClientRect = () => ({ bottom: 800 }) as DOMRect;
		footer.getClientRects = () => ({ length: 1 }) as DOMRectList;
		footer.getBoundingClientRect = () => ({ top }) as DOMRect;
		const gap = () => drawer.style.getPropertyValue("--quangthai-archive-end");
		watched.get(archive)?.();
		assert.equal(gap(), "40px");
		top = 720;
		watched.get(footer)?.();
		assert.equal(gap(), "80px");
		footer.remove();
		await waitFor(() => assert.equal(gap(), "0px"));
		assert.equal(watched.has(footer), false);
	} finally {
		window.ResizeObserver = original;
		await page.close(context);
	}
}
