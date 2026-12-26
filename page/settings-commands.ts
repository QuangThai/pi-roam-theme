// The pages of the settings in the command menu, each by its name: Pi's own commands open the person's settings at their
// start and leave the rest to be looked for, so "vault" or "keyboard shortcuts" found nothing but messages. A page of the
// person's opens over what is shown, one of Pi's things at its own address, for those who can see it.

import { type FacetSelf, type MessageData, PI_WORKSPACE } from "@earendil-works/pi-roam/v1";
import {
	CloudIcon,
	type Command,
	ComputerIcon,
	command,
	DataObjectIcon,
	DescriptionIcon,
	DraftIcon,
	homePath,
	KeyboardCommandKeyIcon,
	KeyIcon,
	LinkIcon,
	LockIcon,
	navigate,
	PersonIcon,
	PublicIcon,
	SettingsIcon,
	ShapesIcon,
	useCommand,
	useLinks,
	useMe,
	useThings,
	useWorkspace,
} from "@earendil-works/pi-roam/v1/web";
import { MeModalRoute, PluginsApp } from "@earendil-works/pi-roam/v1/web/chrome";
import { openModalRoute } from "@earendil-works/pi-roam/v1/web/kit";
import { messages } from "../messages.ts";
import { PaletteIcon } from "../palettes/palette-icon.tsx";
import { themePlugin } from "../plugin.ts";
import { THEMES } from "../settings/theme-row.ts";

/** "settings" finds them all, after Pi's own command of that name. */
const named = (
	id: string,
	title: MessageData,
	icon: NonNullable<Command["icon"]>,
	...aliases: MessageData[]
): Command => ({
	searchTerms: [messages.message("openSettings"), ...aliases],
	icon,
	id: themePlugin.id(`settings-${id}`),
	title,
});
/** A title of Pi's own, in each of its languages. */
const pis = (namespace: string, key: string): MessageData => ({ namespace, key, params: [] });

/** The person's pages, by their piece of the address. */
const MINE: readonly (readonly [piece: string, page: Command])[] = [
	["profile", named("profile", pis("pi.chrome", "profile"), PersonIcon)],
	["preferences", named("preferences", pis("pi.chrome", "preferences"), SettingsIcon, messages.message("fontAlias"))],
	[
		"keys",
		named("keys", pis("pi.commands", "editorTitle"), KeyboardCommandKeyIcon, messages.message("shortcutsAlias")),
	],
	[
		THEMES,
		named(
			"themes",
			messages.message("themes"),
			PaletteIcon,
			messages.message("modeAlias"),
			messages.message("lightAlias"),
		),
	],
	["another-device", named("another-device", pis("pi.chrome", "anotherDevice"), LinkIcon)],
	["sign-ins", named("sign-ins", pis("pi.chrome", "signIns"), KeyIcon, messages.message("loginAlias"))],
];

/** Pi's things with settings of their own, by their kind. */
const PIS: readonly (readonly [kind: string, page: Command])[] = [
	["pi.sessions.defaults", named("defaults", messages.message("sessionDefaults"), SettingsIcon)],
	["pi.prompt.skills", named("skills", messages.message("skills"), ShapesIcon)],
	["pi.prompt.agents-files", named("agents-files", messages.message("agentsFiles"), DescriptionIcon)],
	["pi.prompt.templates", named("templates", messages.message("templates"), DraftIcon)],
	["pi.mcp.files", named("mcp", messages.message("mcpFiles"), DataObjectIcon)],
	["pi.secrets.settings", named("vault", messages.message("vault"), LockIcon)],
	["pi.backup.backup", named("backup", messages.message("backup"), CloudIcon)],
	["pi.public-address.address", named("address", messages.message("publicAddress"), PublicIcon)],
	["pi.environments.this-device", named("device", messages.message("thisDevice"), ComputerIcon)],
];

const policy = named("policy", pis("pi.chrome", "policyTitle"), LockIcon);

/** Tells Pi of them, from the theme's web facet. */
export function settingsCommands(self: FacetSelf): void {
	command(self, policy);
	for (const [, page] of [...MINE, ...PIS]) command(self, page);
}

const INFO = ["info"] as const;

export function SettingsCommands() {
	const me = useMe();
	const person = me?.kind === "person";
	useCommand(policy, person && me.owner ? () => navigate(homePath(["policy"], PluginsApp)) : undefined);
	const links = useLinks();
	const listed = useThings(PI_WORKSPACE, { from: "here" });
	const pi = useWorkspace(PI_WORKSPACE, INFO);
	const info = pi.kind === "ready" ? pi.held.data.info : undefined;
	const things = listed.kind === "ready" ? listed.rows : [];
	// Both lists stay as they are for good: a hook for each, in one order.
	for (const [piece, page] of MINE) {
		// biome-ignore lint/correctness/useHookAtTopLevel: see above
		useCommand(page, person ? () => openModalRoute(MeModalRoute, [piece]) : undefined);
	}
	for (const [kind, page] of PIS) {
		const thing = things.find((one) => one.kind === kind);
		// biome-ignore lint/correctness/useHookAtTopLevel: see above
		useCommand(
			page,
			thing && info?.present
				? () => links.open({ kind: "thing", workspace: info.workspace, thing: thing.thing }, { kind: "settings" })
				: undefined,
		);
	}
	return null;
}
