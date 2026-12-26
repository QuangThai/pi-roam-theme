# Filtering the Files tree

[Paired samples](file-filter.csv) compare 6863ead with the cached tree in headless Edge 159.0.4402.78 on Windows. The test used production React, FileFilter and local stand-ins for Pi services. The tree had one expanded folder per 20 files, in addition to the file counts below. Each build ran in its own warmed page at 1100 by 510. After three discarded warm-up pairs, the order alternated for twelve pairs.

| Files | Before (ms) | After (ms) | Faster pairs |
| ---: | ---: | ---: | ---: |
| 200 | 2.50 | 1.75 | 12/12 |
| 2,000 | 13.40 | 5.75 | 12/12 |
| 10,000 | 80.85 | 23.90 | 12/12 |

Each median covers eleven input changes. Type preview one character at a time, append 1, backspace, replace the search with ./sidebar/Preview20.tsx:42 and clear. Times include React updates through a microtask checkpoint and reading the displayed counts. They exclude rendering frames, filesystem access and user typing time. This is a batch measurement, not latency per key.

The active filter keeps one record per tree row, including the name, relative path and parent. The records are rebuilt on structural or relevant attribute changes and released on clear or unmount. Text-only progress updates do not rebuild the tree.

A separate comparison checked counts and visibility of every row in 500 generated states on 200 files. Changes included renames, row replacements, moves, expansion and nesting. Dark-mode PNGs at 390 and 1100 CSS pixels wide matched byte for byte for name and path searches. ArrowDown focused the expected match, and Escape restored every row.
