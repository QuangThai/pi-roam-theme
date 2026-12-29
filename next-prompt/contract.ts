import { bool, int, method, obj, oneOf, Session, SessionId, type Static, str } from "@earendil-works/pi-roam/v1";
import { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { nextPromptPlugin } from "./plugin.ts";

const Result = obj({
	status: oneOf(
		"ready",
		"unavailable",
		"empty",
		"none",
		"timeout",
		"cancelled",
		"unsupported",
		"rejected",
		"length",
		"ticket",
		"context",
		"pending",
		"denied",
	),
	text: str({ max: 240 }),
});
export type Prediction = Static<typeof Result>;

// The caller supplies only the answer's identity, never prompt text, model or credentials.
export const Predictions = nextPromptPlugin.remote("predictions", {
	version: 2,
	params: { session: SessionId, conversation: ConversationKey },
	hostAddress: ({ session }) => Session({ session }),
	admission: obj({}),
	state: { watching: bool() },
	methods: { predict: method(obj({ answer: int({ min: 1 }) }), Result) },
	ticks: { send: { gives: ["watching", "predict"] } },
});
