// What the Slack plugin (pi-roam-slack) writes for its agent, in words for the person reading: a thread's subagent is
// named by its first message's timestamp, and what is sent to it starts with a line that says where from. Only what is
// shown changes; the agent, and the plugin, which finds a thread again by that name and that line, keep theirs.

/** A thread's subagent is named `slack-<seconds>-<fraction>`. */
const NAME = /^slack-(\d{9,10})-\d{6}$/;

/** `name` as a person reads it: a Slack thread's by when it started, any other as it is. */
export function readableName(name: string, locale: string | undefined): string {
	const seconds = NAME.exec(name)?.[1];
	if (seconds === undefined) return name;
	const started = new Date(Number(seconds) * 1000);
	const day = started.toLocaleDateString(locale, { day: "numeric", month: "short" });
	const time = started.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
	return `Slack · ${day} ${time}`;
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

/** The writers' ids taken out of `text`; the first writer whole where `alone`. */
export function withoutIds(text: string, alone = false): string {
	return (alone ? text.replace(WRITER, "") : text).replace(WRITERS, (_whole, name: string, bot?: string) =>
		bot === undefined ? `${name}: ` : `${name} (bot): `,
	);
}
