// Writes styles/palettes.css and palettes/terminal-table.ts from palettes/seeds.ts. Run after a change there, and after a
// Pi Roam update (its terminals' colours may have moved): npm run palettes

import { writeFileSync } from "node:fs";
import { stylesheet, terminalTable } from "../palettes/written.ts";
import { piTerminal } from "./pi-terminal.mjs";

writeFileSync(new URL("../styles/palettes.css", import.meta.url), stylesheet());
writeFileSync(new URL("../palettes/terminal-table.ts", import.meta.url), terminalTable(await piTerminal()));
