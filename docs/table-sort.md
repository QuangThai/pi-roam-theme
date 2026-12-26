# Sorting CSV and TSV columns

Compared with 8f577d9 on Windows, using synthetic data. Each time below is the median total in milliseconds for sorting a column ascending and then descending. Three warm-up pairs were discarded. The two builds alternated order on every pair.

## TableGrid in Edge 159.0.4402.78

[Browser samples](table-sort-edge.csv) use two warm pages at 1280 by 680 in dark mode, production React, the actual grid and stand-ins for Pi services. The table has 25,000 rows, six columns and 100 visible page rows. Points are the zero-based row index times 73 modulo 997. Every tenth city is Hà Nội and the rest are London. Names are Student followed by the one-based index.

| Column | Before | After | Faster pairs |
| --- | ---: | ---: | ---: |
| Points | 53.75 | 39.45 | 11/12 |
| City | 42.90 | 32.20 | 12/12 |
| Name | 34.95 | 33.35 | 11/12 |

Each measurement covers a header click through its microtask checkpoint, excluding paint. The third click clears the sort outside the timing. The harness checked sort direction and visible row text after each click. This does not measure total input latency.

For screenshot checks, the same grid was filtered to Hà Nội and sorted by Points, then City. At 390 pixels wide both pairs matched. Initial desktop captures differed in header pixels despite identical header geometry. Repeating at 1280 pixels in the order next, base, base, next, next, base gave identical PNGs for each state across all six runs. The initial pixel difference remains unexplained.

## Isolated sort

[Node samples](table-sort-node.csv) use Node 26.15.1 and check every row by identity against the baseline. Run the following from the repository with a checkout of the baseline available.

```sh
node scripts/bench-sort.mjs ../baseline/panes/table-words.ts
```

The mixed column ends with a nonnumeric value, requiring text ordering after almost all numeric keys have been computed. This remains the slowest of the tested cases.
