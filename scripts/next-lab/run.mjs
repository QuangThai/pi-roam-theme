import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { series } from "./captures.mjs";
import { mock } from "./mock.mjs";
import { profile } from "./profile.mjs";
import { scenarios, toggle } from "./tests.mjs";

const mode = process.argv[2];
const out = "shots/next";
mkdirSync(out, { recursive: true });
const sessions = `${out}/sessions.json`;
const urls = existsSync(sessions) ? JSON.parse(readFileSync(sessions, "utf8")) : [];
const origin = "http://127.0.0.1:8840";
const browser = await chromium.launch({ channel: "msedge" });
const { stats, close } = await mock();
const field = "[data-composer] [role=textbox]";
const model = "[data-composer] button[aria-label=Model]";
const mockName = "PromptLab Mock";
function check(url) {
	const u = new URL(url);
	assert.equal(u.origin, origin);
	assert(
		!u.username && !u.password && !u.hash && !/token|sign-in/i.test(u.search) && u.search.includes("pi.coding.app"),
	);
}
async function open(url, width = 1360, scheme = "dark", scale = 1, touch = width < 768) {
	check(url);
	const p = await browser.newPage({
		storageState: "shots/signed-in.json",
		viewport: { width, height: 820 },
		colorScheme: scheme,
		deviceScaleFactor: scale,
		hasTouch: touch,
		isMobile: touch,
	});
	p.setDefaultTimeout(14000);
	await p.goto(url);
	await p.locator(field).first().waitFor();
	await p.waitForTimeout(600);
	return p;
}
async function send(p, text) {
	await p.locator(model).filter({ hasText: mockName }).waitFor();
	assert.equal(await p.locator(model).count(), 1);
	const f = p.locator(field);
	assert.equal((await f.innerText()).trim(), "");
	await f.fill(text);
	await p.waitForTimeout(250);
	assert.equal((await p.locator(model).innerText()).split("\n")[0].trim(), mockName);
	await p.locator("[data-composer] [aria-label=Send]").click();
}
async function seed(n, capture = false, mobile = false) {
	stats.mode = n < 2 ? "scroll" : "normal";
	const p = await open(`${origin}/?app=pi.coding.app`, 1360, "dark", 1, mobile);
	const project = p.locator("[data-coding-row]").filter({ hasText: /^Project$/ });
	await project.first().waitFor();
	assert.equal(await project.count(), 1);
	await project.click();
	await p.getByText("Change folder", { exact: true }).click();
	await p.getByText("PromptLab", { exact: true }).first().waitFor();
	await p.keyboard.press("Escape");
	await p.waitForTimeout(800);
	await p.locator(model).click();
	await p.waitForTimeout(500);
	const pick = p.getByText(mockName, { exact: true }).last();
	if (!(await pick.isVisible())) {
		await p.locator("input[placeholder*=Search]:visible").last().fill("PromptLab");
	}
	await p.waitForTimeout(400);
	await p.getByText("127.0.0.1:18842", { exact: true }).click();
	await p.waitForTimeout(1100);
	if (mobile) {
		await p.setViewportSize({ width: 390, height: 820 });
		await p.waitForTimeout(700);
	}
	await send(p, n < 2 ? `Readability report ${n + 1}` : "Cải thiện độ tương phản của giao diện.");
	console.log("sent");
	await p.waitForTimeout(capture ? 2300 : 5000);
	console.log("turns", stats.turns);
	await p
		.getByText(n < 2 ? "Section 48" : /Đã cải thiện/)
		.last()
		.waitFor();
	check(p.url());
	urls.push(p.url());
	writeFileSync(sessions, JSON.stringify(urls));
	if (capture) return p;
	await p.close();
}
try {
	if (["extra", "actions", "touch", "errors", "races", "diagnostics"].includes(mode)) {
		const p = await open(urls[mode === "extra" ? 5 : 3], mode === "touch" ? 390 : 1360);
		await scenarios(p, stats, send, open, urls, mode);
	}
	if (["after", "mobile"].includes(mode)) {
		const p = await seed(urls.length, true, mode === "mobile");
		await p.locator("[data-quangthai-next-prompt]").waitFor({ timeout: 4000 });
		await series(p, "after", mode === "mobile");
	}
	if (["on", "off"].includes(mode)) await toggle(await open(urls[2]), mode === "on");
	if (["A", "B", "C"].includes(mode)) {
		await seed(urls.length);
		await profile(await open(urls.at(-1)), mode, stats, send);
	}
	if (mode === "before") {
		await series(await open(urls[2]), "before");
		await series(await open(urls[2], 390), "before", true);
	}
	if (mode === "seed") for (let n = urls.length; n < 3; n++) await seed(n);
} catch (e) {
	console.error("Lab failed", e.name, "turns", stats.turns, "predictions", stats.requests.length);
	process.exitCode = 1;
} finally {
	close();
	await browser.close();
}
