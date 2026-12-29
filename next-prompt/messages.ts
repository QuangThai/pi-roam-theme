import { nextPromptPlugin } from "./plugin.ts";
export const messages = nextPromptPlugin.messages(
	{
		en: {
			title: "Suggest next prompt",
			description:
				"Show a suggestion in the empty composer after a reply. Press Tab or tap to use it as a draft. Each prediction sends recent text to the conversation model and may cost extra, even if dismissed.",
			unavailable: "The last prediction was unavailable. Check the selected model and provider.",
		},
		de: {
			title: "Nächste Nachricht vorschlagen",
			description:
				"Nach einer Antwort erscheint ein Vorschlag im leeren Eingabefeld. Mit Tab oder Antippen als Entwurf übernehmen. Jede Vorhersage sendet die letzten Texte an das ausgewählte Modell und kann auch bei Ablehnung Kosten verursachen.",
			unavailable: "Der letzte Vorschlag war nicht verfügbar. Modell und Anbieter prüfen.",
		},
		vi: {
			title: "Gợi ý tin nhắn tiếp theo",
			description:
				"Hiện gợi ý trong ô soạn trống sau khi có câu trả lời. Nhấn Tab hoặc chạm để dùng làm bản nháp. Mỗi lần dự đoán sẽ gửi văn bản gần đây tới mô hình của cuộc trò chuyện và có thể tốn thêm phí kể cả khi bỏ qua.",
			unavailable: "Lần dự đoán gần nhất không khả dụng. Hãy kiểm tra mô hình và nhà cung cấp.",
		},
	},
	"preference",
);
