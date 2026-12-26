// Only publish a complete run. Failed or interrupted samples must not replace the last report input.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, renameSync, rmSync } from "node:fs";
import { open } from "node:fs/promises";
import { createInterface } from "node:readline";

const [metric, ...args] = process.argv.slice(2);
const jobs = {
	startup: ["startup"],
	performance: ["switch", "--profile", "--scroll"],
	memory: ["switch", "--scroll", ...(args.some((arg) => arg.startsWith("--minutes=")) ? [] : ["--minutes=60"])],
	mobile: ["mobile"],
	css: ["css"],
	background: ["background"],
	idle: ["idle"],
};
if (!Object.hasOwn(jobs, metric)) throw Error("Unknown benchmark");
const [script, ...options] = jobs[metric];
mkdirSync("shots/metrics", { recursive: true });
const output = `shots/metrics/${metric}.jsonl`;
const temp = `${output}.${process.pid}.tmp`;
const file = await open(temp, "wx");
try {
	const child = spawn(process.execPath, [`scripts/bench-${script}.mjs`, ...options, ...args], {
		stdio: ["ignore", "pipe", "inherit"],
	});
	const finished = once(child, "close");
	let count = 0;
	try {
		for await (const line of createInterface({ input: child.stdout, crlfDelay: Infinity })) {
			if (!line.trim()) continue;
			const sample = JSON.parse(line);
			await file.writeFile(`${JSON.stringify(sample)}\n`);
			count++;
			console.log(line);
		}
	} finally {
		if (child.exitCode === null && !child.stdout.readableEnded) child.kill();
	}
	const [code] = await finished;
	if (code !== 0 || !count) throw Error(`${metric} incomplete, previous results retained`);
	await file.close();
	renameSync(temp, output);
} finally {
	await file.close();
	rmSync(temp, { force: true });
}
