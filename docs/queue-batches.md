# Composer and Steer queue work

[Paired Edge measurements](queue-batches.csv) compare 8a983b7 with this change. Two warm headless Edge pages used the production React build, Elanor composer, IdlePreview and QueueStatus with local Pi service stand-ins. The transcript contained 1,000 hidden synthetic history rows to exercise document queries without measuring their paint. Timing used a 1280 by 720 viewport. Three warm-up pairs were discarded, then the two builds alternated order across 16 pairs.

| Pending rows | Before (ms) | After (ms) | Faster pairs |
| --- | ---: | ---: | ---: |
| 1 | 3.15 | 2.50 | 14/16 |
| 10 | 8.25 | 5.80 | 13/16 |

Each sample measures 100 cycles of attaching a group of queued messages, changing the first note's text and removing the group, with a microtask checkpoint after each operation. The timings include DOM changes and observer work. They exclude deferred React commits, paint and agent processing. These are synthetic batch costs, not per-key latency.

An independent instrumented pass counted calls to document.querySelectorAll for queue notes and action buttons. Over 20 single-row cycles the count went from 200 to 100. A row and its controls now trigger a single refresh, and note edits reuse the current list. In a separate check, submitting once and typing 34 characters after the frame elapsed produced identical text and one submission in both builds. Calls to cancelAnimationFrame during that typing fell from 34 to zero.

Dark-mode screenshots matched byte for byte for the immediate echo, idle queue, busy Steer and committed message at 900 and 390 pixels wide, plus a 390-pixel slow-queue case after the timeout. The desktop fixture uses Enter and the narrow one uses a click. The mock Cancel action restored the draft. No messages were sent to a live agent.
