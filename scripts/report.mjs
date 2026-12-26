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
const fmt = (value) => (Number.isFinite(value) ? value.toLocaleString("vi-VN", { maximumFractionDigits: 2 }) : "—");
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
	if (skipped) alerts.push(`Bỏ qua ${skipped} dòng không hợp lệ trong ${name}.jsonl`);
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
			? `<p>${description}</p><div class="scroll"><table><thead><tr><th>Nhóm</th><th>Mẫu</th>${Object.keys(columns)
					.map((key) => `<th>${key}</th>`)
					.join("")}</tr></thead><tbody>${body}</tbody></table></div>`
			: "<p>Chưa có mẫu.</p>"
	}</section>`;
}

function trend(samples) {
	const rows = samples.filter((row) => Number.isFinite(row.memory?.heapMiB));
	if (!rows.length) return "<section><h2>Bộ nhớ sau thu gom rác</h2><p>Chưa có mẫu.</p></section>";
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
	return `<section><h2>Bộ nhớ sau thu gom rác</h2>
	<p>${fmt(rows.length)} mẫu theo thứ tự đo${Number.isFinite(elapsed) ? ` trong ${fmt(elapsed / 60000)} phút` : ""}, tính cả lượt mở đầu. Trục dọc từ ${fmt(lo)} đến ${fmt(hi)} MiB.</p>
	<svg viewBox="0 0 600 110" role="img" aria-label="Heap JavaScript theo thứ tự đo"><polyline fill="none" stroke="currentColor" stroke-width="2" points="${points}"/></svg>
	<p>Đầu → cuối · Heap <b>${fmt(first.heapMiB)} → ${fmt(last.heapMiB)} MiB</b> · Node <b>${fmt(first.nodes)} → ${fmt(last.nodes)}</b> · Listener <b>${fmt(first.listeners)} → ${fmt(last.listeners)}</b></p></section>`;
}

const startup = read("startup");
const mobile = read("mobile");
const memory = read("memory");
const sessions = read("performance");
const idle = read("idle");
const background = read("background");
const css = read("css");
const zoom = read("zoom");
count(startup, (r) => r.errors > 0, "lượt khởi động có lỗi trang");
count(mobile, (r) => r.overflowPx > 0 || r.drawerOverflowPx > 0, "lượt bị tràn ngang trên điện thoại");
count(zoom, (r) => r.overflow > 0 || r.composerVisible === false, "lượt thu phóng bị tràn hoặc mất ô soạn tin");
count(zoom, (r) => r.changedPixels > 0, "lượt thu phóng khác ảnh gốc");
count([...mobile, ...sessions, ...memory], (r) => Math.abs(r.bottomPx ?? r.bottom ?? 0) > 1, "lượt cuộn không về cuối");
const names = new Map(
	Object.entries({
		desktop: "Desktop",
		laptop: "Laptop",
		mobile: "Điện thoại",
		fast3g: "Fast 3G",
		slow4g: "Slow 4G",
		home: "Trang chủ",
		chat: "Hội thoại",
		settings: "Cài đặt",
		before: "Trước khi ẩn",
		hidden: "Tab ẩn",
		after: "Hiện lại",
		files: "Tệp",
		inbox: "Hộp thư",
		terminal: "Terminal",
		code: "Mã",
		composer: "Ô soạn tin",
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
			alerts.push(`${label} · ${key} · ${fmt(old)} → ${fmt(now)} ms. Kiểm tra lại trong cùng điều kiện.`);
	}
}
checkTiming("startup", startup, (r) => names.get(r.profile) ?? "Khác", "readyMs", "Khởi động");
checkTiming("performance", sessions, (r) => `Phiên ${fmt(r.session + 1)}`, "content", "Chuyển phiên");
checkTiming("mobile", mobile, (r) => `${fmt(r.width)} px · ${fmt(r.cpu)}×`, "frame95Ms", "Cuộn P95");
const phase = (rows) => rows.map((r) => ({ ...r, busy: r.elapsedMs > 0 ? (r.taskMs * 100) / r.elapsedMs : undefined }));
const cpu = { "Tác vụ (%)": "busy", "Heap (MiB)": "heapMiB", Node: "nodes", Listener: "listeners" };
const panels = [
	chart(
		"Khởi động lạnh",
		"Thời gian đến khi thấy ô soạn tin và lần vẽ nội dung đầu tiên (FCP).",
		startup,
		(r) => `${names.get(r.profile) ?? "Khác"} · ${fmt(r.cpu)}×`,
		{
			"Soạn tin (ms)": "readyMs",
			"FCP (ms)": "fcpMs",
			"JS (ms)": "scriptMs",
			"CSS (ms)": "styleMs",
			"Tải (KiB)": "resourceKiB",
		},
	),
	chart(
		"Chuyển phiên",
		"Từ lúc nhấn đến khung hình có hội thoại. Bỏ lượt mở đầu.",
		sessions.filter((r) => r.round > 0),
		(r) => `Phiên ${fmt(r.session + 1)}`,
		{
			"Nội dung (ms)": "content",
			"Tác vụ (ms)": "TaskMs",
			"JS (ms)": "ScriptMs",
			"CSS (ms)": "RecalcStyleMs",
			"Bố cục (ms)": "LayoutMs",
		},
	),
	chart(
		"Điện thoại",
		"Chiều rộng CSS và mức làm chậm CPU. P95 là khoảng cách giữa các khung hình trong một lượt cuộn.",
		mobile,
		(r) => `${fmt(r.width)} px · ${fmt(r.cpu)}×`,
		{
			"P95 (ms)": "frame95Ms",
			"Mở menu (ms)": "drawerOpenMs",
			"Đóng (ms)": "drawerCloseMs",
			"Tác vụ (ms)": "taskMs",
			"Tràn (px)": "overflowPx",
		},
	),
	trend(memory.length ? memory : sessions),
	chart(
		"Tab nền",
		"Tỷ lệ thời gian trình duyệt xử lý tác vụ trong mỗi mẫu.",
		phase(background),
		(r) => names.get(r.phase) ?? "Khác",
		cpu,
	),
	chart("Trang nghỉ", "Tỷ lệ thời gian xử lý tác vụ khi không tương tác.", phase(idle), () => "Đang hiện", cpu),
	chart(
		"Selector CSS",
		"Dữ liệu khi ép trình duyệt tính lại style và bật theo dõi.",
		css,
		(r) => names.get(r.surface) ?? "Khác",
		{ "Lượt xét": "attempts", Khớp: "matches", "Phần tử": "elements", "Thời gian (µs)": "selectorUs" },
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
			alerts.push(`Không đọc được thông tin ảnh ${kind}`);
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
		const group = zoom ? "Thu phóng" : (names.get(part) ?? part ?? "Hội thoại");
		const name = `${group} · ${scheme === "light" ? "Sáng" : "Tối"} · ${size}${zoom ? "%" : " px"}`;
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
count(pictures, (p) => p.missing, "cặp ảnh thiếu, không hợp lệ hoặc chưa chụp lại");
const complete = pictures.filter((p) => !p.missing);
const html = `<!doctype html>
<html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<title>Pi Roam · Kiểm tra theme</title>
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
<header><h1>Pi Roam · Kiểm tra theme</h1><small>${new Date().toLocaleString("vi-VN")} · Dùng nội bộ</small></header>
<p>Ảnh có thể chứa dữ liệu cá nhân. Giữ tệp trên máy. Các bảng hiển thị trung vị theo nhóm, dấu — chỉ dữ liệu thiếu.</p>
${alerts.length ? `<ul class="warn">${alerts.map((s) => `<li>${s}</li>`).join("")}</ul>` : ""}
<section><h2>Đối chiếu giao diện</h2>
<p id="result" role="status">${complete.length ? `Đang kiểm tra ${complete.length} cặp ảnh…` : "Chưa có cặp ảnh hợp lệ."}</p>
<div id="viewer" hidden>
<header><select id="pick" aria-label="Chọn cặp ảnh"></select><label id="filter" hidden><input type="checkbox" id="issues"> Chỉ ảnh cần kiểm tra</label><button id="expand" type="button" aria-pressed="false">Xem ảnh lớn</button></header>
<div id="images"><figure><figcaption>Trước</figcaption><img id="left" alt="Ảnh trước tối ưu"></figure><figure><figcaption>Sau</figcaption><img id="right" alt="Ảnh sau tối ưu"></figure></div>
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
	el("expand").textContent=full?"Thu nhỏ":"Xem ảnh lớn";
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
		let status="Khớp";
		if(shot.b)try{
			const a=await decode(shot.a),b=await decode(shot.b);
			if(a.width!==b.width||a.height!==b.height)status="Khác kích thước";
			else{
				const left=new Uint32Array(a.data.buffer),right=new Uint32Array(b.data.buffer);
				let n=0;
				for(let j=0;j<left.length;j++)if(left[j]!==right[j])n++;
				if(n)status=n.toLocaleString("vi-VN")+" pixel khác";
			}
		}catch{status="Không đọc được ảnh"}
		if(status!=="Khớp")issues++;
		pick.options[i].textContent=shot.name+" · "+status;
	}
	el("result").textContent=(shots.length-issues)+"/"+shots.length+" cặp khớp từng pixel. "+(issues?issues+" cặp cần kiểm tra.":"");
	if(issues){
		el("result").className="warn";
		el("filter").hidden=false;
		const options=Array.from(pick.options);
		el("issues").onchange=()=>{
			const current=pick.value;
			const shown=options.filter(o=>!el("issues").checked||!o.textContent.endsWith(" · Khớp"));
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
console.log(`${output} · ${complete.length} cặp ảnh · ${alerts.length} cảnh báo dữ liệu`);
