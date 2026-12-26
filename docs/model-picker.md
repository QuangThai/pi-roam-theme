# Recent models in the chat composer

[Paired samples](model-picker.csv) compare cdcee2e and this change in headless Edge 159.0.4402.78 on Windows. The browser used the theme's RecentModels and Elanor SearchableDropdown with sample model IDs and local stand-ins for Pi services. No provider was contacted.

| Models | Operation | Before (ms) | After (ms) | Faster pairs |
| ---: | --- | ---: | ---: | ---: |
| 40 | Build recent group | 0.054 | 0.0425 | 14/16 |
| 40 | Find original row | 0.026 | 0.003 | 16/16 |
| 400 | Build recent group | 0.256 | 0.192 | 14/16 |
| 400 | Find original row | 0.158 | 0.008 | 16/16 |

These are median per-call times for two isolated helpers on detached copies of the rendered list. Each group had three shortcuts. The selected model was second to last and the lookup targeted the last model. Early matches can cost less in the old version. The CSV gives batch times for 100 calls at 40 models and 25 calls at 400 models. Three warm-up pairs were discarded and the run order alternated. Rendering, layout, paint and remote calls are excluded. These measurements do not establish a change in total picker latency.

For the attached 40-model fixture, open and filtered screenshots matched byte for byte at 390 and 1100 CSS pixels wide in dark mode. Searching Atlas 3 yielded eleven results. Escape restored the list and the Atlas 19 shortcut selected its current row. Additional checks covered 28 provider and model key combinations. The page regression test checks that the selected provider survives replacement of the original rows.
