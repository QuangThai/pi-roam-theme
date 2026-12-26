# Changed files under chat answers

[Paired measurements](turn-history.csv) on Windows, Node 26.15.1. The baseline history and diff code in 0b1f067 is identical to d802edb. The runs alternate order for 12 pairs after three warm-up pairs. Values are median milliseconds.

| Work | Before | After | Faster pairs | Pages in both |
| --- | ---: | ---: | ---: | ---: |
| 20 answers | 0.1333 | 0.1186 | 7/12 | 2 |
| 200 answers | 1.8115 | 0.3689 | 12/12 | 14 |
| 1,000 answers | 38.2508 | 1.8214 | 12/12 | 67 |
| Count a 50,000-line patch | 2.1624 | 0.5034 | 12/12 | N/A |

Run from this checkout with the baseline in ../baseline.

```sh
node scripts/bench-turns.mjs ../baseline/conversation
```

The history fixture reads answers newest to oldest from an in-memory feed. Each answer has a prompt, an edit call, a successful result and a final answer. Each run starts a fresh history and compares all file lists, counts and page totals. These times exclude network, server processing and rendering. Short histories showed little difference.

The history now keeps an offset per distinct scanned assistant timestamp for the lifetime of that history, cleared on refresh or overlapping pages. Reading older pages preserves those offsets. Diff counts scan line boundaries without materializing every line.

Separate comparisons matched 30,000 synthetic patches and 5,000 out-of-order history requests including page queries. In headless Edge, AnswerFootWithFiles used a synthetic feed and stand-ins for Pi services. At 390 and 1280 CSS pixels wide in dark mode, PNGs matched in both collapsed and expanded states. The file button and Changes action sent the expected targets to the pane stand-in.
