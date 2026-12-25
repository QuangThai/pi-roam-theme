// `pi-roam plugin check` links the folder it reads, which Windows refuses without Developer Mode; a junction, a folder's
// link that needs no right, serves it as well. Loaded before Pi's own code (`--import`), for that check only.

import { promises } from "node:fs";
import { syncBuiltinESMExports } from "node:module";

if (process.platform === "win32") {
	const { symlink } = promises;
	promises.symlink = (target, path) => symlink(target, path, "junction");
	syncBuiltinESMExports();
}
