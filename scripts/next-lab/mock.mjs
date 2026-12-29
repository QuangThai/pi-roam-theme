import { createServer } from "node:http";
import { setTimeout as delay } from "node:timers/promises";

export const suggestion = "Cho tôi xem ảnh trước và sau khi sửa.";
export async function mock() {
	const stats = { mode: "normal", turns: 0, requests: [] };
	const server = createServer(async (req, res) => {
		if (req.method !== "POST" || req.url !== "/v1/chat/completions") return res.writeHead(404).end();
		let raw = "";
		for await (const chunk of req) raw += chunk;
		let body;
		try {
			body = JSON.parse(raw);
		} catch {
			return res.writeHead(400).end();
		}
		if (body.model !== "mock-local") return res.writeHead(400).end();
		const predict = body.messages?.some(
			(m) => ["system", "developer"].includes(m.role) && String(m.content).startsWith("Predict one short"),
		);
		const { mode } = stats;
		const sample = { mode, start: Date.now(), tools: body.tools?.length ?? 0 };
		if (predict) stats.requests.push(sample);
		else stats.turns++;
		res.once("close", () => {
			sample.end = Date.now();
			sample.aborted = !res.writableEnded;
		});
		if ((predict && ["rate", "unavailable"].includes(mode)) || (!predict && mode === "failure"))
			return res
				.writeHead(mode === "rate" ? 429 : 400, { "content-type": "application/json" })
				.end(JSON.stringify({ error: { message: "Mock error", type: "invalid_request_error" } }));
		res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
		function send(delta, finish_reason = null) {
			res.write(
				`data: ${JSON.stringify({ id: "chatcmpl-lab", model: body.model, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), choices: [{ index: 0, delta, finish_reason }] })}\n\n`,
			);
		}
		send({ role: "assistant" });
		if (predict) {
			await delay({ slow: 1800, delayed: 4400, timeout: 15000 }[mode] ?? 150);
			send({
				content:
					mode === "long"
						? "Cho tôi xem ảnh trước và sau khi sửa trên cả điện thoại và máy tính, kèm bảng so sánh độ tương phản giữa các phiên bản giao diện sáng và tối."
						: mode === "none"
							? "NONE"
							: mode === "bad"
								? "# heading"
								: suggestion,
			});
		} else {
			await delay(mode === "stop" ? 4000 : 350);
			const answer =
				mode === "scroll"
					? Array.from(
							{ length: 48 },
							(_, i) => `### Section ${i + 1}\n\nReadability and contrast on desktop and mobile.\n\n`,
						)
					: ["Đã cải thiện ", "độ tương phản ", "và kiểm tra ", "trên cả hai ", "giao diện."];
			for (const content of answer) {
				if (res.destroyed) return;
				send({ content });
				await delay(45);
			}
		}
		send({}, "stop");
		res.end("data: [DONE]\n\n");
	});
	await new Promise((ok, bad) => server.once("error", bad).listen(18842, "127.0.0.1", ok));
	return {
		stats,
		close() {
			server.close();
			server.closeAllConnections();
		},
	};
}
