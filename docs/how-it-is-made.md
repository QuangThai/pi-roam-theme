# How it is made

What each file of the theme is for, by folder. [The README](../README.md) says what it looks like and how to use it.

At the root: what Pi and npm look for there, and what every folder uses.

| File | What |
| --- | --- |
| `web.tsx` | Loads everything below. It replaces five parts of Pi's: the row under an answer (`AnswerFoot`), drawing Pi's own row in it and naming the languages of its code, a pane's tab (`PaneTab`), the title in the top row (`CodingScreenTitle`), Share (`SessionHere`) and a phone's tabs (`SessionStripView`). It stores the four choices of `settings/` and the two of `palettes/`, and on the device which of the sidebar's groups are folded, whether files wrap their lines, and the branch and line counts each session last showed; it sends nothing out. |
| `server.ts` | Keeps the four settings of `settings/` and the two palettes, and puts the palettes this browser last saw on a page before its first paint. |
| `plugin.json`, `plugin.ts`, `messages.ts` | The manifest, the maker of the plugin's names, and its words. |

`styles/`

| File | What |
| --- | --- |
| `theme.css` | Ink, the first palette (`--th-*`, light and dark), and Pi's design tokens mapped onto it. Change Ink's colours here. |
| `palettes.css` | The same `--th-*` colours for every other palette, written by `npm run palettes`. |
| `touches.css` | The frame around the page that tokens can't say: sidebar, tabs, dialogs, the start screen. |
| `chat.css` | The conversation: messages, notices, the composer as one card. |
| `markdown.css` | Markdown and its code, the same in answers, files and documents. |
| `panes.css` | What opens beside a conversation: Changes, files, steps, documents, boards. |
| `settings.css` | Every settings list as a rounded card. |
| `requests.css` | What an agent asks for: its card, its sheet and the Inbox. |
| `phone.css` | What only a phone has: its top bar, sizes for a finger, menus from the bottom, Changes in one column. |
| `print.css` | A conversation on paper or saved as a PDF: its messages alone, over the whole width, on as many pages as they take. |

`palettes/`

| File | What |
| --- | --- |
| `seeds.ts` | Every palette by the few colours it is made of: canvas, text, accent and six hues, for light and for dark. Change or add one here, then `npm run palettes`. |
| `palettes-LICENSE.txt` | Whose the well-known palettes are. Their colours are their authors'; one too faint to read is moved in lightness alone, and Nord, which has no light theme, gets one from its own colours. |
| `derive.ts`, `written.ts`, `terminal-table.ts` | The rest of a palette worked out from its seed, every text moved until it can be read (4.5:1), and what `npm run palettes` writes of it for the page and for terminals. |
| `choice.ts`, `palette-hold.ts`, `attribute.ts` | The two choices, kept by Pi per person and by the browser for its next page's first paint, and the attributes on the page's root that carry them. |
| `bar-color.ts` | The browser's own bar (a phone's status bar, an installed app's title bar) in the page's colour. |
| `sliding-row.ts` | A row of palettes under a mouse: the wheel slides it sideways, it can be dragged and thrown, and the palette it comes to is the one in use. |
| `palette-section.tsx`, `palette-icon.tsx` | Themes in a person's settings: Pi's System, Light or Dark, and for each mode a row of palettes that scrolls sideways. |

`icons/`

| File | What |
| --- | --- |
| `icons.css`, `icons.svg`, `icons-LICENSE.txt` | Lucide's icons (ISC License) over Pi's, written by `npm run icons`: run it after a Pi Roam update. An icon it doesn't know shows as Pi draws it. |
| `file-icons.css`, `file-icons.svg`, `file-icons-LICENSE.txt` | A coloured icon per file type, Pierre's (MIT License) and two of our own (PHP, databases), in the file tree, file tabs, Changes and the card under an answer. Written by `npm run file-icons` from the tables in `scripts/file-icons.mjs`. Chips in a message keep Pi's icon: the page doesn't say their file's type to a stylesheet. |

`fonts/`

| File | What |
| --- | --- |
| `fonts.css`, `*.woff2`, `*-OFL.txt` | Inter (interface) and JetBrains Mono (code), both under the SIL Open Font License, with Vietnamese. |

`conversation/`

| File | What |
| --- | --- |
| `answer-files.tsx`, `turn-files.ts`, `turn-history.ts` | The files an answer changed, as a card under it, read from the conversation's record of `edit` and `write` calls. Files a shell command changed aren't recorded, so they aren't listed; a written file has no line counts. |
| `slack-messages.ts`, `slack-names.ts`, `slack-words.ts` | What pi-roam-slack writes for its agent, shown for a person: a thread's subagent named by when the thread started, in any language, a message's first line as `#channel · 1 message`, writers without their ids, what it asks an agent about a thread in one sentence with its own words behind Show details. The agent and the plugin keep theirs. |
| `slack-filter.tsx` | The filter of the subagents' list, by the names shown ("Dec 24"), while a Slack thread is in it. |
| `said-twice.ts` | A thing named after its kind says it once in the list "@" opens. |
| `card-room.ts` | The height that card had, kept for the tab, so a reload or Back doesn't move what is read. |
| `code-blocks.tsx`, `code-languages.ts` | The head of a block of code: its language, read from a finished answer's Markdown (one still being written, or a note between steps, shows none), and Wrap lines beside Pi's Copy. |
| `code-colors.tsx`, `code-repairs.ts` | An answer's code in its right colours on a slow page. Shiki gives a line half a second and Pi keeps what came of it; the block is coloured again through `useCodeColors` and what differs drawn over with CSS custom highlights, as Pi draws a document's comments. |
| `failed-count.ts` | "1 failed" held at the end of a run's line, where a narrow page cut it off. |
| `open-at-end.ts`, `reading-place.ts` | A conversation opens at its end in Safari too, and a reload comes back to the line it was left at. |
| `conversation-notes.tsx`, `failure-text.ts` | A failed answer shows the provider's sentence and a disclosure. Formatting preserves JSON keys and numbers. Copy details reads Pi's original text. Only a matching run failure immediately after a failed answer is hidden. Also the icon of a file named in a message. |
| `usage-details.tsx` | Links the open Context popup to its own composer through `aria-controls`. Pi supplies the cost label and breakdown. |
| `attached-pictures.tsx`, `attached-files.ts` | The pictures attached to a message being written, small over its words, each with a × that takes its chip out of the field. |
| `copied-draft.ts` | Where the files stood in a draft copied or cut, so a paste into a composer of the same tab attaches them again. |
| `sent-pictures.tsx`, `sent-pictures.ts` | The pictures sent with a message, above its words; a press opens Pi's viewer. One that can't be had stays Pi's chip. |
| `reuse.tsx` | Use as draft reads one input by its exact entry ID on demand. The author, conversation, field identity and empty state are checked before inserting. |
| `queue.tsx`, `styles/chat.css` | A queued input keeps Pi’s Edit and Cancel buttons and groups its localized status alongside them. Pi provides one note for a run of like messages. The theme shares that label backwards across contiguous queued rows from the same reader. The original stays visible until the footer mounts. A handed send uses its own upload or sending label. |
| `message-copy.tsx`, `copy-icon.tsx` | Copy beside a sent message's time, through Pi's own copy, so a file named in it goes as its path. |
| `recent-models.ts`, `used-last.ts` | The models last used, first in the picker's list, and the provider's name left off its rows where there is only one. |
| `failure-ways.tsx`, `said-again.ts` | Try again and Change model on the failure a conversation ends with: up to five pages of 100 entries, stopping at the latest input even when its author is someone else. |
| `recall.tsx`, `composers.tsx` | ↑ in an empty composer brings back what the reader sent, by Elanor's own `useRecall`; and the composers on the page, for a part elsewhere to write in one. |

`session-bar/`

| File | What |
| --- | --- |
| `not-open-word.ts` | What the dot on a + is about: "In this session, not open" over those things in its menu. |
| `cut-name.ts`, `cut-names.ts` | A session's name as it is read: "…" where Pi cut it at 100 characters, in the top bar and in Search, and a space after a file it starts with, in the sidebar too. |
| `session-bar.tsx` | Changes shows the branch and uncommitted line counts beside Terminal on the desktop title bar. The lines are read as a session opens, a turn ends and the person comes back to the page: a commit made in a terminal shows then. |
| `session-name.tsx` | The project and the session, first in the top row. It takes the row, so the tabs of views open beside the conversation have one of their own under it. |
| `session-add.tsx` | The + in the top bar while the conversation is alone; with views open each row of tabs ends in Pi's own. |
| `session-share.tsx` | Share and who else is in a session, in the top bar in place of Pi's button above the composer (`SessionHere`), whichever view shows; in the tour it stays there. |
| `session-strip.tsx` | A session's tabs on a phone, in place of Pi's strip (`SessionStripView`): none while the conversation is alone, its + then in the top bar. |

`panes/`

| File | What |
| --- | --- |
| `pane-tab.tsx`, `relative-path.ts` | Replaces Pi's PaneTab. File tabs share file actions with the tree and offer relative paths on the session machine. |
| `file-filter.tsx` | Filters the expanded tree by name or path, retaining parents for context. Keyboard navigation steps through matches alone. |
| `file-find.tsx`, `find-pattern.ts` | Scans numbered text only while searching. The query is spelled each way its accents can be stored. It maps matches across syntax spans and uses CSS highlights for the current match and up to 500 nearby matches. |
| `tab-name.ts` | Names that start alike are cut in what they share, so each tab still tells itself from the others. |
| `file-kind.ts` | A file's type at its foot in a word: "JSON", "PNG image". English only: a translation stands for a language's whole catalog. |
| `file-wrap.tsx`, `line-rows.ts` | Wrap lines at the foot of a file read as text, one choice for all files on a device; the numbers stand beside the first row of their lines. |
| `list-keys.ts` | Enter and Space on a terminal of the list, or on a file in Files, open it, as a press does. |
| `file-menu.tsx` | Right click on what is listed in Files: Open, Add to chat, Copy path, Download. What a row is, is read off the drag it would start. |
| `table-viewer.tsx`, `table-words.ts` | CSV and TSV viewer. Filtering and sorting precede pagination at 100 rows per page. Decimal commas and dot-grouped thousands are inferred from the column before filtering. Pi's text viewer remains available. |
| `thing-icon.tsx` | The icon of a document, a board or a widget on its tab, its kind read from the session's things. |
| `ended-terminals.tsx` | "Close 9 ended" over the list of terminals, which presses the × of each in turn. |
| `tab-in-view.ts` | A pane's open tab, and the open one of its terminals, scrolled to where its × can be reached. |
| `pane-place.ts` | Keeps a conversation, and what else was scrolled, in place as Pi moves its pane to open or close another beside it. |

`sidebar/`

| File | What |
| --- | --- |
| `rail-head.tsx` | The sidebar's first row on a desktop: Pi's mark, Search and Collapse, New under them (look: `styles/rail-head.css`). |
| `needs-you.tsx` | The sidebar's first group: sessions waiting for an answer of the reader's, from any project. Not drawn while there is none. |
| `archive-foot.ts` | Archive at the sidebar's end, over the foot, and the list ending where it starts; the open session stays over it as it opens. |
| `rail-groups.tsx` | Pinned, Sessions and Projects over their groups, each folding its own; the open session stays in sight (look, and Pi's Archive in the same way: `styles/rail-groups.css`). |
| `place-status.tsx`, `place-news.ts` | A folded project's status in the sidebar: Working, Failed or unread, from the sessions right in it. |
| `failed-sessions.ts` | How many failed sessions a folded group hides, for its word to say. |
| `whole-name.tsx` | The whole name of a row whose own is cut, beside the sidebar, on pointing at it or reaching it by the keyboard. |
| `waiting.tsx`, `waiting-sessions.ts` | "Needs you" on the sidebar's sessions with a request the reader can answer, read from the Inbox (its newest 100). |

`terminal/`

| File | What |
| --- | --- |
| `terminal-palette.ts`, `terminal-colors.ts` | The terminal's 16 colours, and text no lighter or darker than can be read (4.5:1) on its own background, whatever a program or a prompt picks. |

`settings/`

| File | What |
| --- | --- |
| `code-type.ts`, `code-type-settings.tsx` | Text size, Code font, Code text size and Terminal text size, four rows in a person's settings (Preferences, Text and code); Pi keeps them per person. |
| `bar-width.ts` | How wide a scrollbar stands in Firefox, which only a measure tells. |
| `skill-rows.tsx`, `skill-words.ts` | The skills listed in Settings, each a row with two lines of what it does and the rest after a press; Pi's one text of a skill taken apart. |
| `theme-row.ts` | "Theme" in Preferences leads to Themes instead of opening its menu. |

`page/`

| File | What |
| --- | --- |
| `tip.tsx` | What an icon alone is for, said on pointing at it as Pi says it of its own. |
| `tab-title.tsx`, `title-words.ts` | The browser's tab says the open session's name, and before it `?` where it needs an answer, `●` while it works, and `✓` or `!` where it ended out of sight, until it is seen. |
| `on-paper.ts` | What is printed of a conversation: a still copy in the light colours, made as the print starts, before Pi draws its page anew for the paper's width. |
| `search-groups.ts` | Messages found one after another in the same session, under its name once. |
| `rename-field.ts` | Rename in the command menu starts with the name there is, selected. |
| `day-clock.ts` | Every time in English on the clock of 24 hours, as the conversation has it: Pi's own sentences with the time in them written so. |
| `settings-commands.ts` | The pages of the settings in the command menu, each by its name: the person's, and those of Pi's things (Vault, Skills, Session defaults…). |
| `settings-up.tsx` | "‹ Global Settings" over the Plugins and the Policy page, which Pi opens without the sidebar or a way back. |
| `move-dialog.tsx` | Pi's Move with every place in one list, in place of its levels; its report and choices as they were. |
| `way-home.tsx` | A page with nothing but "Not available" says what may have come of it and has a button home. |
| `wrap-icon.tsx` | The icon of Wrap lines, in an answer's code and at a file's foot. |
| `watch.ts` | The one observer of what comes and goes on the page; a part names a selector and looks again only when something of its own did. |

A component's own styles stand beside it as `<name>.module.css`. `scripts/` writes the icons and runs the lab below, `test/`
holds the tests.

Rules that keep it alive across Pi's updates: tokens first; then Pi's documented extension points
(`docs/ui-extension-points.md` in Pi Roam); a selector last, on a `data-` attribute, never on a generated class name.

## Fast

A letter typed, a session opened and a menu each make the browser work out styles again: of some fifty elements, or of
the whole page, as the selectors say. Three kinds made it the whole page, and are not to come back (`test/theme.test.mjs`):

- `:root:has(…)`, `main:has(…)`, and a bare `:has(…)` with something after it (`:has(> a) b`): any change below them counts.
  A part of the theme puts an attribute on the root instead, or the rule starts at what it styles.
- `:is([a], [b], …)` as a whole selector: tried on every element. A plain list is kept by attribute.
- `::highlight(…)` on any element: of `code` alone.

Slower than they look, each found by measuring (the first has a test):

- `[style…]`: every change of an element's `style` has all below it looked at again.
- `:has(…)` tried on many elements: what is cheap to ask stands before it (`ul:not([data-coding-rail] *):is(:has(…))`),
  or a part of the theme says it in an attribute (`data-quangthai-folded-…`, `data-quangthai-named`).
- `[aria-hidden]` above something else: a dialog sets it on most of the page.
- A custom property set on every button, or on the sidebar: what is inside is worked out with it. Only where it shows, as
  on `:focus-visible`.

In code: read every size, then write (`slack-names.ts`); watch the smallest part that can change, not the whole page;
ask one joined selector before many (`page/watch.ts`), as this runs for each piece of an answer.
