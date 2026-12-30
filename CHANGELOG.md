# Changelog

This file tracks user-visible changes and deployment requirements for Inkwell (`quangthai.theme`).
Ink is the default palette.

## [0.2.0] - 2026-12-30

Inkwell targets Pi Roam 1.11.0.

### Changed

- Preserve highlights on untouched lines during large streaming updates and reuse code block controls.
- Stage deployments before replacing the installed theme; recover the previous files if the swap fails.

### Fixed

- Release obsolete code highlights and avoid reconnecting stopped page observers.
- Preserve updated accessibility labels when Pi reuses a Slack message field.

- Long Move dialog titles no longer split emoji or letters with combining marks at the truncation boundary.

## 0.1.0

### Added

#### Appearance and preferences

- Choose from 21 palettes for the interface, syntax highlighting and terminals.
  Light and dark modes remember separate choices and follow Pi's System, Light or Dark setting.
- Preview palettes by scrolling or dragging the rows in Settings → Themes.
  The browser toolbar on supported phones follows the active palette.
- Adjust page, code and terminal text sizes independently and choose a code font.
  Inkwell includes Inter, JetBrains Mono, Lucide icons and file type icons.
- Returning Home shows a landscape tinted by the palette, with a sun on wide screens.
  The first-run setup keeps its original artwork.

#### Sessions and navigation

- Group sessions by project, pin them and fold sidebar sections. **Needs you** brings pending
  requests to the top. Session labels distinguish working, unread and failed states.
  Folded groups show failures, and Archive scrolls independently above Inbox.
- See the active session and its status in the browser tab. The session bar groups the branch
  and change counts with shortcuts to Terminal and Share.
- Find settings from the command menu, including keyboard shortcuts, sign-in, text size,
  appearance and colour themes. Owners can also find Policy.
- The Move dialog lists destinations together, marks the current location and adds a filter for longer lists.
  Use the arrow keys, Home and End to navigate destinations.
- Rename session and Rename project open with the current name selected. Unavailable pages offer a way back to Home.
- Recognise Slack threads by readable names in the sidebar, search results and subagent filters.
  Expand setup details when needed.

#### Conversations

- Opening a file from a conversation, or closing its pane, keeps the conversation where it was. The file pressed stays
  under the pointer while the lines fold at the new width.
- Attached files show their icon and name without Pi's “Upload ›” before it, in the composer and in messages.
- The caret and the words after a chip in the composer, such as a long paste, stand clear of it.
- Copy or cut a draft with pictures or files and paste it into any composer in the same tab: the files come back in
  place with their previews, where only the name `image.png` came before. Pictures also show their previews when a sent
  message is pasted, recalled with ↑ or used as a draft.
- Copy a sent message with full file paths or choose **Use as draft** to restore its file mentions in the same
  conversation's empty composer. Use ↑ and ↓ to browse recent messages without editing the originals.
- Preview or remove images before sending. Open sent images in Pi's viewer.
  Follow file links in answers and inspect the changed files listed below each answer.
- See each queued message's delivery mode, progress and available Edit or Cancel actions.
  Failed answers offer **Try again** and **Change model**. Expand provider errors to read
  details or copy the original error.
- Wrap or copy code from its block header. Print the conversation in a light layout
  with file cards and icons, without the surrounding workspace.
- Access the four most recently used models at the top of the model list on the current device.

#### Files, tables and terminals

- Filter expanded folders by file name or relative path. Use the arrow keys and Enter to
  open a match. File and folder menus offer actions such as Add to chat, Copy path,
  Download and Upload here where available.
- Use **Find in file** in a focused text pane. The configurable shortcut defaults to
  Command+F on Apple devices and Ctrl+F elsewhere. Search starts with selected text,
  supports case-sensitive matches and remembers the query and position per tab.
  Enter and Shift+Enter step through matches. Escape closes search.
- Open CSV and TSV files as sortable tables with a sticky header, totals and 100 rows
  per page. Filter across all rows, use Find in file to focus the filter, or enter a
  page number to jump directly to it.
- View the file type and size in the footer. Wrap lines remembers the setting for the next file.
  Web and PDF previews use the full pane height.
- Identify same-named files by their nearest distinct folders. Tab menus include Keep open,
  Show in Files, Copy path and actions to close neighbouring tabs.
- Close a single pane directly with ? or press Delete on a focused tab. Keyboard focus stays in the tab group.
- Hide the terminal panel with × while shells keep running. Select terminals to close,
  review the affected sessions before confirming and see progress or interruption details.

### Changed

- Open the context meter to see token usage, cache and cost. Select the cost to open the full breakdown.
  The branch now appears with Changes on wide screens. The device control stays visible beside
  the context meter while you read and type.
- The default English composer prompt now reads “Ask anything…”. Placeholders use slightly smaller, softer text.
- Aligned typography, spacing and controls across messages, Markdown, the composer,
  settings cards, menus and dialogs. Code inside a sentence scales with the surrounding text.
- Kept the session bar and composer in place while conversations load. Short start screens
  reserve more space for the model picker and Send button.
- Hid Changes in sessions without a repository. In repositories, the Branch view shows the comparison target.
- Simplified the phone layout with a single top bar, bottom sheets and larger touch targets.
  Compact tab strips and horizontal terminal lists support wheel scrolling.
- Improved contrast for touch keyboard modifiers in Terminal and made active keys easier to distinguish.
- Grouped message search results by session. Inbox shows each request before its source.
  Share explains agent permissions and makes participant identities easier to read.
- Made skill descriptions expandable, grouped device sign-in options and added navigation
  back to Global Settings from Plugins and Policy.
- English timestamps in settings, Inbox and requests use the same 24-hour format as conversations.
- **Scroll to the end** dismisses as scrolling finishes, respects reduced motion and
  stops intercepting clicks when hidden.

### Fixed

- On phones, composer suggestions show command and skill descriptions below their names. Long names no longer
  push the list sideways, and folder controls keep their space.
- Long subagent names, model labels and failure details wrap in the list. The Slack thread filter announces
  empty results and leaves archived subagents separate.
- Find in file matches accented words however the file stores their accents.
- CSV and TSV tables preserve the reading position across tab switches and temporary filters.
- Files guides pasted paths through the folder tree and limits keyboard navigation to visible matches.
- Printed conversations wrap long paths and inline code in Markdown tables to keep the last columns visible in PDFs.
- Action sheets wrap long names and descriptions so sessions and projects with similar names are easier to distinguish.
- Image previews stay associated with the correct attachment through upload and delivery,
  including different screenshots of the same size. Removing an image skips pending
  thumbnail work. Preview failures preserve the original file.
- Draft recall and retry stay in the correct conversation. Retry targets the latest failure
  even after long tool runs. Duplicate end-of-run errors no longer obscure other failures.
- Returning to a conversation preserves the reading position as the layout changes.
  The first scroll gesture stops automatic repositioning.
- Sidebar tooltips update after live renames. Pinned sessions waiting for input appear
  only in Needs you and return to Pinned after the request is answered.
- Rapid palette changes preserve the latest preview in each mode. Failed saves restore
  the saved selection. Scrolling the page over a palette row no longer changes the palette.
- Long greetings stay clear of the sun. Alternate palettes use a subtler background tint
  to maintain text contrast. Forced-colour mode omits the decorative landscape.
- Long file names, paths, model choices, plugin controls and terminal actions remain
  readable in narrow panes and at large text sizes. Markdown tables and numbered lists
  fit narrow readers without losing list markers.
- Keyboard focus follows the visible order in the session bar and Changes. Files and
  terminals open with Enter or Space. Focus indicators remain visible on links,
  switches, tab controls and terminal actions.
- Keyboard shortcuts for file search and text size use Pi's platform conventions.
- Text fields and the composer retain their border while typing. High-contrast mode
  distinguishes the selected Changes scope, and screen readers announce change counts.
- Table parsing respects tab delimiters, leading blank lines and CR line endings.
  Sorting handles decimal commas consistently after filtering, and amounts grouped by dots (1.200.000) by value. Page input accepts digits only.
- German conversations retain Pi's translations. The development dependency
  `marked-cjk-friendly` is pinned to 0.1.3 to preserve Markdown emphasis in Pi Roam 1.11.0.

### Performance

- Scoped style updates and DOM queries to reduce browser work during typing, session
  changes and menu interactions. See the [benchmark results and methodology](https://github.com/QuangThai/pi-roam-theme/blob/main/docs/benchmark.md).
- Large pasted images decode one at a time. File filtering skips unnecessary work in
  hidden rows, and editing a page number no longer redraws the table on every keystroke.

### Deployment and testing

- Live deployments check the current commit against local `main`, the last fetched
  `origin/main` when available and the last recorded deployment. A stale checkout is
  rejected before the installed theme is replaced. Concurrent deployments to the same
  Pi are guarded by a lock. Update older checkouts before deploying from them.
- The installed theme records `HEAD` in `.inkwell-revision`. Uncommitted edits are copied
  but have no revision of their own. See the [deployment instructions](README.md#install).
- The isolated `theme-lab` instance uses port 8840. `npm run check` includes Pi's plugin
  validation, and `npm run test:page` exercises page behaviour using Pi's test environment.

[0.2.0]: https://github.com/QuangThai/pi-roam-theme/tree/v0.2.0
