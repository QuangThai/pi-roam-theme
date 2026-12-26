// What the Slack plugin (pi-roam-slack) writes for its agent, in words for the person reading: a thread's subagent is
// named by its first message's timestamp, and what is sent to it starts with a line that says where from. Only what is
// shown changes; the agent, and the plugin, which finds a thread again by that name and that line, keep theirs.

/** A thread's subagent is named `slack-<seconds>-<fraction>`. */
const NAME = /^slack-(\d{9,10})-\d{6}$/;

/** The same name within a sentence of Pi's ("Archive slack-…"). */
const NAMED = /\bslack-\d{9,10}-\d{6}\b/g;

/** `name` as a person reads it: a Slack thread's by when it started, any other as it is. */
export function readableName(name: string, locale: string | undefined): string {
	const seconds = NAME.exec(name)?.[1];
	if (seconds === undefined) return name;
	return `Slack · ${started(seconds, locale)}`;
}

/** `words` with every Slack thread's name in them readable. */
export const readableWords = (words: string, locale: string | undefined): string =>
	words.includes("slack-") ? words.replace(NAMED, (name) => readableName(name, locale)) : words;

// A list can format hundreds of names in one pass. Release the formatters
// afterwards so a later pass picks up a changed system time zone.
let formats: { locale: string | undefined; day: Intl.DateTimeFormat; time: Intl.DateTimeFormat } | undefined;

/** When a thread started, from its first message's timestamp. */
export function started(seconds: string, locale: string | undefined): string {
	const at = new Date(Number(seconds) * 1000);
	if (Number.isNaN(at.getTime())) return "Invalid Date Invalid Date";
	if (!formats || formats.locale !== locale) {
		if (!formats)
			queueMicrotask(() => {
				formats = undefined;
			});
		formats = {
			locale,
			day: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }),
			time: new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
		};
	}
	return `${formats.day.format(at)} ${formats.time.format(at)}`;
}

/** The first line: `[Slack #channel, thread 1798084836.049499: 2 messages of the thread since …; the last one mentions you]`. */
const HEAD = /^\[Slack #([^\],\n]*), thread \d+\.\d+: (\d+) messages? of the [^\]\n]*\]\n*/;
/** Who wrote a paragraph, by name and by the id an agent mentions them with. */
const WRITER = /^([^\n:]{1,120}?) \((bot, )?<@[UW][A-Z0-9]+>\):[ \t]*/;
const WRITERS = new RegExp(WRITER.source, "gm");

export type SlackMessage = {
	readonly channel: string;
	readonly count: number;
	/** What was written, without the ids; one message goes without its writer, whom the bubble names already. */
	readonly text: string;
};

/** `text` read as the plugin's input; `undefined` for any other. */
export function slackMessage(text: string): SlackMessage | undefined {
	const head = HEAD.exec(text);
	if (head === null) return undefined;
	const [whole, channel = "", count] = head;
	return { channel, count: Number(count), text: withoutIds(text.slice(whole.length), Number(count) === 1) };
}

/** What the plugin asks an agent about thread `seconds` of `channel`: to start its subagent, or, as that one, to answer there. */
export type SlackRequest = { readonly asks: "start" | "answer"; readonly channel: string; readonly seconds: string };

const START =
	/^Someone mentions you again in the Slack thread (\d+)\.\d+ of #([^\n]+?)\. It gets a subagent of its own\b/;
const ANSWER = /^From now on you answer in the Slack thread (\d+)\.\d+ of #([^\n]+?), the channel you know\b/;

/** `text` read as such a request, a page of words for the agent alone; `undefined` for any other. */
export function slackRequest(text: string): SlackRequest | undefined {
	const start = START.exec(text);
	const [, seconds, channel] = start ?? ANSWER.exec(text) ?? [];
	if (seconds === undefined || channel === undefined) return undefined;
	return { asks: start === null ? "answer" : "start", channel, seconds };
}

/** The writers' ids taken out of `text`; the first writer whole where `alone`. */
export function withoutIds(text: string, alone = false): string {
	return (alone ? text.replace(WRITER, "") : text).replace(WRITERS, (_whole, name: string, bot?: string) =>
		bot === undefined ? `${name}: ` : `${name} (bot): `,
	);
}
