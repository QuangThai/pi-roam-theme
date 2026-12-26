// The ways on from an answer that failed, in its notice: another model, and the same message once more. Pi says what went
// wrong and leaves the rest to be found: the model at the foot of the composer, the message to be written again. Only for
// the newest one, with nothing after it, and only where the reader may write: it stands in the composer of the
// conversation, which is there just then.

import { Button } from "@earendil-works/elanor-react";
import type { SessionId } from "@earendil-works/pi-roam/v1";
import type { ConversationKey } from "@earendil-works/pi-roam/v1/harness";
import { AgentConversation, type SendPart } from "@earendil-works/pi-roam/v1/sessions";
import { useAction, useHeld, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { messages } from "../messages.ts";
import { watchFor } from "../page/watch.ts";
import { duplicateOf } from "./conversation-notes.tsx";
import styles from "./failure-ways.module.css";
import { retryInput } from "./said-again.ts";

const NOTICE = '[data-notice="negative"]';
const MODEL = "button[data-providers-model-trigger]:not(:disabled, [aria-disabled='true'])";

export function FailureWays({ where: { session, conversation } }: ComposerButtonProps) {
	const marker = useRef<HTMLSpanElement>(null);
	const [failure, setFailure] = useState<Failure>();
	useEffect(() => {
		const mark = marker.current;
		if (mark === null) return;
		const find = () => {
			const next = newest(mark);
			setFailure((last) => (last?.notice === next?.notice ? last : next));
		};
		find();
		const stop = watchFor("[data-row-key], [data-notice]", find);
		const scope = mark.closest("[data-attach-drop], [data-pane]");
		const observer = new MutationObserver(find);
		if (scope) observer.observe(scope, { subtree: true, attributeFilter: ["data-quangthai-repeated"] });
		return () => {
			stop();
			observer.disconnect();
		};
	}, []);
	return (
		<>
			<span hidden ref={marker} />
			{failure && session !== undefined && conversation !== undefined
				? createPortal(
						<Ways composer={failure.composer} conversation={conversation} failure={failure} session={session} />,
						failure.notice,
						failure.key,
					)
				: null}
		</>
	);
}

type Failure = { readonly notice: Element; readonly key: string; readonly composer: HTMLElement };

/** The failure the conversation over the composer of `mark` ends with. */
function newest(mark: HTMLElement): Failure | undefined {
	const rows = mark
		.closest("[data-attach-drop], [data-pane]")
		?.querySelectorAll("[data-transcript-scroller] [data-row-key]");
	const last = rows?.[rows.length - 1];
	const latest = last?.querySelector<HTMLElement>(NOTICE);
	if (!last || !latest) return;
	const row = duplicateOf(latest) ?? last;
	const notice = row.querySelector(NOTICE);
	return notice ? { notice, key: row.getAttribute("data-row-key") ?? "", composer: mark } : undefined;
}

const NO_READ = [] as const;
function Ways({
	session,
	conversation,
	failure: { notice, key },
	composer,
}: {
	readonly session: SessionId;
	readonly conversation: ConversationKey;
	readonly failure: Failure;
	readonly composer: Element;
}) {
	const { t } = useMessages(messages);
	const me = useMe();
	const hold = useHeld(AgentConversation, { session, conversation }, NO_READ);
	const reader = hold.kind === "ready" ? hold.held.can.read : undefined;
	const sender = hold.kind === "ready" ? hold.held.can.send : undefined;
	const person = me?.kind === "person" ? me.person : undefined;
	const reading = useAction();
	const sending = useAction();
	const [said, setSaid] = useState<readonly SendPart[]>();
	const [refused, setRefused] = useState<string>();
	const read = useEffectEvent(() =>
		reading.overlap(async (ctx) => {
			if (reader === undefined || person === undefined) return undefined;
			return retryInput((query) => reader.entries(query, ctx), person);
		}),
	);
	useEffect(() => {
		if (reader === undefined || person === undefined) return;
		let here = true;
		void read().then((result) => {
			if (here && result.kind === "done") setSaid(result.value);
		});
		return () => {
			here = false;
		};
	}, [reader, person]);
	const model = () => composer.closest("[data-composer]")?.querySelector<HTMLElement>(MODEL);
	// Pi's own way, where it gives one: "Pick a model" for a run that had none.
	const change = notice.querySelector("[data-notice-action]") === null && Boolean(model());
	const again = async () => {
		if (sending.pending || sender === undefined || said === undefined) return;
		setRefused(undefined);
		// One id for one failure: pressed twice, on two devices too, it is sent once.
		const send = { parts: [...said], whenBusy: "followUp" as const, requestId: `quangthai.theme/again/${key}` };
		const result = await sending.run((ctx) => sender.submit(send, ctx));
		if (result.kind === "failed") setRefused(result.error);
	};
	const repeats = sender !== undefined && said !== undefined;
	if (!change && !repeats) return null;
	return (
		<div className={styles.ways} data-quangthai-ways="" aria-busy={sending.pending}>
			{repeats ? (
				<Button
					className={styles.way}
					density="compact"
					hierarchy="secondary"
					onClick={() => void again()}
					pending={sending.pending}
				>
					{t(sending.pending ? "retrying" : "tryAgain")}
				</Button>
			) : null}
			{change ? (
				<Button
					className={styles.way}
					density="compact"
					hierarchy="tertiary"
					disabled={sending.pending}
					onClick={() => model()?.click()}
				>
					{t("changeModel")}
				</Button>
			) : null}
			{refused === undefined ? null : <p role="alert">{refused}</p>}
		</div>
	);
}
