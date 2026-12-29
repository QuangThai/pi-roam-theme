import { bool } from "@earendil-works/pi-roam/v1";
import { nextPromptPlugin } from "./plugin.ts";

export const Enabled = nextPromptPlugin.preference<boolean>("enabled", { version: 1, schema: bool(), default: false });
