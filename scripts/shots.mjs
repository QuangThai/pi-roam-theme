// Pictures of theme-lab, with the theme and without it, light and dark, into shots/ (git-ignored):
//   npm run shots -- [<name>=<path> ...]
// It signs in with a link theme-lab prints for this machine's owner, keeps that sign-in in shots/, and prints neither.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ORIGIN = "http://127.0.0.1:8810";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "shots");
const state = join(out, "signed-in.json");
mkdirSync(out, { recursive: true });
const wanted = process.argv.slice(2).map((word) => word.split(/=(.*)/s).slice(0, 2));
const pages =
	wanted.length > 0
		? wanted
		: [
				["home", "/"],
				["coding", "/?app=pi.coding.app"],
			];

const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
	const signedIn = async () => {
		const context = await browser.newContext({ storageState: existsSync(state) ? state : undefined });
		const page = await context.newPage();
		await page.goto(ORIGIN);
		await page.waitForTimeout(2500);
		if ((await page.locator("text=/Welcome|What do you want/").count()) === 0) {
			const said = spawnSync(process.execPath, [join(root, "scripts", "lab.mjs"), "link"], { encoding: "utf8" });
			const link = /http:\/\/127\.0\.0\.1:8810\/\S+/.exec(said.stdout + said.stderr)?.[0];
			if (link === undefined) throw new Error("theme-lab printed no link: is it running?");
			await page.goto(link);
			await page.waitForTimeout(4000);
		}
		await context.storageState({ path: state });
		await context.close();
	};
	await signedIn();
	const shoot = async (scheme) => {
		const context = await browser.newContext({
			storageState: state,
			colorScheme: scheme,
			viewport: { width: 1360, height: 820 },
		});
		const page = await context.newPage();
		for (const [name, path] of pages) {
			await page.goto(ORIGIN + path);
			await page.waitForTimeout(3000);
			await page.screenshot({ path: join(out, `${name}-${scheme}-after.png`) });
			const off = await page.evaluate(() => {
				const own = [...document.styleSheets].filter((sheet) => {
					try {
						return [...sheet.cssRules].some((rule) => rule.cssText.includes("--th-"));
					} catch {
						return false;
					}
				});
				for (const sheet of own) sheet.disabled = true;
				return own.length;
			});
			await page.waitForTimeout(300);
			await page.screenshot({ path: join(out, `${name}-${scheme}-before.png`) });
			console.log(`${name} ${scheme}: theme sheets ${off}`);
		}
		await context.close();
	};
	await Promise.all([shoot("light"), shoot("dark")]);
} finally {
	await browser.close();
}
