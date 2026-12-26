# CSV parsing and table copy

Compared with 8f4fd7d on Windows, Node 26.15.1 and headless Edge 159.0.4402.78. Values are median milliseconds. Each pair alternates which version runs first. Other workloads can affect the timings.

| Workload | Data rows | Before | After | Faster pairs |
| --- | ---: | ---: | ---: | ---: |
| Parse CSV, Node | 1,000 | 0.800 | 0.357 | 8/8 |
| Parse CSV, Node | 25,000 | 10.822 | 7.842 | 8/8 |
| Copy in TableGrid, Edge | 25,000 | 17.65 | 7.50 | 12/12 |
| Serialize plain rows, Node | 25,000 | 14.670 | 7.144 | 12/12 |
| Serialize 10% formatted rows, Node | 25,000 | 16.665 | 10.121 | 12/12 |
| Serialize all formatted rows, Node | 25,000 | 14.770 | 14.607 | 7/12 |
| Serialize all formatted rows, Node | 1,000 | 1.110 | 1.131 | 4/12 |

[Parsing](table-parse.csv) uses the existing six-column benchmark with two discarded warm-up pairs. [Copy](table-copy-node.csv) discards three pairs and checks the exact string on every call. Formatted rows include whitespace, tabs, line breaks and a formula-like field. There was no clear benefit when every row needed formatting.

With a checkout of 8f4fd7d in ../baseline, run from the candidate:

```sh
node --expose-gc scripts/bench-table.mjs ../baseline/panes/table-words.ts
node scripts/bench-copy.mjs ../baseline/conversation/table-clipboard.ts
```

[Browser samples](table-copy-edge.csv) cover the synchronous click handler through generation of TSV, with a local clipboard stand-in. OS clipboard latency, paste and paint are excluded. Two warm production React pages used TableGrid and the same synthetic six-column table at 1280 by 680. Three warm-up pairs were discarded. A separate check filtered to Hà Nội, sorted by ascending ID and compared the full 2,501-line export, including its header. Before-click PNGs matched byte for byte in dark mode at 390 and 1280 CSS pixels wide.

A seeded comparison also checked 25,000 generated CSV/TSV strings and 25,000 irregular tables against the previous implementation, including Unicode spaces, emoji, conflicting separators and incomplete quotes.
