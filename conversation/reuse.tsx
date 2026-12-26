// Read exactly one stored input on request. Rendered text can be abbreviated or
// contain file chips, so neither the DOM nor the clipboard is the message source.
import { IconButton } from "@earendil-works/elanor-react";
import { AgentConversation } from "@earendil-works/pi-roam/v1/sessions";
import { EditIcon, useAction, useHeld, useMe, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useEffect, useEffectEvent, useState } from "react";
import { messages } from "../messages.ts";
import { Tip } from "../page/tip.tsx";
import { draftTarget } from "./composers.tsx";
import { type Entry, everSaid } from "./said-again.ts";

type Target = NonNullable<ReturnType<typeof draftTarget>>;
type Problem = "draftBusy" | "draftFailed";
const NO_READ = [] as const;
export function Reuse({ words, report }: { words: HTMLElement; report: (problem?: Problem) => void }) {
	const { t } = useMessages(messages);
	const [target, setTarget] = useState<Target>();
	const article = words.closest('[data-transcript-user="own"]');
	const key = article?.closest<HTMLElement>("[data-row-key]")?.dataset.rowKey;
	const id = Number(key?.match(/^e:([1-9]\d*)$/)?.[1]);
	if (!Number.isSafeInteger(id) || article?.childElementCount !== 1 || !article.closest("[data-attach-drop]"))
		return null;
	const begin = () => {
		const next = draftTarget(words);
		if (!next) return report("draftFailed");
		if (!next.field.hasAttribute("data-empty")) {
			report("draftBusy");
			next.props.focus();
			return;
		}
		setTarget(next);
	};
	return (
		<>
			<Tip says={t("useDraft")}>
				<IconButton
					aria-label={t("useDraft")}
					density="compact"
					hierarchy="tertiary"
					disabled={!!target}
					onClick={begin}
				>
					<EditIcon />
				</IconButton>
			</Tip>
			{target && (
				<Load
					id={id as Entry["id"]}
					target={target}
					words={words}
					finish={(problem) => {
						setTarget(undefined);
						report(problem);
					}}
				/>
			)}
		</>
	);
}

function Load({
	id,
	target,
	words,
	finish,
}: {
	id: Entry["id"];
	target: Target;
	words: HTMLElement;
	finish: (problem?: Problem) => void;
}) {
	const { session, conversation, field } = target;
	const me = useMe();
	const person = me?.kind === "person" ? me.person : undefined;
	const hold = useHeld(AgentConversation, { session, conversation }, NO_READ);
	const reader = hold.kind === "ready" ? hold.held.can.read : undefined;
	const action = useAction();
	const done = useEffectEvent(finish);
	const read = useEffectEvent(() =>
		action.overlap(async (ctx) => {
			if (!reader || !person) return;
			const page = await reader.entries({ minEntry: id, maxEntry: id, limit: 1 }, ctx);
			const entry = page.items[0] as Entry | undefined;
			return entry?.id === id ? everSaid([entry], person)[0] : undefined;
		}),
	);
	useEffect(() => {
		if (hold.kind === "loading") return;
		let active = true;
		const cancel = () => {
			active = false;
			done("draftBusy");
		};
		field.addEventListener("input", cancel, { once: true });
		void read().then((result) => {
			if (!active) return;
			field.removeEventListener("input", cancel);
			const current = draftTarget(words);
			if (
				!current ||
				current.field !== field ||
				current.session !== session ||
				current.conversation !== conversation
			)
				return done();
			if (!field.hasAttribute("data-empty")) return done("draftBusy");
			if (result.kind !== "done" || !result.value) return done("draftFailed");
			current.props.insert(result.value);
			current.props.focus();
			done();
		});
		return () => {
			active = false;
			field.removeEventListener("input", cancel);
		};
	}, [hold.kind, session, conversation, field, words]);
	return null;
}
