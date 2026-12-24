// The sidebar's two groups of this theme's: Projects, a label over Pi's own tree, and Bots, every bot living in Pi itself or in one of its places, one press away. Pi lists a bot as
// configuration, among a place's other things, which its sidebar hides until "Show all things" is on.
//
// A bot is a thing whose kind is named `<plugin>.bot` (`piroam.slack.bot`, …), so this names no plugin. Rows are Pi's
// own (`RailRowView`), with their link, menu and drag; the end of each says which place it lives in. A place below
// another place is not looked into: each place looked into is one more listing the page keeps open.

import { SideNavigation, Text } from "@earendil-works/elanor-react";
import type { WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useMessages } from "@earendil-works/pi-roam/v1/web";
import { type RailModel, type RailRow, RailRowView } from "@earendil-works/pi-roam/v1/web/coding";
import { useId, useMemo } from "react";
import { messages } from "../messages.ts";
import styles from "./bots.module.css";

/** Whether things of kind `kind` are bots. */
export const isBot = (kind: string): boolean => kind.endsWith(".bot");

/** The group, with nothing drawn (its label neither) while there is no bot: bots.module.css. */
export function Bots({ root, model }: { readonly root: WorkspaceId; readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const label = useId();
	const answer = model.source.useLevel(root, model.rootPath);
	const held = answer.kind === "ready" ? answer.value : undefined;
	const places = useMemo(() => (held === undefined ? [] : model.level(held).places), [held, model]);
	if (held === undefined) return null;
	return (
		<SideNavigation.Root aria-labelledby={label} className={styles.bots}>
			<SideNavigation.Group aria-labelledby={label} role="group">
				<SideNavigation.GroupLabel className={styles.label} id={label}>
					{t("bots")}
				</SideNavigation.GroupLabel>
				<SideNavigation.List>
					{held.present ? <BotsOf model={model} path={model.rootPath} workspace={root} /> : null}
					{places.map((place) =>
						place.kind === "workspace" && place.presence.kind === "present" ? (
							<BotsOf
								key={place.workspace}
								model={model}
								path={place.path}
								place={place.name}
								workspace={place.workspace}
							/>
						) : null,
					)}
				</SideNavigation.List>
			</SideNavigation.Group>
		</SideNavigation.Root>
	);
}

/** The label over Pi's tree, once it has a place or a session: Archive alone needs none. */
export function ProjectsLabel({ root, model }: { readonly root: WorkspaceId; readonly model: RailModel }) {
	const { t } = useMessages(messages);
	const answer = model.source.useLevel(root, model.rootPath);
	if (answer.kind !== "ready" || (answer.value.children ?? []).length === 0) return null;
	return <Text className={`${styles.label} ${styles.projects}`}>{t("projects")}</Text>;
}

/** The bots living in `workspace`, `place` its name (none for Pi itself). */
function BotsOf({
	model,
	workspace,
	path,
	place,
}: {
	readonly model: RailModel;
	readonly workspace: WorkspaceId;
	readonly path: readonly WorkspaceId[];
	readonly place?: string;
}) {
	const listed = model.source.useThings(workspace);
	const grouping = model.source.useGrouping();
	const rows = useMemo((): readonly RailRow[] => {
		const things = model.things(workspace, path, listed, grouping);
		if (things.kind !== "ready") return [];
		return [...things.content, ...things.here.flatMap((group) => group.rows)]
			.filter((row) => isBot(row.thingKind))
			.map((row) => (place === undefined ? row : { ...row, kindTitle: place }));
	}, [model, workspace, path, listed, grouping, place]);
	return rows.map((row) => (
		<SideNavigation.Item data-quangthai-bot="" key={row.kind === "thing" ? row.thing : row.workspace}>
			<RailRowView model={model} row={row} />
		</SideNavigation.Item>
	));
}
