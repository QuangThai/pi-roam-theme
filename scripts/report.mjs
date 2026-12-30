// Generate a private, self-contained report. Never serialize a session manifest or a whole JSONL row.
import {
	closeSync,
	existsSync,
	lstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	readFileSync,
	readSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";

const root = "shots";
const alerts = [];
const fmt = (value) => (Number.isFinite(value) ? value.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—");
const count = (items, test, description) => {
	const n = items.filter(test).length;
	if (n) alerts.push(`${fmt(n)} ${description}`);
};

function read(name, folder = "metrics") {
	const file = join(root, folder, `${name}.jsonl`);
	if (!existsSync(file)) return [];
	const data = readFileSync(file);
	// Windows PowerShell redirects stdout as UTF-16LE by default.
	const text = data.toString(data[0] === 255 && data[1] === 254 ? "utf16le" : "utf8");
	const rows = [];
	let skipped = 0;
	for (const line of text.split(/\r?\n/)) {
		if (!line.trim()) continue;
		try {
			const row = JSON.parse(line.trim());
			if (row && typeof row === "object" && !Array.isArray(row)) rows.push(row);
			else skipped++;
		} catch {
			skipped++;
		}
	}
	if (skipped) alerts.push(`Skipped ${skipped} invalid lines in ${name}.jsonl`);
	return rows;
}

function median(values) {
	const numbers = values.filter(Number.isFinite).sort((a, b) => a - b);
	const half = Math.floor(numbers.length / 2);
	return numbers.length % 2 ? numbers[half] : (numbers[half - 1] + numbers[half]) / 2;
}

// Only fixed labels, numeric fields and explicitly mapped enum values can reach this template.
function chart(title, description, rows, label, columns) {
	const groups = Map.groupBy(rows, label);
	const values = Array.from(groups, ([name, items]) => [
		name,
		items.length,
		...Object.values(columns).map((key) => median(items.map((row) => row[key]))),
	]);
	const max = Math.max(0, ...values.map((row) => row[2]).filter(Number.isFinite));
	const body = values
		.map(
			([name, n, ...numbers]) =>
				`<tr><th scope="row">${name}</th><td>${fmt(n)}</td>${numbers
					.map((v, i) => {
						const bar =
							i === 0 && max && Number.isFinite(v) ? ` style="--bar:${Math.max(0, (100 * v) / max)}%"` : "";
						return `<td${bar}>${fmt(v)}</td>`;
					})
					.join("")}</tr>`,
		)
		.join("");
	return `<section><h2>${title}</h2>${
		body
			? `<p>${description}</p><div class="scroll"><table><thead><tr><th>Group</th><th>Samples</th>${Object.keys(
					columns,
				)
					.map((key) => `<th>${key}</th>`)
					.join("")}</tr></thead><tbody>${body}</tbody></table></div>`
			: "<p>No samples yet.</p>"
	}</section>`;
}

function trend(samples) {
	const rows = samples.filter((row) => Number.isFinite(row.memory?.heapMiB));
	if (!rows.length) return "<section><h2>Memory after garbage collection</h2><p>No samples yet.</p></section>";
	const first = rows[0].memory;
	const last = rows.at(-1).memory;
	const elapsed = rows.at(-1).elapsedMs;
	const sizes = rows.map((r) => r.memory.heapMiB);
	const lo = Math.floor(Math.min(...sizes));
	const hi = Math.max(lo + 1, Math.ceil(Math.max(...sizes)));
	const points = sizes
		.map(
			(v, i) =>
				`${((600 * i) / Math.max(1, sizes.length - 1)).toFixed(2)},${(105 - (100 * (v - lo)) / (hi - lo)).toFixed(2)}`,
		)
		.join(" ");
	return `<section><h2>Memory after garbage collection</h2>
	<p>${fmt(rows.length)} samples in chronological order${Number.isFinite(elapsed) ? ` over ${fmt(elapsed / 60000)} minutes` : ""}, including the warm-up. The vertical axis runs from ${fmt(lo)} to ${fmt(hi)} MiB.</p>
	<svg viewBox="0 0 600 110" role="img" aria-label="JavaScript heap over time"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${points}"/></svg>
	<p>First → last · Heap <b>${fmt(first.heapMiB)} → ${fmt(last.heapMiB)} MiB</b> · Nodes <b>${fmt(first.nodes)} → ${fmt(last.nodes)}</b> · Listeners <b>${fmt(first.listeners)} → ${fmt(last.listeners)}</b></p></section>`;
}

const startup = read("startup");
const mobile = read("mobile");
const memory = read("memory");
const sessions = read("performance");
const idle = read("idle");
const background = read("background");
const css = read("css");
const zoom = read("zoom");
count(startup, (r) => r.errors > 0, "startup runs with page errors");
count(mobile, (r) => r.overflowPx > 0 || r.drawerOverflowPx > 0, "mobile runs with horizontal overflow");
count(zoom, (r) => r.overflow > 0 || r.composerVisible === false, "zoom tests with overflow or a hidden composer");
count(zoom, (r) => r.changedPixels > 0, "zoom tests that differed from the baseline screenshot");
count(
	[...mobile, ...sessions, ...memory],
	(r) => Math.abs(r.bottomPx ?? r.bottom ?? 0) > 1,
	"scroll tests that did not reach the bottom",
);
const names = new Map(
	Object.entries({
		desktop: "Desktop",
		laptop: "Laptop",
		mobile: "Mobile",
		fast3g: "Fast 3G",
		slow4g: "Slow 4G",
		home: "Home",
		chat: "Chat",
		settings: "Settings",
		before: "Before hiding",
		hidden: "Hidden tab",
		after: "Visible again",
		files: "Files",
		inbox: "Inbox",
		terminal: "Terminal",
		code: "Code",
		composer: "Composer",
	}),
);
// Compare only equivalent groups with enough samples. Warn for review, never fail on timing noise.
function checkTiming(metric, rows, group, field, label) {
	const previous = read(metric, "metrics-baseline");
	if (!previous.length) return;
	const collect = (data) =>
		Map.groupBy(
			data.filter((r) => Number.isFinite(r[field]) && (metric !== "performance" || r.round > 0)),
			group,
		);
	const baseline = collect(previous);
	for (const [key, batch] of collect(rows)) {
		const prior = baseline.get(key);
		if (!prior || prior.length < 5 || batch.length < 5) continue;
		const old = median(prior.map((r) => r[field]));
		const now = median(batch.map((r) => r[field]));
		if (old > 0 && now > old * 1.2)
			alerts.push(`${label} · ${key} · ${fmt(old)} → ${fmt(now)} ms. Repeat the test under the same conditions.`);
	}
}
checkTiming("startup", startup, (r) => names.get(r.profile) ?? "Other", "readyMs", "Startup");
checkTiming("performance", sessions, (r) => `Session ${fmt(r.session + 1)}`, "content", "Session switching");
checkTiming("mobile", mobile, (r) => `${fmt(r.width)} px · ${fmt(r.cpu)}×`, "frame95Ms", "Scroll P95");
const phase = (rows) => rows.map((r) => ({ ...r, busy: r.elapsedMs > 0 ? (r.taskMs * 100) / r.elapsedMs : undefined }));
const cpu = { "Task time (%)": "busy", "Heap (MiB)": "heapMiB", Nodes: "nodes", Listeners: "listeners" };
const panels = [
	chart(
		"Cold start",
		"Time until the composer appears and time to first contentful paint (FCP).",
		startup,
		(r) => `${names.get(r.profile) ?? "Other"} · ${fmt(r.cpu)}×`,
		{
			"Composer ready (ms)": "readyMs",
			"FCP (ms)": "fcpMs",
			"JS (ms)": "scriptMs",
			"CSS (ms)": "styleMs",
			"Transferred (KiB)": "resourceKiB",
		},
	),
	chart(
		"Session switching",
		"Time from the click to the first frame showing the conversation. Excludes the warm-up run.",
		sessions.filter((r) => r.round > 0),
		(r) => `Session ${fmt(r.session + 1)}`,
		{
			"Content (ms)": "content",
			"Task time (ms)": "TaskMs",
			"JS (ms)": "ScriptMs",
			"CSS (ms)": "RecalcStyleMs",
			"Layout (ms)": "LayoutMs",
		},
	),
	chart(
		"Mobile",
		"Grouped by width in CSS pixels and CPU throttling factor. P95 is the 95th percentile of frame intervals during a scroll.",
		mobile,
		(r) => `${fmt(r.width)} px · ${fmt(r.cpu)}×`,
		{
			"P95 (ms)": "frame95Ms",
			"Open menu (ms)": "drawerOpenMs",
			"Close menu (ms)": "drawerCloseMs",
			"Task time (ms)": "taskMs",
			"Overflow (px)": "overflowPx",
		},
	),
	trend(memory.length ? memory : sessions),
	chart(
		"Background tab",
		"Percentage of each sample the browser spent running tasks.",
		phase(background),
		(r) => names.get(r.phase) ?? "Other",
		cpu,
	),
	chart(
		"Idle page",
		"Percentage of time spent running tasks without user interaction.",
		phase(idle),
		() => "Visible",
		cpu,
	),
	chart(
		"CSS selectors",
		"Measured during forced style recalculation with tracing enabled.",
		css,
		(r) => names.get(r.surface) ?? "Other",
		{ Attempts: "attempts", Matches: "matches", Elements: "elements", "Time (µs)": "selectorUs" },
	),
].join("");

function isPNG(file) {
	const fd = openSync(file, "r");
	try {
		const signature = Buffer.alloc(8);
		return readSync(fd, signature) === 8 && signature.toString("hex") === "89504e470d0a1a0a";
	} finally {
		closeSync(fd);
	}
}

// Ignore old PNGs left over from a previous capture with different options.
function pairs(kind) {
	const dir = join(root, `visual-${kind}`);
	const manifest = join(dir, "baseline", "session.json");
	let run;
	if (existsSync(manifest)) {
		try {
			run = JSON.parse(readFileSync(manifest, "utf8").trim());
		} catch {
			alerts.push(`Could not read screenshot metadata for ${kind}`);
			return [];
		}
	}
	const files = new Set();
	for (const side of ["baseline", "compare"]) {
		const folder = join(dir, side);
		if (existsSync(folder))
			for (const f of readdirSync(folder, { withFileTypes: true })) if (f.isFile()) files.add(f.name);
	}
	const items = [];
	for (const file of [...files].sort()) {
		const match = /^(?:([a-z0-9-]+)-)?(light|dark)-(\d{2,4})\.png$/.exec(file);
		if (!match) continue;
		const [, part, scheme, size] = match;
		const zoom = kind === "zoom";
		const sizes = zoom ? run?.levels : run?.widths;
		if (Array.isArray(sizes) && !sizes.includes(Number(size))) continue;
		const choices = kind === "surfaces" ? run?.surfaces : run?.palettes;
		if (run && !(Array.isArray(choices) ? choices : [undefined]).includes(part)) continue;
		const group = zoom ? "Zoom" : (names.get(part) ?? part ?? "Chat");
		const name = `${group} · ${scheme === "light" ? "Light" : "Dark"} · ${size}${zoom ? "%" : " px"}`;
		const a = join(dir, "baseline", file);
		const b = join(dir, "compare", file);
		const left = lstatSync(a, { throwIfNoEntry: false });
		const right = lstatSync(b, { throwIfNoEntry: false });
		if (!left?.isFile() || !right?.isFile() || left.mtimeMs > right.mtimeMs) {
			items.push({ name, missing: true });
			continue;
		}
		if (!isPNG(a) || !isPNG(b)) {
			items.push({ name, missing: true });
			continue;
		}
		items.push({ name, a, b });
	}
	return items;
}

const pictures = ["surfaces", "regression", "zoom"].flatMap(pairs);
count(pictures, (p) => p.missing, "screenshot pairs missing, invalid or awaiting recapture");
const complete = pictures.filter((p) => !p.missing);
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<title>Pi Roam · Theme checks</title>
<style>
:root{color-scheme:light dark;--paper:#f5f8fc;--text:#14253c;--muted:#4f6378;--ink:#086f6a;--wash:#daefeb;--line:#cfdbe4;--warn:#9b3714}
@media(prefers-color-scheme:dark){:root{--paper:#111c29;--text:#ebf1fc;--muted:#a6bdd0;--ink:#74dbcd;--wash:#1a3e42;--line:#354758;--warn:#ffad83}}
body{margin:0 auto;max-width:1060px;padding:clamp(12px,4vw,52px);font:15px/1.6 system-ui,sans-serif;background:var(--paper);color:var(--text);font-variant-numeric:tabular-nums}
header{display:flex;align-items:center;gap:15px;justify-content:space-between;flex-wrap:wrap}h1{font-size:clamp(24px,4vw,38px);letter-spacing:-.03em;line-height:1.15;margin:0}
h2{font-size:21px;margin:0}p,small{color:var(--muted)}p{margin:4px 0 14px}b{color:var(--text)}.warn{color:var(--warn);font-weight:600}
section{border-top:1px solid var(--line);margin:28px 0;padding-top:18px}svg{color:var(--ink);width:100%;max-height:200px}
.scroll{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:14px}th,td{border-bottom:1px solid var(--line);padding:10px 12px;text-align:right}
thead th{font-weight:500;color:var(--muted)}th:first-child{text-align:left}td[style]{background:linear-gradient(to right,var(--wash) var(--bar),transparent var(--bar));font-weight:700}
select,button{font:inherit;padding:6px 10px;border-radius:8px;border:1px solid var(--line);background:var(--paper);color:var(--text);max-width:100%}
button{cursor:pointer}button:focus-visible,select:focus-visible{outline:3px solid var(--ink)}
#images{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:14px}figure{margin:0;min-width:0}img{width:100%;height:auto;display:block;margin-top:6px}
#images.full{grid-template-columns:1fr}#images.full img{width:auto;max-width:100%}
@media(max-width:650px){#images{grid-template-columns:1fr}th,td{padding:8px}}
</style>
<header><h1>Pi Roam · Theme checks</h1><small>${new Date().toLocaleString("en-US")} · Internal use only</small></header>
<p>Screenshots may contain personal information. Keep this file on your device. Tables show group medians. A dash (—) indicates missing data.</p>
${alerts.length ? `<ul class="warn">${alerts.map((s) => `<li>${s}</li>`).join("")}</ul>` : ""}
<section><h2>Visual comparison</h2>
<p id="result" role="status">${complete.length ? `Checking screenshot pairs: ${complete.length}…` : "No valid screenshot pairs yet."}</p>
<div id="viewer" hidden>
<header><select id="pick" aria-label="Select a screenshot pair"></select><label id="filter" hidden><input type="checkbox" id="issues"> Show only pairs that need review</label><button id="expand" type="button" aria-pressed="false">View full size</button></header>
<div id="images"><figure><figcaption>Before</figcaption><img id="left" alt="Screenshot before optimization"></figure><figure><figcaption>After</figcaption><img id="right" alt="Screenshot after optimization"></figure></div>
</div></section>
${panels}
<script>
const shots=[/*PAIRS*/];
const el=id=>document.getElementById(id);
const pick=el("pick");
const url=png=>"data:image/png;base64,"+png;
function show(){
	const shot=shots[Number(pick.value)];
	el("left").src=url(shot.a);
	el("right").src=url(shot.b||shot.a);
}
el("expand").onclick=()=>{
	const full=el("images").classList.toggle("full");
	el("expand").setAttribute("aria-pressed",String(full));
	el("expand").textContent=full?"Fit to width":"View full size";
};
async function decode(png){
	const img=new Image();
	img.src=url(png);
	await img.decode();
	const canvas=document.createElement("canvas");
	canvas.width=img.naturalWidth;
	canvas.height=img.naturalHeight;
	const ctx=canvas.getContext("2d");
	ctx.drawImage(img,0,0);
	const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
	canvas.width=canvas.height=0;
	return pixels;
}
async function check(){
	if(!shots.length)return;
	for(const [i,shot] of shots.entries())pick.add(new Option(shot.name,i));
	pick.onchange=show;
	el("viewer").hidden=false;
	show();
	let issues=0;
	for(const [i,shot] of shots.entries()){
		let status="Match";
		if(shot.b)try{
			const a=await decode(shot.a),b=await decode(shot.b);
			if(a.width!==b.width||a.height!==b.height)status="Size mismatch";
			else{
				const left=new Uint32Array(a.data.buffer),right=new Uint32Array(b.data.buffer);
				let n=0;
				for(let j=0;j<left.length;j++)if(left[j]!==right[j])n++;
				if(n)status=n.toLocaleString("en-US")+" differing pixels";
			}
		}catch{status="Could not read screenshot"}
		if(status!=="Match")issues++;
		pick.options[i].textContent=shot.name+" · "+status;
	}
	el("result").textContent=(shots.length-issues)+"/"+shots.length+" pairs matched pixel for pixel. "+(issues?issues+" to review.":"");
	if(issues){
		el("result").className="warn";
		el("filter").hidden=false;
		const options=Array.from(pick.options);
		el("issues").onchange=()=>{
			const current=pick.value;
			const shown=options.filter(o=>!el("issues").checked||!o.textContent.endsWith(" · Match"));
			pick.replaceChildren(...shown);
			pick.value=shown.find(o=>o.value===current)?.value??shown[0].value;
			show();
		};
	}
}
check();
</script></html>`;

mkdirSync(root, { recursive: true });
const output = join(root, "report.html");
// Stream one pair at a time. Embedding all 21 palettes at once can triple peak memory.
const [head, tail] = html.split("/*PAIRS*/");
const fd = openSync(output, "w");
try {
	writeFileSync(fd, head);
	for (const [i, { name, a, b }] of complete.entries()) {
		const left = readFileSync(a);
		const right = readFileSync(b);
		if (i) writeFileSync(fd, ",");
		writeFileSync(
			fd,
			JSON.stringify({
				name,
				a: left.toString("base64"),
				b: left.equals(right) ? null : right.toString("base64"),
			}).replaceAll("<", "\\u003c"),
		);
	}
	writeFileSync(fd, tail);
} finally {
	closeSync(fd);
}
console.log(`${output} · ${complete.length} screenshot pairs · ${alerts.length} data warnings`);
