# Inkwell

A calm look for [Pi Roam](https://www.npmjs.com/package/@earendil-works/pi-roam): quiet surfaces, thin borders, the Inter
font and one accent, on a desktop and a phone, in twenty-one palettes that each come in light and dark. Turned off on the
Plugins page, Pi looks as it did.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/chat-dark.png">
  <img alt="A School app conversation in Ink with the changed files and their diffs open beside it" src="docs/images/chat-light.png">
</picture>

[Light screenshot](docs/images/chat-light.png) · [Dark screenshot](docs/images/chat-dark.png) · [Changelog](CHANGELOG.md)

## Install

Made for Pi Roam 1.11.0. Use Node 26.15.1 or later in a clone of this repository:

```sh
npm ci --ignore-scripts
npm run deploy              # copies the theme into your default Pi and applies it; `-- <name>`: another Pi
```

For a live Pi, deploy from a Git checkout containing local `main`, the last fetched `origin/main` (when available)
and the commit last deployed to that Pi. Fetch and merge the missing changes if deployment is blocked.
The check uses local Git history and records `HEAD` in the installed theme's `.inkwell-revision`.
Commit changes you want other worktrees to preserve. Uncommitted edits are copied but have no revision of their own.
Use `npm run lab -- apply` to try older branches in `theme-lab`. Older checkouts must update their deploy script
before using a live Pi. After changing `package.json`, restart the target Pi as needed. To roll back,
disable the theme first, revert the offending commit on top of current main, verify, then deploy the revert.
Do not delete the revision marker to bypass the history check.

Turn it off, and on again, on Pi's Plugins page. The files are copied: Pi's own `plugin install` links them, which Windows
refuses without Developer Mode.

## What it adds

- **Palettes** for the page, its code and its terminals, one picked for light and one for dark.
- **A sidebar that says what waits**: "Needs you" first, then a word for sessions that work, failed or are unread.
- **Find in file** with the magnifier or the configured shortcut in a focused text pane (default `mod+f`, Command on Apple devices and Ctrl elsewhere). Change the single-step binding in Keyboard shortcuts under Find in file. Enter and Shift+Enter move between matches. Escape closes search.
- **Filter files** by name or relative path in expanded folders. Use the arrow keys and Enter to open a result.
- **CSV and TSV tables** with sortable columns and search across all rows. Use the Find in file shortcut inside a table to focus its filter, Escape to clear it, or enter a page number and press Enter to jump.
- **Use as draft** puts a sent message and its file mentions into an empty composer for editing. It leaves the original message alone. Press ↑ in an empty composer to recall recent messages.
- **Image previews** appear above the draft when you paste, drop or choose an image. Select a sent preview to open the original.
- **Files under an answer**: a card with what it changed, and an icon per file type.
- **A way on after a failure**: one sentence for what went wrong, with Try again and Change model.
- **The browser's tab** names the open session and shows whether it works, is done or needs you.
- **Changes, Terminal and Share** in the top bar, and tabs with a fuller menu.
- **Text sizes and the code font** in your settings.

### Find in file

The counter shows which match is selected. Use **Aa** to match case or the arrows to step through the results.

![Find in file highlighting five matches for mark in marks.js](docs/images/find.png)

## Themes

Open **Settings → Color themes** to choose a palette for each appearance mode. Scroll either row to preview a palette.
Pi Roam keeps your System, Light or Dark setting.

[![Six of the twenty-one palettes: Dracula, Tokyo Night, Gruvbox, Catppuccin Latte, Solarized and Rosé Pine Dawn](docs/images/palettes.png)](https://github.com/QuangThai/pi-roam-theme/blob/main/docs/images/palettes.png)

- **Inkwell's own**: Ink, Tide, Moss, Ember, Clay, Rose, Dusk, Slate.
- **Well-known**: Dracula, Catppuccin, Tokyo Night, Gruvbox, Nord, Solarized, One, Rosé Pine, Everforest, Kanagawa, Ayu,
  GitHub, Night Owl.

![Color themes with Tokyo Night selected for dark mode and Ember for light mode](docs/images/themes.png)

### Chat and appearance

In **Settings → Preferences**, adjust chat width, HTML preview width, contrast and glass opacity.
Scroll down to **Text and code** to change text sizes and the code font.

![Preferences showing the chat width, contrast and glass opacity controls](docs/images/preferences.png)

## Keys for what you do most

Pi has no keys for New session, Switch session and Hide sidebar, and a theme can't give them any. Add your own in Settings,
Keyboard shortcuts, or for everyone on your Pi in `~/.config/pi/server/default/keybindings.json`. These follow Ctrl ; (⌘ ;
on a Mac), as Pi's keys for panes do, so no browser takes them:

```jsonc
{
	"pi.coding.new-session": { "add": ["mod+; n"] },
	"pi.sessions.switch": { "add": ["mod+; s"] },
	"pi.coding.hide-sidebar": { "add": ["mod+; b"] },
	"pi.coding.show-sidebar": { "add": ["mod+; b"] }
}
```

## On a phone

![The same chat in dark and light Ink, alongside Color themes on a phone](docs/images/phone.png)

## Work on it

[How it is made](docs/how-it-is-made.md) says what each file is for. To add or change a palette, edit `palettes/seeds.ts`
and run `npm run palettes`.

Try changes on `theme-lab`, a Pi of its own (port 8840, its own data), so the Pi people work with is never touched:

```sh
npm run lab -- start    # copies the theme in, starts theme-lab, prints a sign-in link (single use, keep it private)
npm run lab -- apply    # after a change; then reload the page (package.json changed: stop and start)
npm run lab -- off      # Pi's own look; `on` brings the theme back
npm run shots           # pictures with and without the theme, light and dark, into shots/
npm run lab -- stop
```

### Checking visual and performance regressions

Run `npm run verify` locally for TypeScript, Biome, plugin validation, unit tests and page stand-ins.
`npm run typecheck` and `npm run lint` run independently. Page tests use three workers to limit contention
and exit naturally, so a leaked handle is visible. Before deployment on Windows, run `npm run verify:full`
to include the account-free Microsoft Edge checks (`npm run verify:ui`). None of these commands deploys.

The browser runs below are separate. They require a signed-in, disposable
theme-lab and a session visible in the sidebar. Replace the sample titles with unique fragments of your own.

```sh
npm run test:visual -- baseline "chat with code" "--pane-title=project session"
npm run lab -- apply
npm run test:visual -- compare "chat with code" "--pane-title=project session"
npm run bench:startup
npm run bench:performance -- 8 "first" "second" "scrollable chat"
npm run bench:mobile -- "scrollable chat" --rounds=2
npm run bench:css -- "chat with code"
npm run bench:idle -- "quiet chat"
npm run bench:background -- "quiet chat" --minutes=30 --sample=60
npm run bench:memory -- --minutes=60 "first" "second" "scrollable chat"
npm run report
```

To trace CSS while switching sessions instead of forcing a full restyle, run
`node scripts/bench-css.mjs "first chat" "--switch-to=second chat" --top=12` with two distinct,
unique title fragments in the lab. This prints a separate 2.5-second selector trace without replacing
the regular CSS report. Compare the same interaction across builds and confirm any improvement with
untraced `bench:performance` runs. Tracing adds overhead; fewer selector attempts alone do not imply
faster rendering.

The combined visual suite runs all palettes, six additional views and simulated zoom at 80%, 100%, 125%,
150% and 200%. Zoom scales the CSS viewport and device pixel ratio together. A nonzero exit from comparison
means the run needs inspection. Check that all three suites completed before relying on a report.
The single-suite commands below are useful for focused checks.

The benchmark commands keep the last complete JSONL for each metric under `shots/metrics/`. To compare
timings, copy the reference JSONL files into `shots/metrics-baseline/` before testing the next build.
Keep CPU, network, session order, application data and browser version fixed. With five or more samples
per group on each side, the report flags median regressions above 20% for startup, warm session returns
and mobile frame p95. These flags prompt investigation and do not fail a build. Rebuild
`shots/report.html` after each batch. The report includes the current local screenshots and may contain
private content. Keep it out of version control. The Chrome tracing counters depend on the Edge version.
CPU throttling and network budgets are simulations. For a separate post-GC allocation sample, run
`node scripts/bench-switch.mjs --allocations --scroll 12 "first" "second" "scrollable chat"`.
The final row groups sampled bytes by the closest script on the stack. The shared plugin bundle includes
other plugins. Avoid interpreting these samples as a theme-only leak or reusing their timings for comparisons.

Use a signed-in, quiet lab with the theme enabled. Run `npm run shots` first if the local sign-in is missing.
Capture the original before applying the candidate. Use a unique, stable session title fragment in both commands.

```sh
node scripts/visual-regression.mjs baseline "List the files"
npm run lab -- apply
node scripts/visual-regression.mjs compare "List the files"
```

Add `--palettes=all` to both commands to check all 21 palettes (126 image pairs). To check a subset,
use the same ordered list on both runs, for example `--palettes=ink,tide,moss`. This overrides palette
attributes only in the test page and verifies the canvas colour of each palette before capture.

Compare exits with a failure if any pixel changes. Review the two sets in `shots/visual-regression/` before
replacing the baseline. Keep these private. Relative time labels, new messages and a different browser build
can invalidate a comparison. The test covers one conversation in light and dark at 390, 940 and 1360 CSS pixels.

For a session profile, use three distinct title fragments with a scrollable conversation last.

```sh
node scripts/bench-switch.mjs --profile --scroll 7 "Say only: hi." "Use a subagent" "List the files"
```

For a 30-minute memory run, replace the round count with `--minutes=30`. The timed mode includes profiling,
finishes the last three-session round and reports post-GC drift relative to the first warm round. Keep the
lab on the same revision throughout the run. Save stdout under `shots/` to inspect the samples afterwards.

Each JSON line records one switch. Exclude round 0 when comparing returns. Profiling adds CPU measurements
through the settle delay and a heap, DOM node and listener sample after garbage collection at the end of each
round. Compare runs with the same options. See [benchmark notes](docs/benchmark.md) for limitations.

For additional screens, pick a quiet chat containing a code block and a project session with Files and
Terminals available. Use a disposable lab with no active shells. These captures include visible file names
and account information. Keep them under the ignored `shots/` directory.

```sh
node scripts/visual-surfaces.mjs baseline "chat title" "--pane-title=project session"
npm run lab -- apply
node scripts/visual-surfaces.mjs compare "chat title" "--pane-title=project session"
```

This checks Settings, Files, the terminal pane, Inbox, code and the composer in both schemes at 1360 px.
Use the same `--surfaces=settings,inbox` or `--widths=1360,940,390` options on both runs to customize coverage.
The script checks that each requested view is visible and reports pixel differences, including live data.

To sample idle work, run `node scripts/bench-idle.mjs "chat title" 8 15` on a visible sidebar entry.
This prints eight 15-second browser counter samples. For local bundle captures with `js` and `css` fields,
run `node scripts/bench-bundle.mjs shots/base.json shots/next.json` to compare decoded sizes and gzip estimates.

`npm run check` checks types, lint and Pi's own rules for a plugin (`pi-roam plugin check`). `npm run test:page` runs the
theme on Pi's page stand-ins, under React's StrictMode. `npm test` checks that every token and attribute named still exists in the
installed Pi Roam and that text meets WCAG AA (4.5:1) in every palette: run it after every Pi Roam update.

Not covered: widgets' own colours, the logos, the browser's bar on a phone.

## Licenses

The theme is under the [MIT License](LICENSE). What it carries keeps its own:

- [The well-known palettes](palettes/palettes-LICENSE.txt), their authors'.
- Icons: [Lucide](icons/icons-LICENSE.txt) (ISC) and [Pierre's file icons](icons/file-icons-LICENSE.txt) (MIT).
- Inter and JetBrains Mono in `fonts/`, under the SIL Open Font License.

`"SF Mono"` is the code font on a computer that has it installed, until a person picks another; any other shows JetBrains
Mono. SF Mono is not in this repository: Apple's licence forbids embedding it.
