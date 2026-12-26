# Pi Roam theme performance

## Idle controls and constrained devices after 8a983b7

The comparison used Edge 159 on Windows with an isolated copy of 8a983b7 and only this round's theme
changes. Each page used its own captured plugins and theme stylesheet, except for the network runs that
needed real transfers. Timed runs shared the machine with other work. No production instance was changed.

### Live listeners and DOM queries

- In Node 26 Pi stand-ins, 200 successive windows each contained 24 file-only bubbles, one image and
  25 replies. SentPictures registrations on the mounted attachment hosts fell from 3,550 to 142 per
  window, 710,000 to 28,400 in total over 10,000 messages. The conversation reads and actual picture
  controls remain. These counts cover this component alone. They do not predict total browser listeners.
- Four or eight panes mixing non-text files and single-terminal lists previously registered 568 or
  1,136 listeners on unused portal hosts. The new version registered none there. When controls were
  needed both builds registered the same counts. Neither retained any of the 240 tested hosts after GC.
  A host which has already received controls can keep React listeners until the host is detached.
- Before Preferences opened, 500 batches of four simulated events triggered 2,000 ThemeRow ancestor
  lookups before and zero after. Median time per 2,000 events was 29.69 and 18.84 ms in eight pairs.
  Twelve sidebar updates triggered 24 document-wide sidebar queries before and zero after. Updates now
  use the observer's mutation records. Remounts still find the whole list.

### Startup, scrolling and style

[Eight alternating desktop startup pairs](startup-983.csv) with fresh contexts and local bundles yielded
median composer visibility at 2,243.5 and 2,193 ms. First contentful paint was 1,428 and 1,438 ms.
These small differences do not establish a speedup. The two gzip-9 estimates for the JS facet plus theme
CSS were 201,413 and 201,483 bytes, excluding external assets. [Five direct cold loads](network-983.csv)
include a single sample per profile. Fast 3G and Slow 4G are explicit simulated throughput and latency
budgets on loopback. The mobile profile also changes the viewport, so CPU is not the only variable.

[Touch samples](mobile-983.csv) use 320, 390 and 430 px, two rounds per width with CPU rates reversed
on the second pass. The median 40-frame sweep p95 was 17 ms at normal speed on both builds. At 4× and
6× slowdown the candidate measured 117 and 191.5 ms. The baseline measured 108.5 and 350 ms in a
separate batch. Load varied and the device is emulated. Slow CPU scrolling still stalls. The candidate
had no page or drawer overflow, and the bottom distance was zero throughout the 18 samples.

Edge selector tracing forced a restyle of Home, a chat and Settings. Grouping the sizing declarations
with the existing rules removed one pass of the last-child selector over spans. Attempts fell from 220
to 165, 1,964 to 1,473 and 1,084 to 813 respectively. Chat-wide theme selector attempts fell from
450,100 to 449,564. A trace counts selector spellings shared by Pi and the theme. It is not a timing
benchmark. The theme keeps off-screen content, typography and animations unchanged.

### Screen comparisons

The 12 additional screen pairs matched pixel for pixel. For the 126 conversation comparisons, six desktop
pairs differed on 4–11 avatar edge pixels by one step out of 255 per channel. All other pairs matched.
An initial zoom pass caught a faint border and scrollbar differences. At 150% zoom two baseline contexts
also had different off-screen height estimates. After scrolling through the transcript all four control
contexts agreed on the same height and visible row positions. The zoom suite now measures the history
before comparing the bottom. All ten warmed pairs matched with the composer visible and no horizontal
page overflow. The test models zoom via viewport and DPR. It does not alter browser preferences.

### Background work

The [hidden tab run](hidden-983.csv) checked document visibility and its change count throughout 30
one-minute samples, with one foreground sample at either end. Median browser task time was 1.575 ms
per hidden minute. One 1,132.79 ms sample accounted for most of the 1,325.31 ms total. Post-GC heap
was 47.96 MiB before hiding and 49.10 MiB after showing the tab again. These counters cannot attribute
the spike to the theme or measure energy consumption.

### Session memory and allocation sampling

[879 rounds in one hour](heap-983.csv) completed 2,637 switches, each settling at the bottom.
The median of the sweep p95 intervals was 17 ms. From the first warm sample to the end, nodes stayed at
6,965, listeners went from 7,721 to 7,715 and post-GC heap went from 61.26 to 68.51 MiB. It measured
68.35 MiB at 30 minutes and peaked at 68.70 MiB. The last half hour added 0.16 MiB.

Separate 12-round allocation runs sampled surviving allocations after the first two rounds. The baseline
and candidate both ended at 63.08 MiB. About 0.30 and 0.34 MB of sampled bytes respectively were attributed
to the shared plugin bundle versus 6.89 and 6.67 MB to other scripts. An additional 60-round candidate
sample attributed 0.48 MB to the plugin bundle and 9.10 MB to other scripts. Stack attribution and sampling
are approximate. They do not identify the retaining object, establish a leak or isolate this theme from
other plugins. Keep these instrumented runs separate from latency tests.

## Transcript controls, streaming and session activity after 39b68e7

The comparison uses a clean snapshot of 39b68e7 plus the performance changes alone. Other sessions were
changing the checkout and the shared lab. For browser runs we captured both compiled theme builds and served
the corresponding JS and CSS locally to each test context on Edge 159.0.4402.78, Windows. Browser timings
include concurrent work on the same machine. The Node runs used Node 26.15.1 and jsdom.

### Focused measurements

| Workload | Before | After |
| --- | ---: | ---: |
| React portal listener registrations, 100 replacements of 50 messages | 497,000 | 4,970 |
| Six streamed replacements with 32 outstanding repairs, 10,000 lines | 458.11 ms | 61.75 ms |
| Updating 50 attachment chips in sequence | 416.15 ms | 187.95 ms |
| Removing those chips in sequence | 185.35 ms | 81.71 ms |
| Switching palettes, median per choice across 500 choices | 23.10 ms | 11.26 ms |
| Terminal pane lifecycle, median per cycle across 500 cycles | 8.35 ms | 5.70 ms |
| Healthy session activity, 1,000 sidebar rows with 10 failures | 55.81 ms | 0.12 ms |
| Excerpt text update with 36 search results | 1.47 ms | 0.57 ms |

These are isolated measurements. No live model, browser paint, terminal processes or attachment uploads
were involved. Each 50-message window mounted 25 message controls, five code toolbars and five table toolbars.
Both builds registered 4,970 listeners on first mount. Only hosts detached and replaced in the same batch
are reused, with new control state. This measures cumulative registrations, not the live listener count.
The sidebar skips recounts only when the changed active row cannot affect a failure count.

The continuous stream ran for 600.054 seconds with 9,353 single-line updates of a 10,000-line block with
two tokens per line. It checked 32 active repairs on each update and zero remaining ranges on teardown.
Median update time was 15.16 ms and p95 was 49.48 ms with the observer and checks included. Four hundred
randomized batches matched the old range contents and offsets. The attachment test mocked image decoding
and object URLs. All 50 previews kept identity and released their URLs. The simulated typing, IME and paste
batch did not show a reliable speedup. Terminal tests used widths 320, 390, 430, 768 and 1360 px. Neither
build retained a detached pane in the forced-GC check. The palette tests verified all checked values.

### Terminal CSS and visual parity

The narrow terminal rule now tests Pi's work container before looking for its list. A forced restyle
on 7,810 elements without a terminal reduced that selector's attempts from 7,994 to 450 and all theme
attempts from 1,336,809 to 1,329,265. Both matched zero terminal containers. With a terminal added,
the final compiled sheets took 41.26 and 41.56 ms median in 16 alternating pairs, eight wins each.
There is no clear elapsed-time gain. All computed properties tested on 50 nodes and pseudo-elements
matched across light and dark at 320, 420, 639, 640, 641 and 910 px and in the narrow mobile variant.

After waiting for project controls to arrive, all 12 additional screenshots matched at 1360 × 820
(Settings, Files, empty Terminal, Inbox, code and composer in both schemes). The first captures had
different Git counters or title controls, so the script waits for those before taking a screenshot.
The three-page control used two baseline pages and one candidate. Visible element bounds, order and
sampled styles matched for all 126 palette, scheme and width combinations. Strict pixel parity held in
122 cases. In light Dusk, light Dracula and dark Tide at 1360 px, four to 19 avatar edge pixels differed
by a single channel step. Light Rose at 390 px had four differing pixels within a table link. The same
Rose and Dracula differences appeared between baseline pages. There is no masking or tolerance.

### Browser cost and bundle size

[Eight startup pairs](portal-startup.csv) alternate the order of two fresh contexts after one warm-up pair.
The desktop composer became visible in a median 2,089 ms on the baseline and 2,112.5 ms on the candidate.
First contentful paint was 1,318 and 1,300 ms. Routing from local captures excludes real transfer cost.
[Eight 15-second idle samples per build](portal-idle.csv) recorded median task time of 33.09 and 31.71 ms.
Each page had 3,387 DOM nodes and 5,919 listeners during sampling. Neither test establishes a clear speedup.
These CPU counters do not measure battery use.

The JS facet and theme stylesheet together grew from 846,999 to 847,847 decoded bytes. Their separate
gzip-9 estimates total 200,209 and 200,689 bytes. Embedded CSS maps accounted for 37,427 compressed bytes
on the candidate. Pi emits those maps. The theme leaves the host's build and all font and icon assets intact.

Across equal windows of 38 three-session rounds, excluding the first three opens, the first transcript frame
took a median 428 ms before and 369 ms after. Browser tasks through the settle delay took 641 and 551 ms,
including 301 and 255 ms of style recalculation. The runs were sequential with changing machine load, so
these numbers describe the samples only. Both recorded a median 17 ms p95 interval on the scroll sweeps.

### One-hour memory run

[All 875 rounds](memory-60min.csv) used the same candidate page for 3,602.972 seconds. Every one of the
2,625 switches settled at the bottom. Each round sampled memory after a scroll sweep and explicit GC.
From the first warm round to the final sample, DOM nodes remained at 6,965 and listeners went from 7,721
to 7,715. JS heap grew from 61.32 to 68.65 MiB with a peak of 68.69 MiB. The nearest 30-minute sample
was 68.18 MiB. Growth slowed to 0.47 MiB in the last half hour. This test does not identify the source
of the retained memory or establish the absence of leaks in other workflows.

## Startup, touch and palette checks against 43a18d0

On Windows with Edge 159.0.4402.78, each test page used its own captured plugin bundle.
The baseline and candidate compiled theme CSS were byte-identical. The lab was also serving other work,
so comparisons used the same host and pinned bundles. Other workloads affected timings.

[Startup samples](startup-pairs.csv) use eight alternating pairs after one discarded warm-up pair.
Each run uses a fresh desktop context at 1360 × 820, dark, scale 1. Routing serves the captured JS and CSS
from local memory and disables HTTP caching. Ready measures the first visible composer, FCP the browser's
first contentful paint. Task, style and script include the following 600 ms. Values are median milliseconds.

| Build | Ready | FCP | Task | Style | Script |
| --- | ---: | ---: | ---: | ---: | ---: |
| ver43 | 2061.5 | 1186 | 1722 | 318.5 | 1101.5 |
| final43 | 1392.5 | 1138 | 1154.5 | 111 | 805 |

The candidate reached the composer sooner in seven pairs. A separate three-run batch using the lab directly
gave medians of 2043 and 2300 ms respectively on cold opens, 1753 and 1650 ms warm. These runs do not establish
a fixed startup gain. An experimental rewrite of the three desktop transcript column selectors won only five
of ten forced restyle pairs, so the original selectors remain.

[Touch samples](touch-pairs.csv) use the same paired order in two warmed contexts with mobile emulation,
390 × 844 at scale 2. Each sweep traversed the same chat in 40 animation frames. Both builds recorded a
17 ms p95 frame interval in every measured sweep, a 10,200 px transcript, zero page overflow and zero
distance from the bottom at the end. Median task time was 261 versus 288.5 ms and style time 26.5 versus
28.5 ms. Results were mixed across pairs. This measures scripted scrolling on desktop hardware.

### Thirty minutes of session switching

[Post-GC samples](memory-30min.csv) cover 433 complete rounds, 1,299 switches, each settling at the bottom.
The first run was discarded when another lab build appeared. The measured run pinned the candidate JS and
CSS, checked the page time origin every round and used `--scroll --minutes=30`. Three existing sessions were
reopened in turn. A scroll sweep and explicit GC followed the third switch in each round.

From the first warm sample to the last, the JS heap grew from 61.07 to 69.10 MiB. It reached 68.68 MiB
at 15 minutes and 68.92 MiB at 20 minutes, growing 0.18 MiB in the last ten minutes. Listeners started
and ended at 7,717 and nodes fell from 6,956 to 6,945. This covers a repeated workload in one browser
page. It does not identify the source of retained memory or rule out leaks in other interactions.

### Isolated work

- Defer expansion of 42 ANSI maps until needed. Compiled module initialization in Node 26.15.1 fell from
  0.542 to 0.019 ms in 11 alternating pairs. The warm lookup cost was about 0.7 microseconds in both.
- In Pi page stand-ins, saving glass from 50 to 74 produced one root style mutation instead of three.
  Contrast from 100 to 90 produced one instead of five. Neutral values use the existing CSS defaults.
- Rendering 100 pending status labels in jsdom eliminated 14,200 listener registrations on those boxes.
  This has no effect on rows without a waiting label.
- Ten text-only progress replacements in a filtered 1,000-row file tree triggered zero scans instead of ten.
  Attribute and structure changes still refresh results. Composer event guards saved about a microsecond
  per synthetic event. No typing latency improvement is claimed.

### Visual checks

The lab's live sidebar changed during the first runs. Pinning the time for relative labels keeps timers
running and does not freeze incoming server data. For the final control, two baseline pages and one
candidate page used the same reference time and the same conversation. They captured 21 palettes in
light and dark at 390, 940 and 1360 px, height 820. For visible elements all 126 comparisons matched
in order, bounds, colour, background colour, font, line height, display, border radius, opacity, padding
and margin. The strict screenshot comparison matched 122 of 126 pairs. Clay, Moss, Night Owl and Tokyo Night
in light mode at 1360 px differed on 6–18 avatar edge pixels by one channel step out of 255. The baseline
against itself showed the same kind of variation in three pairs. A separate longer settle delay did not
eliminate raster differences. No masking or pixel tolerance was applied. Images stay in ignored local storage.

## Toolbars before the first style pass

Compared 42b7c7a with the local changes in headless Edge 159 on Windows, dark, 1360 x 820. Each context got its own compiled JS and CSS.

Opening the long chat styled it twice. Pi's own prose rules make a change inside an answer restyle that answer, and the Wrap and Copy table buttons were rendered after the first pass. They are now rendered in the mutation observer's turn, and table widths are read by one shared ResizeObserver before the paint. Elements styled in one return, from UpdateLayoutTree in a trace: 24,115 before, 14,410 after. After rebasing on ff79f4c: 24,145 and 14,434.

Selectors with no attribute, class or tag to index their subject by, such as `&::before` under a selector list or a bare `:has()`, are tried on every element. The costliest were split or given a cheap test ahead of `:has()`, keeping their specificity. One forced restyle of the warmed chat tried the theme's selectors 1,749,150 times before and 1,563,510 after. The traced time went from 245 to 167 ms, one sample each, inflated by the tracing.

[Eight alternating pairs](toolbar-switch.csv) switched from a short chat to the warmed long one. The browser counters run from the click until 700 ms after its content.

| Median ms | Previous | Revised | Pairs improved |
| --- | ---: | ---: | ---: |
| Style recalculation | 1077 | 788 | 8 of 8 |
| Browser tasks | 1845 | 1699 | 7 of 8 |
| Layout | 81.5 | 74 | 7 of 8 |
| Script | 369 | 343.5 | 5 of 8 |
| Frame with transcript DOM | 1147.5 | 1162.5 | 4 of 8 |
| Scroll sweep | 592 | 566.5 | 6 of 8 |

The table covers both changes together. The computer was busy with other work, so only compare within pairs. Content does not appear sooner: the saved work came after that frame. Scrolling is not established as faster, and typing 29 characters showed no difference.

Every return had 31 rows, 30 Wrap buttons and 47 table toolbars. Scroll height on return was 40,213 px before and 41,233 px after. Off-screen tables used to be measured without their 30 px toolbar until scrolled to. Scrolled through, both builds end at 63,418 px, with 17 changes of height on the way before and 5 after. Tables too wide for their column had the same arrows in both builds before being scrolled to: 17 of 47 at 780 px and 33 of 47 at 390 px.

Screenshots at the end of the chat matched at 390, 940 and 1360 px in dark mode. On one DOM, every computed property of elements, `::before` and `::after` was the same under both stylesheets: two chats and a fixture with the rewritten rules, dark and light. Pressed (`:active`) states were not part of that comparison.

## Session CPU and memory after ff79f4c

[111 switches](session-profile.csv) on Windows, Edge 159.0.4402.78, theme-lab, 1360 × 820 at scale factor 2.
Run `node scripts/bench-switch.mjs --profile --scroll 7 <first> <second> <scrollable>` with unique title fragments.
The last chat has 17 rendered rows and eight code blocks. Each batch opens a new browser. Exclude the first round
of three opens from medians. Add `--off` when testing a lab with the theme disabled.

| Run order | Returns | Content ms | Task ms | Script ms | Style ms | Layout ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ffbase (ff79f4c) | 18 | 391.5 | 656.5 | 176 | 293 | 16 |
| stock (theme off) | 12 | 142 | 249.5 | 100 | 67 | 9.5 |
| candidate | 51 | 291 | 422 | 110 | 199 | 12 |
| ffend (ff79f4c) | 18 | 551 | 738 | 202 | 387 | 24 |

Content runs from click to the first frame containing transcript content. CPU deltas include click automation
and the 600 ms settle delay, excluding the subsequent scroll sweep and explicit GC. The two baseline runs
differ substantially. Machine load and run lengths varied. The candidate had lower medians in this run, but
the data cannot establish a repeatable browser speedup or attribute the style difference to CSS. No theme CSS
changed. The stock run also renders different markup. Its lower style time warrants further investigation.

All switches settled at the bottom. All warm sweep p95 intervals were 17 ms. In the candidate's 17 warm
post-GC samples DOM nodes stayed at 4,619, JS listeners went from 7,637 to 7,631 and heap went from 58.88
to 60.41 MiB, peaking at 60.99 MiB. This short run cannot rule out long-term leaks.

Isolated Node 26.15.1/jsdom checks covered work outside the click timings. With one outstanding syntax repair,
12 streamed line replacements in a 300-line block took a median 206.58 ms before and 44.52 ms after across
eight alternating pairs. This excludes Shiki and paint. Updating a sidebar with 100 rows took 0.759 to 0.428 ms
per update. In a synthetic Files menu check, four independent last-menu states kept four detached 1,000-row
trees reachable with strong row references and none with weak references after forced GC.

The screenshot check matched all six light/dark pairs at 390, 940 and 1360 px in a session without a project.
An earlier project comparison caught a changing Git diff counter and the resulting title truncation at 940 px.
Keep project data stable when repeating this check. No pixels are masked. Menu focus and streaming updates
are outside the static screenshot comparison.

## Switching sessions and scrolling after 42b7c7a

[Raw samples](switch-paired.csv) from theme-lab on Windows, Edge at 1360 × 820, scale factor 2. Run `node scripts/bench-switch.mjs --scroll 4 <first> <second> <scrollable>` with three unique session titles. Four fresh browser runs used the order baseline, revised, revised, baseline. Each run includes three initial opens excluded from the medians, then nine returns. The last chat had 17 rendered rows, eight code blocks and 8,155 px of scroll height.

| Median ms to first frame with transcript | 42b7c7a | Revised |
| --- | ---: | ---: |
| First pair | 285 | 214 |
| Second pair, revised first | 500 | 454 |

The median improved in both pairs, but variation between batches was larger than the gain. These data do not establish a fixed speedup. The 12 warm scroll sweeps all had a 17 ms p95 frame interval and no intervals above 25 ms. Every switch settled at the bottom with one add control and the session title present.

In a separate conversation, all six before and after screenshot pairs matched pixel for pixel at widths 390, 940 and 1360 px, height 820, light and dark. This checks the visible transcript, composer and desktop sidebar. The file grid and transient menus are covered by interaction tests, outside that screenshot comparison.

Isolated synthetic measurements on Node 26.15.1 help explain where work was removed. In jsdom, finding copy controls for 300 message pairs took 5.24 to 3.75 ms, counting 10 failures in 1,000 sidebar rows took 55.68 to 23.32 ms, and dispatching a nested 48-row mutation batch to 24 selectors took 5.59 to 3.39 ms. Flat batches showed no clear gain. Computing syntax repairs for 1,000 mismatched lines of 16 tokens took 2.54 to 1.10 ms excluding highlighting and paint. These measurements cover different workloads and cannot be summed.

## Reading and filtering CSV and TSV files

[Paired samples](table-filter.csv) compare 42b7c7a and the revised parser and filter on Windows with Node 26.15.1. Each size uses eight pairs with alternating run order after two warm-up pairs. The benchmark requests GC before each run. Both versions parse the same six-column CSV with CRLF, quoted commas, escaped quotes and Vietnamese names. Each filters its own freshly parsed rows. The script compares every result to a full scan of the baseline rows outside the timed sections.

| Median ms | 1,000 previous | 1,000 revised | 25,000 previous | 25,000 revised |
| --- | ---: | ---: | ---: | ---: |
| Parse | 1.24 | 0.73 | 17.91 | 14.34 |
| First filter | 1.22 | 0.72 | 27.83 | 10.82 |
| Eight further edits combined | 8.01 | 1.71 | 132.59 | 32.96 |

The parser slices spans of text between delimiters. ASCII cells skip NFC normalization. Each mounted grid keeps its latest result for the current row order. A query containing the previous folded query can only remove matches. Other edits scan all rows, including when a combining mark changes a letter. A common substring may leave almost every row to check. These timings exclude file reads, rendering and clipboard work. Machine load varied across runs, so compare within this batch.

To reproduce, pass the path to the baseline module with its original relative imports intact. From a checkout of the revised version with Node 26 on PATH, use a separate folder for the baseline.

```powershell
New-Item -ItemType Directory -Force shots | Out-Null
git archive --format=zip --output=shots/table-base.zip 42b7c7a panes/table-words.ts page/search-text.ts
Expand-Archive shots/table-base.zip shots/table-base
node --expose-gc scripts/bench-table.mjs shots/table-base/panes/table-words.ts
```

## Updating syntax colours in batches

Compared edc76c4 with the local code colour observer on Edge 159.0.4402.78. Both theme builds used the same CSS.

[Isolated samples](code-line-micro.csv) used the observer and repair functions from each revision on a detached code block with 16 matching token spans per line. Each of eight alternating pairs measured the initial check, 20 individual line replacements separated by microtasks and a full replacement of the tokens in all lines in one batch. Two warm-up pairs were excluded. Timings include DOM changes and omit Shiki and paint.

| Median ms | Previous | Revised |
| --- | ---: | ---: |
| Initial check, 100 lines | 0.45 | 0.55 |
| 20 partial updates, 100 lines | 7.65 | 0.95 |
| Full replacement, 100 lines | 3.85 | 5.20 |
| Initial check, 1,000 lines | 5.40 | 5.70 |
| 20 partial updates, 1,000 lines | 88.95 | 1.05 |
| Full replacement, 1,000 lines | 43.10 | 40.20 |

[Mounted block samples](code-line-live.csv) used the largest named snippet by span count in the warmed lab transcript. It had five tokenized lines and 38 token spans. In eight alternating pairs, 100 simulated updates reinserted existing text nodes in their original token, with a microtask between updates. Median elapsed time was 3.3 vs 1.9 ms. The markup, scroll height, scroll offset and highlight count stayed unchanged. This measures an update path, not normal message throughput. Blocks with active repairs or structural changes still get a full check.

[Long chat samples](code-stable-ab.csv) used six alternating pairs with Wrap off, a 1,000 ms settling interval and the scroll sweep described below. All samples had 31 rows, 30 code blocks, 47 table tools, 40,213 px height and zero end gap. Median time to transcript DOM was 977 vs 899.5 ms, but only three pairs improved. Median sweep time was 425 vs 408.5 ms while sweep task duration was 307.5 vs 327.5 ms. These results do not establish a consistent improvement in switching or scrolling.

An earlier run stopped when one return had no wrapped snippet and a different height. A separate check tracked the selected row key, snippet index and code text across four returns per build. All eight restored the intended snippet. Dark and light screenshots after toggling Wrap on and off matched at 390, 940 and 1360 px. These browser comparisons predate the separate focus and layout changes in 3d26425.

## Slack thread names and incoming paragraphs

Compared the default theme at a108f30 with the local changes in headless Edge on Windows. Both lab contexts used identical compiled theme CSS. Each workload ran in eight pairs, alternating which build went first.

[Synthetic samples](threads-fixture.csv) time attaching a hidden subtree to the signed-in lab page through two microtask checkpoints, after one warm-up pair. The fixtures used 300 distinct thread names in bdi elements, a 200-paragraph plugin message with a 3,000-character introduction, and 200 ordinary paragraphs from the user. These measure DOM processing without paint or Slack network traffic. The test checked the number of rewritten names and paragraphs, the last writer's text, and that ordinary messages stayed untouched.

| Median ms | Previous | Revised |
| --- | ---: | ---: |
| Thread names | 35.15 | 5.95 |
| Slack paragraphs | 2.70 | 1.15 |
| Ordinary paragraphs | 0.20 | 0.15 |

[Long chat samples](threads-ab.csv) use the Wrap procedure below. Median return to transcript DOM was 521 vs 499 ms and the scroll sweep was 416.5 vs 425 ms. The last pair overlapped the start of a separate UI check. The full chat measurements varied and do not establish a general speedup. The warmed transcript matched pixel for pixel in dark and light mode at 390, 940 and 1360 px. A separate Slack fixture matched at all three widths in dark mode and its details button opened and closed on both builds.

## Returning with Wrap enabled

Compared default at 60747ac and the local controls in Edge on Windows with identical theme CSS. The Files filter landed on main during the run, so both final builds include it.

[Wrap fixture](wrap-restore.csv) measures insertion of one hidden row until the Wrap controls appear, excluding paint. The last snippet was wrapped before five timed remounts at each size. Each remount restored exactly one pressed button. The theme now looks up snippets once per affected row and skips rows with no saved positions. Median times in ms for 30, 150 and 500 snippets went from 5.2, 16.4 and 59.1 to 7.1, 14.4 and 44.9 respectively. This stress test measures one answer with many snippets.

[Eight alternating pairs](wrap-switch.csv) used the warmed chat procedure below, with Wrap enabled on the last snippet. Each return had 31 rows, 30 Wrap controls, one wrapped snippet, 47 table tools, 40,213 px height and no end gap. After settling, 25 animation frames moved the scroller from the end to the top and back.

| Median ms | Previous | Revised |
| --- | ---: | ---: |
| Script during return | 195 | 171 |
| Frame containing transcript DOM | 702.5 | 708 |
| Browser tasks through 600 ms after that frame | 1,131.5 | 1,183 |
| Scroll sweep | 483 | 499.5 |
| Browser tasks during sweep | 445 | 453 |

The full chat did not open or scroll faster in these samples. The measured gain was in restoring many controls in one row. The table regression test separately checks that removing a preceding row preserves the focused button.

## CSS spacing in long chats

[Six alternating pairs](css-switch.csv) on Edge 159 with the same local JavaScript on a5d8b6f, including the code colour changes below. The baseline restores the previous Markdown and sidebar selectors in the compiled CSS. Each return to the warmed transcript had 31 rows, 30 Wrap buttons, 47 table copy buttons, height 40,213 px and no end gap. The timing method is described under Long chat with a fixed transcript. The first content frame is a DOM observation, not a paint timestamp.

| Median ms | Previous CSS | Revised CSS |
| --- | ---: | ---: |
| Recalculate style | 336.5 | 305.5 |
| Return to transcript content | 516.5 | 462.5 |
| Browser tasks through 600 ms after content | 827.5 | 771.5 |

All six returns took less style time in this sample. This is one warmed chat on Windows, not a cold-load or mobile timing estimate. Screenshots matched at 390, 940 and 1360 px in both schemes. Switching the five rules in place on a loaded page preserved block margins and dimensions for 504 Markdown and sidebar elements.

In a separate theme-only fixture with 100 prose sections, each containing a heading, paragraph, table wrapper and two paragraphs, inserting an empty toolbar after each table wrapper reduced the Edge UpdateLayoutTree element count from 1,210 to 910. Removal went from 1,110 to 810 over 12 cycles. These are element counts, not milliseconds. The sibling selectors cover Pi's styled blocks and plain Markdown and navigation elements. Check spacing again if a plugin introduces a new unclassed element type after headings or rail rows.

## Code colour repairs on long lines

Edge 159.0.4402.78 on Windows, deployed f34e6ca versus the local colour changes. Both lab builds emitted identical theme CSS.

[Range samples](color-ranges.csv) time the theme's drawOver and cleanup on one detached line of n spans containing one x each. The matching case uses plain text. The stress case requests alternating string and keyword colours for every span. Both paths check range count, text and cleanup during warmup. Nine alternating pairs after two warmups, 20 calls per matching sample and one per stress sample. These timings exclude painting and Shiki.

| Spans | Matching median ms before / after | All repaired median ms before / after |
| ---: | ---: | ---: |
| 256 | 0.165 / 0.120 | 2.4 / 0.9 |
| 1,024 | 0.440 / 0.295 | 20.3 / 1.7 |
| 4,096 | 1.075 / 0.805 | 351.4 / 7.2 |

[Session samples](color-switch.csv) use the warmed short-to-long switch below with six alternating pairs. All returns had 31 rows, 30 Wrap buttons, 47 table copy buttons, height 40,213 px and zero end gap. No custom highlights were active. Median time to the animation frame containing transcript DOM went from 513.5 to 489 ms. Browser task duration through 600 ms after that frame went from 807.5 to 821.5 ms. Four of six pairs reached content sooner. This does not establish a general switching speedup. Dark and light screenshots at 1360, 940 and 390 px wide matched pixel for pixel at the end of the chat.

## Long chat with a fixed transcript

[Raw paired results](long-chat.csv) compare the deployed theme at 8c616f0 (base) with the local changes (next) on Pi Roam 1.11.0. These are separate from the earlier mixed-workload runs below. Both tabs used the theme, Edge at 1360 × 820, dark mode and scale 1. Two isolated browser contexts used their respective compiled JS and CSS. The initial diagnostic run was discarded after a concurrent lab reload changed the rows.

In the measured run each tab opened a short session, opened the long session, loaded older history by scrolling and returned to the end. Eight pairs alternated which tab went first. Each tab switched to the short chat, waited 500 ms and returned to the long chat by programmatic row click. We checked the build marker, page errors, row and block counts, height and end position after settling. Every measured return had 31 rows, 30 code blocks, 30 Wrap buttons, 39,635 CSS pixels of scroll height and zero distance from the end. No custom colour corrections were active in these samples.

| Median in ms | Base | Next |
| --- | ---: | ---: |
| Return to long chat | 623 | 504 |
| Style recalculation | 432.5 | 331.5 |
| Script | 152 | 129.5 |
| Layout | 35.5 | 30.5 |
| Return to short chat | 216.5 | 193 |

The candidate was faster in all eight long-chat pairs. The base ranged from 559 to 1,152 ms and the candidate from 459 to 551 ms. This is a single warm, code-heavy conversation. It does not measure a cold session, physical paint or a sustained scroll. The comparison includes all pending theme edits since the base. It cannot isolate the gain from any single edit.

In the CSV, i is the pair index, ms and back are click to first frame callback with long and short content respectively. css, script and layout are Chromium performance counter deltas on the long return. hi counts registered custom highlights.

## Session switches and scrolling

[Paired samples](session-switch.csv) on 2026-12-26 compare base 5f7fb32 and the local candidate with the same compiled CSS and the theme enabled. Two isolated Edge contexts on theme-lab, 1360 × 820 at device scale 1. Each context opened all three sessions and attempted to load older history before measurement. Each batch switched A, B, long twice with programmatic row clicks, alternating which build ran first between batches. The script below uses real pointer clicks at scale 2 for a separate end-to-end check.

The six click columns per batch measure milliseconds to the first frame callback with new content. The median across 18 switches per build went from 427 to 425 ms. A went from 424.5 to 411 ms, B from 371.5 to 314.5 ms and long from 1214 to 1302.5 ms. With six observations per session and wide variation, these data do not establish a general speedup. Long chat remains a release concern.

The style and script columns are accumulated browser times across six switches. Type and scroll are task times for entering and erasing 12 characters and sweeping the long chat respectively, not per-key latency. P95 is the frame interval during that sweep. Rows and height were sampled after scrolling. Round 0 loaded different amounts of history. In rounds 1 and 2 both builds reached 51 rows and the same height. Scroll p95 was 133 and 83 ms on base, 133 and 100 ms on the candidate.

Use the same three distinct lab chats in both builds, with the longest one last. Close side panes before starting. These commands use the existing local lab sign-in described below. The second expects the lab theme to have been switched off separately.

```powershell
node scripts/bench-switch.mjs --scroll 5 "Use a subagent" "List the files" "Say only: hi."
node scripts/bench-switch.mjs --off --scroll 5 "Use a subagent" "List the files" "Say only: hi."
```

The first round opens each chat. Later rounds revisit the same chats. Compare the same session and round across builds. The script emits one JSON object per click. Times are milliseconds from the click unless stated otherwise.

| Field | Meaning |
| --- | --- |
| sk / visible / end | Loading element added, first sampled opacity above 0.05, loading element removed. Null means the event was not observed. |
| content / next | Frame callback with the new session and transcript content present, then the next callback. Neither measures physical display latency. |
| bottom / add / title | Remaining scroll distance in pixels before the sweep, number of theme add buttons and presence of the theme title. |
| sweep.before / sweep.after | Scroll height, mounted row count and number of code snippets. Pi may load earlier history near the top. |
| sweep.frame95 / slowFrames | 95th percentile frame interval in ms and intervals above 25 ms in a 40-frame sweep to the top and back. |

Keep first loads separate from returns. Compare steady scrolling only when the mounted rows and blocks match. A sweep with newly loaded history also measures fetching, building and highlighting those rows. Use the same viewport, scale factor and browser, alternate build order, and record the exact deployed revisions. The earlier startup benchmark below measures a different workload.

## Follow-up with the theme enabled in both builds

[Twelve samples](optimization.csv) from the same Edge lab and chat as below. Four batches of three in order, before, verified (optimized), control (original), final (optimized). The first pair spanned unrelated Settings work. The second used the same Settings revision (6cdd401) for both builds. We checked the title variable location in the browser for the last three batches. An intervening lab reload invalidated a separate trial, excluded here. The benchmark now reports titleScope so a mixed deployment is detectable.

| Median | Before | After |
| --- | ---: | ---: |
| Chat main thread, ms | 672.5 | 539 |
| Chat style recalculation, ms | 167 | 97 |
| Chat script, ms | 209.5 | 184.5 |
| Cold / warm composer visible, ms | 1310.5 / 875.5 | 1132 / 842.5 |
| Scroll task / frame p95, ms | 169 / 17 | 165.5 / 17 |
| Idle / synthetic DOM task, ms | 5.5 / 6 | 5.5 / 6 |
| JS heap after GC, MiB | 51.2 | 51.2 |

Style time fell from 144–176 ms to 92–113 ms. Keep the two title measurements on the title bar and the Inbox label on the sidebar. Writing these inherited properties on the root also invalidates unrelated descendants. Alternating the controls width between 136 and 191 px with a forced layout after each write (20 writes, five rounds per scope) took a median 402 ms on the root and 15 ms on the bar. This stress test is separate from normal navigation. Startup and scrolling ranges overlap and varied between batches. Do not infer a consistent gain there.

The chat screenshots matched pixel for pixel in light and dark at 390, 940 and 1360 CSS px, height 820. This covers the tested conversation and viewport transitions only. No changes were applied to the default instance.

## Original baseline

Measured on Windows on 2026-12-26 with Pi Roam 1.11.0 and headless Edge 159.0.4402.78 at 1360 × 820, dark preference. The running default instance had quangthai.theme enabled at da620c0. At initial inspection both installs matched the tracked runtime TS, TSX, CSS, SVG and font files. Only theme-lab was toggled. Slack stayed enabled in the lab. The default instance has a different session population and a browser plugin listed as needing installation.

## Results

[Raw samples](benchmark.csv) in run order, three on, five off, three on, four with theme CSS disabled after startup. Medians in ms unless labelled. The last column keeps the plugin code running, including DOM changes. It is a diagnostic, not a usable theme.

| Metric | Off | On | CSS disabled after startup |
| --- | ---: | ---: | ---: |
| Cold resource transfers, KiB | 2140 | 2296 | — |
| Decoded JS / CSS, KiB | 8156 / 1070 | 8453 / 1530 | — |
| First contentful paint, cold | 964 | 1134 | — |
| Composer visible, cold | 1095 | 1582 | — |
| Composer visible, warm | 909 | 1165 | — |
| Main thread during chat open | 572 | 839 | 708.5 |
| Script during chat open | 196 | 267 | 251.5 |
| Style recalculation during chat open | 84 | 201.5 | 124.5 |
| Layout during chat open | 23 | 21.5 | 29.5 |
| Main thread during 1.5 s idle | 3 | 6 | 4 |
| Main thread during scroll | 136 | 207.5 | 212 |
| Within-run p95 frame interval | 17 | 17 | 17 |
| Main thread during 100 synthetic DOM replacements | 4 | 11 | 8 |
| JS heap after explicit GC, MiB | 48 | 51.2 | 51.2 |

Cold composer ranges overlap (978–1358 off, 1176–1766 on). Warm ranges were 826–1032 and 1024–1531. Visibility includes automation polling and does not establish input latency. Chat task time is accumulated browser work from the row click through the first visible user message plus 850 ms, **not** elapsed wait time. Script, style and layout are components of that work. No uncaught page errors were recorded.

Each trial uses a fresh browser context and a second tab sharing its cache. Resource Timing sums exclude the navigation document and WebSocket traffic. Scroll covers the full available distance and back in 60 frame intervals (1392 px off, 1733 on, 1892 without theme CSS). The synthetic test replaces a paragraph under the body with a microtask between updates. It exercises document observers without model output, React transcript rendering or network traffic.

Settings edits and lab updates occurred during the run. Row 10 of the samples had 397 ms idle and 1508 ms scrolling work. It is retained, cause unknown. The design does not rule out machine load, a reload or timing noise. The median frame interval statistic can miss isolated stalls. This is a small desktop sample of one existing conversation, not a leak test, mobile benchmark, server startup measurement or model throughput test.

## Next experiments

1. Profile style invalidation on session switches first. Disabling the theme sheet reduced median style work by 77 ms. Capture selector stats and affected element counts, then change one rule group at a time. Check both palettes and mobile layout. A separate forced redraw probe with 110 SVGs gave overlapping ranges with icon rules enabled and disabled, so removing icons is not justified.
2. Measure callback time in page/watch.ts and count full-document queries per session switch. Test batching repeated scans of the same subtree while preserving removal and initial-mount behavior. The synthetic excess was 7 ms per 100 updates. Avoid delaying every update by a frame on that evidence alone.
3. Measure a build that defers settings-only UI and inactive palette rules, preserving pre-paint palette selection. Track decoded and transferred bytes separately. Even a warm tab showed extra work, so smaller transfers alone cannot address all of it.
4. Before shipping, repeat on a stable lab revision with interleaved runs, a long code-heavy session and a phone. Compare composer visibility and chat CPU with these samples and check frame stalls, theme switching, code colours and restored scroll position. Keep idle and heap measurements separate from total server and browser memory.

## Reproduce

Use a dedicated theme-lab on loopback port 8840 with a valid local shots/signed-in.json from npm run shots and a scrollable session matching the supplied title. Keep the sign-in file private. The script does not switch plugins, submit prompts or deploy. Switching the lab plugin reloads lab clients. Start with it enabled and restore it even if a trial fails.

```powershell
node scripts/bench.mjs on 3 "List the files"
try {
    node scripts/lab.mjs off
    if ($LASTEXITCODE -ne 0) { throw "Lab switch failed" }
    node scripts/bench.mjs off 5 "List the files"
} finally {
    node scripts/lab.mjs on
}
node scripts/bench.mjs on 3 "List the files"
node scripts/bench.mjs no-css 4 "List the files"
```

Each stdout line is a JSON sample. The browser version goes to stderr. Replace the title fragment with a unique match in the lab sidebar. Compare medians within each mode. For no-css only compare metrics starting at chat open.
