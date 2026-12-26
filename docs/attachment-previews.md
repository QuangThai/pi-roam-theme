# Attachment preview updates

Compared against a035aed on Windows. The attachment code and shared observer are unchanged in 1e9fc43, the parent used for final checks. Each test alternated the order of the two builds and discarded three warm-up pairs. All numbers are median milliseconds per batch.

| Workload | Before | After | Faster pairs |
| --- | ---: | ---: | ---: |
| Edge, 100 updates in one composer | 2.80 | 1.55 | 16/16 |
| Edge, 100 updates with four composers | 7.60 | 2.75 | 16/16 |
| Match 4 images in Node | 0.00657 | 0.00280 | 12/12 |
| Match 50 images in Node | 0.32420 | 0.20080 | 11/12 |
| Match 200 images in Node | 5.55695 | 3.17989 | 12/12 |

[Edge measurements](attachments-edge.csv) used headless Edge 159.0.4402.78, React production and AttachedPictures with a sample editor and local stand-ins for Pi services. Four image.png files had already decoded. Each operation replaced one upload marker with an identical clone and awaited the observer microtask. Extra composers contained four restored chips apiece without local files. The test checked that the four previews remained. It measures reconciliation work, excluding network transfers, decoding and paint.

[Matching measurements](attachments.csv) used Node 26.15.1. Each batch gives all files at once and replaces the chips individually in reverse order. The 200-image case is a stress test. Reproduce from this checkout with the previous version in ../baseline.

```sh
node scripts/bench-attachments.mjs ../baseline/conversation/attached-files.ts
```

In the browser fixture, uploads finished in order 4, 2, 1, 3. The image URLs stayed unchanged across replacements. Removing number 2 preserved the other three URLs. Undo restored four previews. Dark-mode PNGs matched byte for byte at 390 and 1100 CSS pixels wide after paste, removal and undo. An additional seeded comparison checked 20,000 matching states across three owners, including repeated names, expiry, reused IDs and removals.
