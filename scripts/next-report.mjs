// Aggregate only matching, complete runs; list every file and omission, never filter outliers.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const folder = "shots/next/";
const read = (f) => readFileSync(folder + f, "utf8");
const files = readdirSync(folder).sort();
function stats(values) {
	const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
	const n = sorted.length;
	if (!n) return null;
	const round = (x) => Number(x.toFixed(3));
	return {
		n,
		min: round(sorted[0]),
		median: round((sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2),
		max: round(sorted[n - 1]),
		p95: n >= 20 ? round(sorted[Math.ceil(n * 0.95) - 1]) : null,
	};
}
const report = {};
for (const phase of ["A", "B", "C"]) {
	const runs = [],
		profiles = [],
		omitted = [];
	for (const file of files.filter(
		(f) => f.endsWith(".json") && (f.startsWith(`bench-${phase}-`) || f.startsWith(`turns-${phase}-`)),
	)) {
		const data = JSON.parse(read(file));
		data.file = file;
		if (data.samples?.length === 10 && data.switches?.length === 22 && data.memory?.length === 13) runs.push(data);
		else if (data.rows?.length === 7) profiles.push(data);
		else omitted.push(file);
	}
	const samples = runs.flatMap((r) => r.samples.filter((s) => !s.warmup));
	const rows = profiles.flatMap((r) => r.rows.filter((s) => !s.warmup));
	const metrics = (items, keys) => Object.fromEntries(keys.map((k) => [k, stats(items.map((i) => i[k]))]));
	const background = `background-${phase}.jsonl`;
	const hidden = files.includes(background)
		? read(background)
				.trim()
				.split("\n")
				.filter(Boolean)
				.map((s) => JSON.parse(s))
				.filter((r) => r.hidden)
		: [];
	const startup = (cold) =>
		metrics(
			samples.filter((s) => s.cold === cold),
			["readyMs", "layoutMs", "styleMs", "taskMs", "cls", "requests", "jsBytes"],
		);
	report[phase] = {
		runs: runs.map((r) => r.file),
		profiles: profiles.map((r) => r.file),
		omitted,
		cold: startup(true),
		warm: startup(false),
		switchMs: stats(runs.flatMap((r) => r.switches.slice(2))),
		scrollFrameMs: stats(runs.flatMap((r) => r.scroll?.times ?? [])),
		idleTaskPct: stats(runs.map((r) => (100 * r.idle.taskMs) / r.idle.wallMs)),
		hiddenTaskPct: stats(hidden.map((r) => (100 * r.taskMs) / r.elapsedMs)),
		retention: runs.map((r) => ({ first: r.memory[0], warm: r.memory[2], last: r.memory.at(-1) })),
		turns: metrics(rows, [
			"x",
			"y",
			"TaskDuration",
			"ScriptDuration",
			"RecalcStyleDuration",
			"LayoutDuration",
			"predictions",
			"deltaHeight",
			"Tab",
			"requestMs",
			"afterResponseMs",
			"afterIdleMs",
		]),
		allRequests: profiles.flatMap((p) => p.rows).reduce((a, r) => a + r.predictions, 0),
	};
}
report.scenarios = files
	.filter((f) => /^e2e-.*\.json$/.test(f))
	.map((file) => ({ file, tests: JSON.parse(read(file)).tests }));
writeFileSync(`${folder}summary.json`, JSON.stringify(report, null, 2));
for (const p of ["A", "B", "C"]) {
	const r = report[p];
	console.log(p, r.runs.length, r.profiles.length, r.cold.readyMs, r.switchMs, r.turns.Tab);
}
