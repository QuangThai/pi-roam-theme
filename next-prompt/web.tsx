import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { ErrorLine, SwitchRow, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { type PreferenceControlProps, preferenceView, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { type ComposerButtonProps, composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { useSyncExternalStore } from "react";
import Bridge from "./bridge.tsx";
import { ghostMessages } from "./ghost/messages.ts";
import { messages } from "./messages.ts";
import { nextPromptPlugin } from "./plugin.ts";
import { Enabled } from "./preference.ts";
import { getUnavailable, setUnavailable, subscribe } from "./status.ts";
import "./ghost/ghost.css";

function Toggle({ label, description }: PreferenceControlProps) {
	const [enabled, set] = usePreference(Enabled);
	const action = useAction();
	const { t } = useMessages(messages);
	const unavailable = useSyncExternalStore(subscribe, getUnavailable);
	return (
		<>
			<SwitchRow
				label={label}
				description={enabled && unavailable ? `${description} ${t("unavailable")}` : description}
				data={{ "data-next-prompt-setting": "" }}
				checked={enabled}
				disabled={action.pending}
				onChange={(value) =>
					action.run(async (ctx) => {
						await set(value, ctx);
						setUnavailable(false);
					})
				}
			/>
			<ErrorLine text={action.error} />
		</>
	);
}

function Part(props: ComposerButtonProps) {
	const [enabled] = usePreference(Enabled);
	const { session, conversation } = props.where;
	return enabled && session && conversation ? <Bridge {...props} /> : null;
}
export default defineFacet((_host, self) => {
	self.contribute(Translations, [...messages.translations, ...ghostMessages.translations]);
	preferenceView(self, {
		preference: Enabled,
		title: messages.message("title"),
		description: messages.message("description"),
		component: Toggle,
	});
	composerPart(self, { slot: "footer", part: nextPromptPlugin.id("prediction"), component: Part });
});
