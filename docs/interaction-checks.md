# Ink interaction checks

Run `npm run check`, `npm test` and `npm run test:page` from the same checkout. The page suite uses stand-ins for Pi and the tests below run without a live account. For a visual pass, use a lab session with disposable data. Check both keyboard and touch, including resize while a control is active.

| Surface | Sequence and expected result | Regression coverage in test/ |
| --- | --- | --- |
| Attachments | Paste different images with the same filename into two composers. Finish the second upload first. Each preview stays with its composer. A rejected upload must not supply a later preview. | attachment-ownership.test.mjs |
| Code | Turn on Wrap, replace the copy header and add an unrelated snippet. The first retains Wrap, the second starts unwrapped. Each has one control. | code-actions.test.tsx |
| Markdown table | Use the arrows to reach an edge and reverse direction. Widen the pane until the table fits. If an arrow had focus, Copy takes focus. | code-actions.test.tsx |
| Files | Filter away the current tree row. Tab reaches the matching file. Escape clears the filter. | pane-focus.test.tsx |
| CSV and TSV | From page two, filter and sort, then press Escape on a header. The previous page returns. At the last page the scroll region remains reachable. | pane-focus.test.tsx |
| Move and search | Filter projects, arrow into the list, then press Escape. Focus returns to search without moving anything. Search messages in two sessions with identical names and verify both headings. | page.test.tsx |
| Palettes | Resize the row, use Home and End, then release a drag outside it. The selected card stays visible and no later mouse movement changes it. | palette-navigation.test.mjs |
| Mobile sidebar | Open the drawer at 320, 390 and 430 CSS pixels. Resize its footer and expand Archive. The two never overlap. Open another tab in the background and check that the active tab and close control stay visible. | archive-foot.test.tsx and visual tab check |
| Terminals | Use the simulated lists in the test. Remove a neighbouring pane during a batch and verify that the remaining list keeps its state and restores focus without stealing it. | terminal-lists.test.tsx |
