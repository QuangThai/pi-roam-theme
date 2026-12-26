# Changing the direction of a sorted column

[Paired browser samples](table-direction.csv) compare d65b5bf and the new table order helper on Windows in headless Edge. Each value is median milliseconds for a header click through the following microtask checkpoint. This includes the React update and excludes paint. Three warm-up pairs were discarded. The order alternated for the next twelve pairs.

| Column | First click before | First click after | Reverse before | Reverse after | Faster reversals |
| --- | ---: | ---: | ---: | ---: | ---: |
| Points | 18.65 | 18.45 | 16.40 | 7.75 | 12/12 |
| City | 12.90 | 12.00 | 14.65 | 6.30 | 12/12 |
| Name | 10.25 | 9.70 | 15.00 | 13.90 | 7/12 |
| Rank | 68.30 | 65.50 | 64.15 | 7.20 | 12/12 |

The first click still sorts the whole table. The second click copies groups of equal keys in reverse order, preserving order within each group. Empty cells stay last. The third click clears the sort and releases the cached order. The first click and name reversal timings were mixed across pairs.

Two warm 1280 by 680 pages ran the production React TableGrid with local Pi service stand-ins, 25,000 synthetic rows and 100 visible rows. Points are the zero-based index times 73 modulo 997. Rank repeats Points except for one final N/A that makes the column sort as text. Every tenth row is Hà Nội and the others are London. Names run from Student 1 to Student 25000. Each column was sorted ascending, then descending, then cleared. The harness compared visible row text and sort direction after every click.

In a separate dark-mode screenshot check, the Hà Nội filter selected 2,500 rows. PNGs matched byte for byte at 390 and 1280 CSS pixels wide for descending Points and descending Rank. Another 16,000 sort results from generated tables matched the previous implementation by row identity and position, including equivalent numeric spellings and Unicode text.
