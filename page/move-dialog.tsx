// Where a session, a project or a thing moves to, all places in one list: Pi opens the list on the project it is in, the
// others behind "Up", and going into one before it can be chosen. The rest is Pi's dialog as it was, in Pi's own words:
// what the move takes along and what it leaves, the choices the kinds offer, and what the server says to it.

import { Button, Stack } from "@earendil-works/elanor-react";
import {
	type ChildRow,
	compareNames,
	NEEDS_RUNG,
	PI_WORKSPACE,
	PlaceNeeds,
	thingsMessages,
	type WorkspaceId,
} from "@earendil-works/pi-roam/v1";
import {
	CheckIcon,
	CheckRow,
	ChoiceRow,
	ErrorLine,
	RowHeading,
	RowList,
	RowNote,
	SearchField,
	SheetFrame,
	useAction,
	useHeld,
	useKindIcon,
	useMessages,
	useMessageText,
	useNames,
	useNarrowViewport,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import {
	type Move,
	type MoveDialogProps,
	type MoveOffer,
	type MoveRead,
	useDialog,
	useMove,
	useMoveRead,
} from "@earendil-works/pi-roam/v1/web/kit";
import { type KeyboardEvent, type ReactNode, useCallback, useLayoutEffect, useMemo, useState } from "react";
import { messages } from "../messages.ts";
import { cutName } from "../session-bar/cut-name.ts";
import styles from "./move-dialog.module.css";
import { fold } from "./search-text.ts";

export function MoveAnywhere(props: MoveDialogProps) {
	return props.moving === "workspace" ? <MovePlace {...props} /> : <MoveThing {...props} />;
}

/** Pi's own words of its dialog, in its languages. */
function useWords() {
	const text = useMessageText();
	return (key: string, ...params: (string | number | readonly string[])[]) =>
		// A list of names is a parameter of Pi's own words, though not of a message sent across a link.
		text({ namespace: "pi.things.page", key, params: params as (string | number)[] });
}

const INFO = ["info"] as const;
const LEVEL = ["info", "children"] as const;
const NEEDS = ["needs"] as const;
const NO_READ = [] as const;
const NO_OFFERS: readonly MoveOffer[] = [];

/** A session or a project, right below `parent`. */
function MovePlace({
	parent,
	workspace,
	kind,
	onMoved,
	onClose,
}: Extract<MoveDialogProps, { readonly moving: "workspace" }>) {
	const say = useWords();
	const { sheet, open } = useDialog(onClose);
	const own = useWorkspace(workspace, INFO);
	const [to, setTo] = useState<WorkspaceId>();
	const target = useMemo(() => ({ moving: "workspace", parent, workspace, kind }) as const, [parent, workspace, kind]);
	const mover = useMove(target);
	const read = useMoveRead(target, to);
	const [chosen, choose] = useChosen(read);
	const [moved, setMoved] = useState(false);
	const action = useAction(mover.owner);
	if (!open) return null;
	const move = (destination: WorkspaceId) =>
		action.run(async (ctx) => {
			await mover.move(destination, ctx);
			// What a choice does after may fail: the move stands, and is not made again.
			setMoved(true);
			if (read.kind === "ready") for (const offer of read.offers) if (chosen.has(offer)) await offer.run(ctx);
			onMoved?.(destination);
			sheet.close();
		});
	return (
		<Frame
			confirm={to === undefined || read.kind !== "ready" || moved || action.pending ? undefined : () => move(to)}
			error={action.error}
			moving={workspace}
			fullName={own.kind === "ready" ? own.held.data.info.name : ""}
			onClose={sheet.close}
			places={
				<Places
					source={parent}
					check={mover.check}
					frozen={action.pending || moved}
					moving={workspace}
					onChoose={setTo}
					to={to}
				/>
			}
			title={say("moveTitle", own.kind === "ready" ? own.held.data.info.name : "")}
		>
			{to === undefined ? null : (
				<Takes chosen={chosen} frozen={action.pending || moved} onChosen={choose} read={read} />
			)}
		</Frame>
	);
}

/** A thing that lives in `from`; it may go into a session too. */
function MoveThing({
	from,
	thing,
	kind,
	name,
	onMoved,
	onClose,
}: Extract<MoveDialogProps, { readonly moving: "thing" }>) {
	const say = useWords();
	const text = useMessageText();
	const { sheet, open } = useDialog(onClose);
	const [to, setTo] = useState<WorkspaceId>();
	const mover = useMove(
		useMemo(() => ({ moving: "thing", from, thing, kind, name }) as const, [from, thing, kind, name]),
	);
	const there = useWorkspace(to, NO_READ);
	const needs = useHeld(PlaceNeeds, to === undefined ? undefined : { workspace: to, kind }, NEEDS);
	const lacking = needs.kind === "ready" ? needs.held.data.needs : null;
	const known = there.kind !== "loading" && needs.kind !== "loading";
	const allowed =
		there.kind === "ready" && there.held.can.move !== undefined && needs.kind === "ready" && lacking === null;
	const action = useAction();
	if (!open) return null;
	const move = (destination: WorkspaceId) =>
		action.run(async (ctx) => {
			await mover.move(destination, ctx);
			onMoved?.(destination);
			sheet.close();
		});
	const why = () => {
		if (there.kind === "failed") return there.error;
		if (needs.kind === "failed") return needs.error;
		return lacking === null ? action.error : text(thingsMessages.message(NEEDS_RUNG[lacking]));
	};
	return (
		<Frame
			confirm={to === undefined || !allowed || action.pending ? undefined : () => move(to)}
			error={why()}
			moving={thing}
			fullName={name}
			onClose={sheet.close}
			places={
				<Places
					source={from}
					check={mover.check}
					frozen={action.pending}
					onChoose={setTo}
					refused={known && !allowed ? to : undefined}
					to={to}
				/>
			}
			title={say("moveTitle", name)}
		/>
	);
}

function Frame({
	fullName,
	title,
	moving,
	places,
	children,
	confirm,
	error,
	onClose,
}: {
	readonly fullName: string;
	readonly title: string;
	readonly moving: string;
	readonly places: ReactNode;
	readonly children?: ReactNode;
	/** Moves it; none while it can't be. */
	readonly confirm: (() => void) | undefined;
	readonly error: string | undefined;
	readonly onClose: () => void;
}) {
	const say = useWords();
	const narrow = useNarrowViewport();
	// The sheet mounts its portal after Frame. Look up its title when the content arrives.
	const body = useCallback(
		(node: HTMLDivElement | null) => {
			const dialog = node?.closest("[data-sheet-frame]");
			const id = dialog?.getAttribute("aria-labelledby");
			const heading =
				(id ? document.getElementById(id) : null) ?? dialog?.querySelector("h1,h2,h3,h4,[role=heading]");
			if (heading instanceof HTMLElement) heading.title = fullName;
		},
		[fullName],
	);
	return (
		<SheetFrame onClose={onClose} title={title}>
			<Stack align="stretch" data-things-move={moving} gap="medium">
				<div ref={body}>
					<RowHeading>{say("moveTo")}</RowHeading>
					{places}
				</div>
				{children}
				<Button
					className={narrow ? styles.tall : undefined}
					data-things-move-confirm=""
					disabled={confirm === undefined}
					hierarchy="primary"
					onClick={confirm}
				>
					{say("moveConfirm")}
				</Button>
				<ErrorLine text={error} />
			</Stack>
		</SheetFrame>
	);
}

type Choice = {
	readonly source: WorkspaceId;
	readonly to: WorkspaceId | undefined;
	readonly check: Move["check"];
	/** The place moved, if one is: it goes neither into itself nor into a session. */
	readonly moving?: WorkspaceId;
	/** The place chosen, where it turned out not to be let in. */
	readonly refused?: WorkspaceId | undefined;
	/** A move is out: the place it went to stays the one shown. */
	readonly frozen: boolean;
	readonly onChoose: (to: WorkspaceId | undefined) => void;
};

// Move focus only. Choosing a row and confirming the move remain separate actions.
function destinationKeys(event: KeyboardEvent<HTMLFieldSetElement>, clear: () => void) {
	const { target, key, currentTarget } = event;
	if (
		event.defaultPrevented ||
		event.nativeEvent.isComposing ||
		event.altKey ||
		event.ctrlKey ||
		event.metaKey ||
		event.shiftKey
	)
		return;
	if (!(target instanceof HTMLElement)) return;
	const field = target instanceof HTMLInputElement;
	if (!field && !target.matches("[data-things-move-destination]")) return;
	if (!field && key === "Escape" && currentTarget.querySelector("input")?.value) {
		event.preventDefault();
		event.stopPropagation();
		currentTarget.querySelector("input")?.focus();
		clear();
		return;
	}
	if (key !== "ArrowDown" && key !== "ArrowUp" && (field || (key !== "Home" && key !== "End"))) return;
	const rows = Array.from(
		currentTarget.querySelectorAll<HTMLElement>(
			'[data-things-move-destination]:not(:disabled, [aria-disabled="true"])',
		),
	);
	if (!rows.length) return;
	const at = rows.indexOf(target);
	event.preventDefault();
	if (key === "Home") rows[0]?.focus();
	else if (key === "End" || (field && key === "ArrowUp")) rows.at(-1)?.focus();
	else if (key === "ArrowUp" && at === 0) currentTarget.querySelector("input")?.focus();
	else rows[at + (key === "ArrowDown" ? 1 : -1)]?.focus();
}

// Count mounted projects, including nested ones, without reading the workspace tree twice.
type Filter = { query: string; register: (visible: boolean) => () => void };
function Places(choice: Choice) {
	const { t } = useMessages(messages);
	const [value, setValue] = useState("");
	const [count, setCount] = useState(0);
	const [matches, setMatches] = useState(0);
	const register = useCallback((visible: boolean) => {
		setCount((n) => n + 1);
		if (visible) setMatches((n) => n + 1);
		return () => {
			setCount((n) => n - 1);
			if (visible) setMatches((n) => n - 1);
		};
	}, []);
	const query = fold(value.trim());
	const filter = { query, register };
	const search = (next: string) => {
		if (choice.frozen) return;
		choice.onChoose(undefined);
		setValue(next);
	};
	return (
		<fieldset
			className={styles.destinations}
			aria-label={t("findProject")}
			onKeyDown={(event) => destinationKeys(event, () => search(""))}
		>
			{count > 6 || value ? (
				<SearchField
					placeholder={t("findProject")}
					clearLabel={t("clearSearch")}
					value={value}
					autoFocus={false}
					onChange={search}
				/>
			) : null}
			<div className={styles.places}>
				<RowList>
					<Place {...choice} filter={filter} depth={0} workspace={PI_WORKSPACE} />
				</RowList>
				<div aria-live="polite">{query && matches === 0 ? <RowNote>{t("noProjects")}</RowNote> : null}</div>
			</div>
		</fieldset>
	);
}

/** One place that holds others, and those under it; a thing's list has a place's sessions while it is chosen there. */
function Place({
	workspace,
	depth,
	present = true,
	filter,
	...choice
}: Choice & { filter: Filter; readonly workspace: WorkspaceId; readonly depth: number; readonly present?: boolean }) {
	const icon = useKindIcon();
	const names = useNames();
	const { t } = useMessages(messages);
	const held = useWorkspace(workspace, LEVEL);
	const { to, check, moving, refused, frozen, onChoose } = choice;
	const children = held.kind === "ready" ? held.held.data.children : undefined;
	const rows = useMemo(() => [...(children?.rows ?? [])].sort(compareNames), [children]);
	const place = held.kind === "ready" ? held.held.data.info : undefined;
	const name = place ? names.place(place.kind, place.name) : "";
	const normalized = fold(name);
	const ready = place !== undefined;
	const visible = normalized.includes(filter.query);
	useLayoutEffect(() => (ready ? filter.register(visible) : undefined), [filter.register, visible, ready]);
	// The list without its first place is no list: it says why.
	if (held.kind === "failed") return depth === 0 ? <ErrorLine text={held.error} /> : null;
	if (held.kind === "loading" && depth === 0)
		return (
			<div aria-live="polite">
				<RowNote>{t("loadingProjects")}</RowNote>
			</div>
		);
	if (held.kind !== "ready" || held.held.data.info === undefined) return null;
	const { info } = held.held.data;
	const here = { workspace: info.workspace, leaf: false, move: held.held.can.move !== undefined };
	const free = present && refused !== info.workspace && check(here);
	const sessions = moving === undefined ? rows.filter((row) => row.leaf) : [];
	const unfolded = to === info.workspace || sessions.some((row) => row.workspace === to);
	return (
		<>
			{visible ? (
				<ChoiceRow
					current={to === info.workspace}
					data={{ "data-things-move-destination": info.workspace }}
					depth={depth}
					disabled={frozen || !free}
					end={
						to === info.workspace ? (
							<CheckIcon />
						) : choice.source === info.workspace ? (
							t("currentPlace")
						) : undefined
					}
					Icon={icon(info.kind)}
					name={name}
					onChoose={() => onChoose(info.workspace)}
				/>
			) : null}
			{visible && unfolded
				? sessions.map((row) => <Session {...choice} depth={depth + 1} key={row.workspace} row={row} />)
				: null}
			{rows
				.filter((row) => !row.leaf && row.workspace !== moving)
				.map((row) => (
					<Place
						filter={filter}
						{...choice}
						depth={depth + 1}
						key={row.workspace}
						present={row.presence.kind === "present"}
						workspace={row.workspace}
					/>
				))}
		</>
	);
}

function Session({
	source,
	row,
	depth,
	to,
	check,
	refused,
	frozen,
	onChoose,
}: Choice & { readonly row: ChildRow; readonly depth: number }) {
	const icon = useKindIcon();
	const { t } = useMessages(messages);
	const free =
		row.presence.kind === "present" &&
		refused !== row.workspace &&
		check({ workspace: row.workspace, leaf: true, move: true });
	return (
		<ChoiceRow
			current={to === row.workspace}
			data={{ "data-things-move-destination": row.workspace }}
			depth={depth}
			disabled={frozen || !free}
			end={to === row.workspace ? <CheckIcon /> : source === row.workspace ? t("currentPlace") : undefined}
			Icon={icon(row.kind)}
			name={cutName(row.name)}
			onChoose={() => onChoose(row.workspace)}
		/>
	);
}

/** The choices ticked among `read`'s: those each kind ticks itself, until the person says otherwise of this very read. */
function useChosen(read: MoveRead): readonly [ReadonlySet<MoveOffer>, (chosen: ReadonlySet<MoveOffer>) => void] {
	const offers = read.kind === "ready" ? read.offers : NO_OFFERS;
	const [picked, setPicked] = useState<{
		readonly offers: readonly MoveOffer[];
		readonly chosen: ReadonlySet<MoveOffer>;
	}>();
	const chosen = useMemo(
		() => (picked?.offers === offers ? picked.chosen : new Set(offers.filter((offer) => offer.byDefault))),
		[picked, offers],
	);
	return [chosen, (next) => setPicked({ offers, chosen: next })];
}

/** What the move takes from the place it leaves, and the choices it comes with. */
function Takes({
	read,
	chosen,
	frozen,
	onChosen,
}: {
	readonly read: MoveRead;
	readonly chosen: ReadonlySet<MoveOffer>;
	readonly frozen: boolean;
	readonly onChosen: (chosen: ReadonlySet<MoveOffer>) => void;
}) {
	const say = useWords();
	const text = useMessageText();
	if (read.kind === "failed") return <ErrorLine text={read.error} />;
	if (read.kind === "unavailable")
		return <ErrorLine text={read.why ?? text(thingsMessages.message("mayNotMoveWorkspace"))} />;
	if (read.kind !== "ready") return null;
	const { report, offers } = read;
	const names = new Map(report.things.map(({ thing, name }) => [thing, name]));
	const uses = report.groupUses.roles + report.groupUses.invites;
	const people = report.parties.map((row) => (row.unnamed ? text(thingsMessages.message("anAgent")) : row.name));
	const notes = [
		read.takesNothing && say("moveNothingLost"),
		report.things.length > 0 && say("moveLostThings", [...names.values()]),
		report.unseenThings > 0 && say("moveUnseenThings", report.unseenThings),
		people.length > 0 && say("moveLostPeople", people),
		report.unseenParties > 0 && say("moveUnseenPeople", report.unseenParties),
		uses > 0 && say("moveGroupUses", uses),
		...report.choices.map(({ count, what, thing }) =>
			say("moveChoices", count, text(what), names.get(thing) ?? say("moveUnseenThing")),
		),
		report.archivedLeftOut && say("moveArchivedLeftOut"),
	].filter((note) => note !== false);
	return (
		<div data-things-move-report="">
			{notes.map((note) => (
				<RowNote key={note}>{note}</RowNote>
			))}
			{offers.length === 0 ? null : (
				<RowList>
					{offers.map((offer) => (
						<CheckRow
							checked={chosen.has(offer)}
							disabled={frozen}
							data={{ "data-things-move-option": offer.label.key }}
							key={offer.label.key}
							label={text(offer.label)}
							onChange={(on) => {
								if (frozen) return;
								const next = new Set(chosen);
								if (on) next.add(offer);
								else next.delete(offer);
								onChosen(next);
							}}
						/>
					))}
				</RowList>
			)}
		</div>
	);
}
