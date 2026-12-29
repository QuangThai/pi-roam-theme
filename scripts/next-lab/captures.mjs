import assert from "node:assert/strict";
export async function clean(p) {
	const side = p.locator("[data-coding-places]:visible");
	if (await side.count()) await p.getByRole("button", { name: "Collapse sidebar", exact: true }).first().click();
	await side.waitFor({ state: "hidden" });
	await p.waitForTimeout(650);
}
export async function shot(p, name) {
	await p.mouse.move(0, 0);
	await p.evaluate(() => document.fonts.ready.then(() => true));
	await p.waitForTimeout(270);
	if (await p.locator("[data-coding-places]:visible").count()) throw Error("Sidebar visible");
	const path = `shots/next/${name}`;
	const opts = { scale: "css", caret: "initial", animations: "disabled" };
	const image = await p.screenshot({ ...opts, path: `${path}.png` });
	assert.equal(image.readUInt32BE(16), p.viewportSize().width);
	assert.equal(image.readUInt32BE(20), 820);
	await p
		.locator("[data-composer]")
		.first()
		.screenshot({ ...opts, path: `${path}-detail.png` });
}
export async function series(p, label, mobile = false) {
	await clean(p);
	const cdp = await p.context().newCDPSession(p);
	for (const [width, deviceScaleFactor] of [
		[1360, 1],
		[1024, 1.25],
		[1920, 1],
		[768, 1.5],
		[430, 2],
		[390, 2],
		[320, 1],
	]) {
		if (width < 768 !== mobile) continue;
		await p.setViewportSize({ width, height: 820 });
		await cdp.send("Emulation.setDeviceMetricsOverride", {
			width,
			height: 820,
			deviceScaleFactor,
			mobile: width < 768,
		});
		await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: width < 768 });
		for (const colorScheme of ["dark", "light"]) {
			await p.emulateMedia({ colorScheme });
			await p.evaluate((s) => {
				document.documentElement.dataset.colorScheme = s;
			}, colorScheme);
			await p.locator("[data-composer] [role=textbox]").focus();
			await p.waitForTimeout(320);
			console.log(
				width,
				colorScheme,
				await p.evaluate(() => [
					document.documentElement.dataset.colorScheme,
					getComputedStyle(document.body).backgroundColor,
					document.querySelectorAll("[data-quangthai-next-prompt]").length,
				]),
			);
			assert.equal(await p.locator("[data-quangthai-next-prompt]").count(), Number(label === "after"));
			assert.equal(await p.evaluate(() => innerWidth), width);
			await shot(p, `${label}-${width}-${colorScheme}`);
		}
	}
}
