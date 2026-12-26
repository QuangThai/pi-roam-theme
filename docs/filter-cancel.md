# Table filtering and queued message cancellation

[Paired samples](filter-cancel.csv) compare 39b68e7 with the changes in this commit on Windows, Edge 159.0.4402.78 and Node 26.15.1. The order alternated each pair. Times are medians in milliseconds. Size counts table rows or draft lines.

| Workload | Size | Before | After | Faster pairs |
| --- | ---: | ---: | ---: | ---: |
| TableGrid, nine input changes | 25,000 | 100.70 | 87.25 | 11/12 |
| Filter only, eight edits | 25,000 | 32.389 | 22.510 | 8/8 |
| Filter only, eight edits | 1,000 | 1.675 | 0.893 | 8/8 |
| Cancel, ordinary draft | 1 | 0.038 | 0.037 | 5/9 |
| Cancel, repeated lines | 2,000 | 183.2 | 2.4 | 9/9 |

The grid ran in two warm Edge pages at 1280 × 680 with the production React build, sample data and stand-ins for Pi services. Three warm-up pairs were discarded. Each batch dispatched the query sequence in scripts/bench-table.mjs synchronously and checked the row count after each edit. Times include React updates, exclude paint and do not measure end-to-end typing latency. A separate instrumented run counted 4,254 numeric cell checks before and 1,248 after. Filtering keeps at most one extra result of up to 4,096 row references until the query changes away from it or the table order changes.

For filter-only results, run node --expose-gc scripts/bench-table.mjs with the baseline checkout's panes/table-words.ts path. The edits column excludes parsing and the first search.

The cancellation fixture used QueueStatus with a local button restoring a single plain text line to a draft. Each sample includes click handling and observer delivery, excluding the server. The short case averages 100 cancellations. The stress case appends the withdrawn text after 1,999 identical lines and one different line, forcing the old code to try each identical line. This is an adversarial input. Ordinary short drafts showed no clear timing change.

Before and after PNGs matched byte for byte at 390 and 1280 CSS pixels wide in dark mode for the sorted Hà Nội filter, pending Steer and restored draft. These are component checks with synthetic data.
