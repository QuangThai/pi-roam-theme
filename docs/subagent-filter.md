# Filtering subagent lists containing Slack threads

[Edge samples](subagent-filter.csv) compare 6765817 with the optimized filter on Windows, headless Edge 159.0.4402.78. Times are median milliseconds for ten query changes on a warm list, excluding paint, initial list opening and network activity. Three warm-up pairs were discarded. The two builds alternated order for twelve measured pairs.

| Rows | Before | After | Faster pairs |
| ---: | ---: | ---: | ---: |
| 20 | 2.10 | 1.50 | 12/12 |
| 200 | 6.55 | 3.70 | 12/12 |
| 1,000 | 27.10 | 12.35 | 11/12 |

The production React fixture mounted SlackFilter and SlackNames with local stand-ins for the search input and translations, using Pi's word matching functions. Four out of five synthetic rows were thread timestamps, the rest were ordinary reviewer names. The queries were d, de, dec, dec 2, dec 24, 24, slack, review, no hits and the empty string. Each input event was timed through its microtask checkpoint. Row visibility was compared after every change outside the timer.

Each mounted Slack row can reuse its last formatted label. Replacing the name, switching locale or changing system time zone invalidates it. The weak map does not keep removed elements alive. Searching after time-zone changes in one browser tab returned identical matches for Asia/Ho_Chi_Minh, America/New_York, UTC and Asia/Tokyo.

Dark-mode PNGs matched byte for byte at 390 and 1100 CSS pixels wide for a date search and a no-results search. Archived stayed visible. No Slack account or live agent was accessed.
