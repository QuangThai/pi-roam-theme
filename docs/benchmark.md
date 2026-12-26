# Pi Roam theme performance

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
