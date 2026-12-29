import { nextPromptPlugin } from "../plugin.ts";

export const ghostMessages = nextPromptPlugin.messages(
	{
		en: {
			acceptPrompt: (text: string) => `Use as draft: ${text}`,
			promptHint: (text: string) =>
				`Suggested prompt: ${text} Press Tab or tap the suggestion to use it as a draft. Escape dismisses it.`,
		},
		vi: {
			acceptPrompt: (text: string) => `Dùng làm bản nháp: ${text}`,
			promptHint: (text: string) =>
				`Gợi ý: ${text} Nhấn Tab hoặc chạm vào gợi ý để dùng làm bản nháp. Nhấn Escape để bỏ qua.`,
		},
		de: {
			acceptPrompt: (text: string) => `Als Entwurf übernehmen: ${text}`,
			promptHint: (text: string) =>
				`Vorschlag: ${text} Mit Tab oder durch Antippen als Entwurf übernehmen. Mit Escape verwerfen.`,
		},
	},
	"ghost",
);
