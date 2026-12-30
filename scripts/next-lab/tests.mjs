import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { clean, shot } from "./captures.mjs";
import { suggestion } from "./mock.mjs";
export async function toggle(p, on) {
	await clean(p);
	await p.goto(`${p.url()}&modal=pi.chrome.me/preferences`);
	const row = p.locator("[data-next-prompt-setting]");
	await row.waitFor({ timeout: 7000 });
	await row.scrollIntoViewIfNeeded();
	await p.waitForTimeout(500);
	const sw = p.getByRole("switch", { name: /Suggest next prompt/ });
	const enabled = await sw.isChecked();
	console.log("enabled:", enabled);
	if (enabled !== on) {
		await sw.click();
		await p.waitForTimeout(700);
		assert.equal(await sw.isChecked(), on);
	}
	await row.screenshot({ path: `shots/next/setting-${on}-detail.png` });
	const box = await p.locator("[data-me]").first().boundingBox();
	await p.screenshot({
		path: `shots/next/setting-${on}-content.png`,
		clip: { ...box, x: box.x + 235, width: box.width - 235 },
	});
}

const ghost = "[data-quangthai-next-prompt]";
const field = "[data-composer] [role=textbox]";
export async function scenarios(p, stats, send, open, urls, mode) {
	const result = { mode, tests: [], stats };
	const file = `shots/next/e2e-${mode}-${Date.now()}.json`;
	const save = () => writeFileSync(file, JSON.stringify(result, null, 2));
	const test = async (name, run) => {
		const row = { name, status: "pending" };
		result.tests.push(row);
		try {
			await run();
			row.status = "pass";
		} catch (e) {
			row.status = "failed";
			row.reason = e.name;
			throw e;
		} finally {
			console.log(name, row.status);
			save();
		}
	};
	const g = p.locator(ghost),
		f = p.locator(field);
	const clear = async () => {
		await f.fill("");
		await p.waitForTimeout(350);
	};
	const absent = async () => {
		await p.waitForTimeout(300);
		assert.equal(await g.count(), 0);
	};
	const wait = async () => {
		await g.waitFor({ timeout: 7000 });
		assert.equal((await f.innerText()).trim(), "");
		assert(await p.locator("[data-composer] [aria-label=Send]").isDisabled());
	};
	const clearAndRestore = async () => {
		const count = stats.requests.length;
		await f.press("Control+a");
		await f.press("Backspace");
		await wait();
		assert.equal(await g.count(), 1);
		assert.equal(await g.locator("bdi").innerText(), suggestion);
		assert.equal(stats.requests.length, count);
	};
	const turn = async (kind = "normal") => {
		stats.mode = kind;
		const n = stats.requests.length;
		await send(p, "Improve the contrast of the interface.");
		await wait();
		assert.equal(stats.requests.length, n + 1);
		assert.equal(stats.requests.at(-1).tools, 0);
	};
	const until = async (fn) => {
		for (let i = 0; i < 150; i++) {
			if (fn()) return;
			await p.waitForTimeout(50);
		}
		throw Error("mock not reached");
	};
	await clean(p);
	await absent();
	if (mode === "actions") {
		await test("Tab and native caret", async () => {
			await turn();
			await f.evaluate((e) => {
				e.blur();
				e.focus();
			});
			const start = Date.now();
			for (const ms of [50, 600, 1100]) {
				await p.waitForTimeout(Math.max(0, start + ms - Date.now()));
				await p.screenshot({
					path: `shots/next/caret-${ms}.png`,
					caret: "initial",
					clip: await p.locator("[data-composer]").boundingBox(),
				});
			}
			await f.press("Tab");
			await absent();
			assert.equal((await f.innerText()).trim(), suggestion);
			await shot(p, "accepted");
			assert.equal(stats.turns, 1);
			await clearAndRestore();
			await f.press("Backspace");
			await wait();
			await f.press("Escape");
		});
		await test("Escape", async () => {
			await turn();
			await f.press("Escape");
			await absent();
			await f.press("x");
			await f.press("Backspace");
			await absent();
			await shot(p, "dismissed");
			assert.equal((await f.innerText()).trim(), "");
		});
		await test("Typing", async () => {
			await turn();
			await f.pressSequentially("Check");
			await absent();
			assert.equal((await f.innerText()).trim(), "Check");
			await shot(p, "typing");
			await clearAndRestore();
			await f.press("Escape");
		});
		await test("Long", async () => {
			await turn("long");
			await shot(p, "long");
			await f.press("Escape");
		});
		await test("IME via CDP", async () => {
			await turn();
			await f.focus();
			const c = await p.context().newCDPSession(p);
			await c.send("Input.imeSetComposition", { text: "Đ", selectionStart: 1, selectionEnd: 1 });
			await absent();
			await c.send("Input.insertText", { text: "Được" });
			assert.equal((await f.innerText()).trim(), "Được");
			await clearAndRestore();
			await f.press("Escape");
		});
		await test("paste", async () => {
			await turn();
			await f.focus();
			await p.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://127.0.0.1:8840" });
			await p.evaluate(() => navigator.clipboard.writeText("Sample text"));
			await p.keyboard.press("Control+v");
			await absent();
			assert.equal((await f.innerText()).trim(), "Sample text");
			await clear();
		});
		await test("history", async () => {
			await turn();
			await f.press("ArrowUp");
			await absent();
			assert.match(await f.innerText(), /contrast/);
			await clear();
		});
		for (const key of ["/", "@"])
			await test(key, async () => {
				await turn();
				await f.pressSequentially(key);
				await absent();
				assert.equal((await f.innerText()).trim(), key);
				assert.notEqual(await f.getAttribute("data-popup-open"), null);
				await f.press("Escape");
				await clear();
			});
		await test("reload", async () => {
			await turn();
			await p.reload();
			await f.waitFor();
			await p.waitForTimeout(1200);
			await absent();
		});
		await test("draft restore", async () => {
			await f.fill("Writing a draft");
			await p.waitForTimeout(950);
			await p.reload();
			await f.waitFor();
			await p.waitForTimeout(1300);
			await absent();
			assert.equal((await f.innerText()).trim(), "Writing a draft");
			await clear();
		});
	}
	if (mode === "touch") {
		await test("tap", async () => {
			await turn();
			await g.tap();
			await absent();
			assert.equal((await f.innerText()).trim(), suggestion);
			await shot(p, "tap");
			await clearAndRestore();
			await f.press("Escape");
		});
		await test("native space", async () => {
			await turn();
			await f.press("Space");
			await absent();
			assert.match(await f.innerText(), /^\s+$/u);
			await clear();
		});
	}
	if (mode === "diagnostics") {
		const preferences = async () => {
			// A full navigation would discard the page-local status. Open the native route in this document.
			await p.evaluate(() => {
				const url = `${location.href}&modal=pi.chrome.me/preferences`;
				history.pushState(history.state, "", url);
				dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
			});
		};
		await test("Preferences during generation: wait off-DOM and display once without a retry", async () => {
			stats.mode = "delayed";
			const count = stats.requests.length;
			await send(p, "Compare the layouts.");
			await until(() => stats.requests.length > count);
			await preferences();
			await p.getByText("Last prediction: Request in progress").waitFor();
			// Force a harmless composer observer callback while the native modal is open.
			await f.evaluate((el) => {
				const node = document.createComment("layout");
				el.closest("[data-composer]").append(node);
				node.remove();
			});
			await p.getByText("Last prediction: Suggestion ready — return to chat").waitFor({ timeout: 7500 });
			await absent();
			await p.goBack();
			await p.locator("[data-next-prompt-setting]").waitFor({ state: "hidden" });
			await wait();
			assert.equal(await g.count(), 1);
			assert.equal(stats.requests.length, count + 1);
			assert.equal(stats.requests[count].aborted, false);
			await f.press("Escape");
			await absent();
		});
		for (const [kind, expected] of [
			["normal", "Ready"],
			["none", "No suggestion"],
			["bad", "Output rejected"],
			["privacy", "Skipped (context or privacy check)"],
			["timeout", "Timed out"],
		]) {
			await test(kind, async () => {
				stats.mode = kind;
				const count = stats.requests.length;
				await send(p, kind === "privacy" ? "Explain the API key setting." : "Compare the layouts.");
				await p.locator("[data-composer-stop]").waitFor();
				await p.locator("[data-composer-stop]").waitFor({ state: "hidden" });
				if (kind === "normal") await wait();
				else await p.waitForTimeout(kind === "timeout" ? 11000 : 1000);
				assert.equal(stats.requests.length - count, kind === "privacy" ? 0 : 1);
				assert.equal(await g.count(), kind === "normal" ? 1 : 0);
				await preferences();
				await p.getByText(`Last prediction: ${expected}`).waitFor({ timeout: 4000 });
				await p.goBack();
				await p.locator("[data-next-prompt-setting]").waitFor({ state: "hidden" });
				await f.waitFor();
				if (await g.count()) await f.press("Escape");
			});
		}
	}
	if (mode === "errors") {
		for (const kind of ["rate", "unavailable", "timeout", "slow"])
			await test(kind, async () => {
				stats.mode = kind;
				const n = stats.requests.length;
				await send(p, `Sample ${kind}`);
				await until(() => stats.requests.length > n);
				if (kind === "slow") await f.fill("Still writing");
				await p.waitForTimeout(kind === "timeout" ? 11000 : 2400);
				await absent();
				assert.equal(stats.requests.length, n + 1);
				if (kind === "slow") {
					assert.equal((await f.innerText()).trim(), "Still writing");
					await clear();
				}
			});
		for (const kind of ["stop", "failure"])
			await test(kind, async () => {
				stats.mode = kind;
				const n = stats.requests.length;
				const previous = stats.turns;
				await send(p, "Check the response");
				const stop = p.locator("[data-composer-stop]");
				// An immediate mock HTTP 400 can finish before Edge paints Stop.
				await until(() => stats.turns > previous);
				if (kind === "stop") await stop.click();
				await stop.waitFor({ state: "hidden" });
				await p.waitForTimeout(900);
				await absent();
				assert.equal(stats.requests.length, n);
			});
	}
	if (mode === "races") {
		await test("multi-tab", async () => {
			const other = await open(p.url());
			await turn();
			await p.waitForTimeout(500);
			assert.equal(stats.requests.length, 1);
			assert.equal(await other.locator(ghost).count(), 1);
			await other.close();
			await f.press("Escape");
		});
		await test("switch during request", async () => {
			stats.mode = "slow";
			const n = stats.requests.length;
			await send(p, "Switch sessions");
			await until(() => stats.requests.length > n);
			await p.goto(urls[0]);
			await f.waitFor();
			await p.waitForTimeout(2100);
			await absent();
			assert.equal(stats.requests.length, n + 1);
		});
	}
	if (mode === "extra") {
		await test("panes", async () => {
			await p.getByRole("button", { name: "Add a view" }).first().click();
			await p.getByRole("menuitem", { name: "Files" }).click();
			await p.waitForTimeout(750);
			await f.click();
			await turn();
			assert.equal(await p.locator("[data-pane-group]:visible").count(), 2);
			await shot(p, "panes");
			await f.press("Escape");
		});
		await test("queue", async () => {
			stats.mode = "stop";
			const n = stats.requests.length;
			await send(p, "Start the test");
			await p.locator("[data-composer-stop]").waitFor();
			await f.fill("Add a sample");
			await f.press("Enter");
			await p.waitForTimeout(600);
			stats.mode = "normal";
			await p.waitForTimeout(6500);
			console.log("turns", stats.turns, "requests", stats.requests.length - n);
			assert.equal(stats.turns, 3);
			assert(stats.requests.length - n <= 1);
			await f.press("Escape");
		});
		await test("attachment", async () => {
			await turn();
			await p
				.locator("input[type=file]")
				.first()
				.setInputFiles({ name: "fixture.txt", mimeType: "text/plain", buffer: Buffer.from("Disposable test") });
			await absent();
			assert.match(await f.innerText(), /fixture\.txt/);
			await clear();
		});
	}
}
