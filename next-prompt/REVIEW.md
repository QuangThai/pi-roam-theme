# Review — Suggest next prompt, Pi Roam 1.11.0

> Historical pre-release report. See the [readiness audit at ba2a6ed](READINESS.md) for more recent findings.

## Results and scope

At the time of this review, Next Prompt was a separate, unreleased plugin. Its worker calls the conversation model. The review did not change the theme, root manifest, deployment process or Pi itself. See `README.md` for API details, costs, permissions and instructions. Keep screenshots, browser state and lab data out of Git.

**Test environment.** Windows, Node 26.15.1, Pi Roam 1.11.0, Edge 159.0.4402.78 and Playwright Core. We used no live model credentials and did not evaluate real prediction quality. Pi’s `TEST_MODEL_PROVIDER` ran through testServer and WebSocket. The lab used an `openai-completions` adapter with a mock HTTP/SSE endpoint on loopback. Only the lab build had an extra guard to reject models other than `mock-local` when enabled. We did not verify account capabilities or terms for OpenAI, Anthropic, Google, Radius, OAuth or custom endpoints. The plugin does not switch models on failure. Cancelled requests may still incur charges. Caching is not guaranteed. No real token counts or costs were available.

**Unit and integration tests.** All 18 Node tests passed, covering the worker, viewer permissions, multiple clients and inline suggestions (ghost text). All three Pi page harness tests passed, covering StrictMode, preferences, unmounting, model changes and RPC cancellation. We also ran TypeScript and Biome checks. The only warning from `plugin check next-prompt` concerned the conversion of `next-prompt` to `next_prompt` in tool names. The plugin provides no tools. This check does not replace loading the plugin: the lab loader initially rejected `import()`, so we switched to a static import.

**Browser E2E.** The 24 scenarios in `shots/next/e2e-*.json` sent and received messages in the lab project, not JSDOM. See `scripts/next-lab/README.md`. Coverage included Tab, Escape, typing, pasting, long suggestions, IME via CDP, ArrowUp, `/`, `@`, reload and draft recovery, touch, Space, HTTP 429 and other errors, timeouts, typing during prediction, Stop, failed runs, multiple tabs, session switching, Chat + Files, queues and attachments. The first attachment assertion failed because Pi displays the chip name in the editor. The corrected check confirmed that the filename remained and the suggestion disappeared. Typing `@` did not verify the entire mention lifecycle. A simulated 15 s provider delay was cancelled after about 4 s, so E2E did not establish the exact 10 s deadline. A separate test covers that deadline. We installed the plugin, toggled the preference and removed the plugin in the lab. We did not fully test administrative enable/disable changes at runtime.

**Isolated UI checks.** `node scripts/next-stress.mjs` used an Edge fixture with Inkwell CSS and the real ghost module, not a Pi E2E session. It ran 672 create, dismiss and unmount cycles across 21 palettes × 2 color schemes × 80/140% scaling × 12/18 px text × 4 viewport/DPR combinations. Minimum contrast on solid backgrounds was 5.406:1. After garbage collection (GC), each fixture still had its original 37 nodes and 26 listeners. These results do not cover all translucent backgrounds.

## Local screenshots and data (paths relative to the repository root)

- `shots/next/compare-1360-dark-detail.png` and `shots/next/compare-390-light.png` show the baseline on the left and the suggestion on the right. Available widths: 320, 390, 430, 768, 1024, 1360 and 1920. Use `dark` or `light` and append `-detail` for a crop. Height: 820 CSS px. Both sides use the same prompt and mock reply, but timestamps and metadata differ. The 1360 baseline predates installation. We recaptured the other baselines after uninstalling because CDP initially produced incorrect image dimensions. The updated script checks PNG dimensions instead of resizing screenshots to simulate a viewport.
- Other captures: `shots/next/compare-accepted-detail.png`, `shots/next/compare-dismissed-detail.png`, `shots/next/compare-typing-detail.png`, `shots/next/compare-long-detail.png`, `shots/next/compare-panes.png`, `shots/next/compare-setting.png` and `shots/next/tap.png`. The settings crop excludes the account bar. In `shots/next/compare-caret.png`, two frames with `caret: initial` differed in exactly one region, 1 px wide and 17 px high. No accent bar appeared.
- `node scripts/next-report.mjs` generated `shots/next/summary.json` from `bench-*.json`, `turns-*.json`, `background-*.jsonl` and `e2e-*.json`. We measured `shots/next/stress.json` separately. Do not share the lab directory, session URLs or sign-in files.

## Benchmark

A = Inkwell alone, B = Inkwell with the plugin OFF, C = plugin ON. Run order: A/B/C/C/B/A. Run `node scripts/next-bench.mjs A` with the appropriate phase letter. The reverse pass added `--no-probe` to skip CDP’s `getDetachedDomNodes`. All runs used the same Edge browser, dark mode, 1360×820, DPR 1 and the same two 48-entry sessions for scrolling and switching.

For each run, we discarded one warm-up pair, measured four fresh contexts and reloads, discarded the first two switches and recorded 20 switches. Readiness means the editor was visible, not that the Pi process had started. The `turns` runs used separate sessions with identical content, one warm-up and six samples per run. We measured x/y/Tab to DOM mutation, not to the displayed frame. The mock deliberately waited about 150 ms; this is not real network or model latency.

Values are medians (min–max), in milliseconds unless otherwise noted. We report p95 only for n ≥ 20. A dash (—) means missing or inapplicable data.

| Metric | A | B | C |
|---|---|---|---|
| Cold ready | 2506.95 (1851.5–2913.9) | 2443.9 (1754.3–2831.3) | 2830.95 (2546.7–3300.6) |
| Warm ready | 1421.95 (1170.7–1857.1) | 1411.2 (1096.4–1837.7) | 1714.65 (1538.3–1981.8) |
| Cold style | 263.2 (184.195–310.133) | 228.148 (198.693–320.375) | 307.053 (253.137–347.106) |
| Cold layout | 66.974 (55.143–88.017) | 66.439 (49.732–89.278) | 81.841 (70.294–85.432) |
| Startup CLS | 0.052 (0.052–0.052) | 0.052 (0.052–0.052) | 0.052 (0.052–0.052) |
| Cold HTTP requests | 56 (53–56) | 57 (55–57) | 56.5 (54–58) |
| Decoded JS (B) | 9259433 (9077114–9263496) | 9332890 (9148716–9335992) | 9329788 (9150288–9331475) |
| Switch | 198.75 (158.5–278.3) p95 259.1 | 217.2 (168–367.4) p95 252.7 | 240.55 (185.5–317.3) p95 293.9 |
| Scroll frame | 16.7 (0.3–92) p95 21.3 | 16.7 (0.2–58.9) p95 17.2 | 16.7 (0.3–66.8) p95 18.9 |
| Idle task % | 0.229 (0.193–0.265) | 3.002 (1.307–4.696) | 9.397 (8.347–10.447) |
| Hidden task % | 0.059 (0.029–3.074) | 0.036 (0.018–0.296) | 0.741 (0.034–23.639) |
| First character | 2.05 (1–3) | 1.95 (0.9–4.6) | 1.85 (0.8–2.9) |
| Second character | 1.45 (0.8–4.5) | 1.7 (0.7–9.7) | 1.6 (0.8–2.5) |
| Streaming task | 540.371 (361.906–623.278) | 602.795 (279.471–816.766) | 476.478 (353.219–673.782) |
| Streaming script | 89.774 (65.004–109.669) | 98.377 (51.612–124.163) | 83.825 (53.651–113.884) |
| Streaming style | 250.391 (176.551–322.949) | 271.794 (129.114–389.639) | 216.099 (173.928–330.559) |
| Streaming layout | 13.1 (9.455–14.893) | 14.423 (7.423–17.844) | 13.527 (9.053–16.011) |
| Tab → draft | — | — | 9.6 (3.8–15.6) |
| Mock HTTP | — | — | 158 (150–163) |
| HTTP end → ghost | — | — | 15.5 (11–52) |
| Idle UI → ghost | — | — | 290.5 (247–362) |
| Δ composer height (px) | — | — | 0 (0–0) |

**Interpretation.** Each state had eight cold starts, eight warm starts, 40 switches and 12 turns with interaction measurements. Typing triggered no predictions. Including two warm-ups per phase, the full profiles recorded predictions on 0/14, 0/14 and 14/14 turns respectively. Each C turn made at most one request and provided no tools. Tab took under 16 ms in all 12 samples, too few to report p95. We did not measure time to visible pixels. In the cases tested, the draft and Send state did not change before acceptance. No suggestion appeared in the wrong session, sent itself or increased composer height. Startup CLS covers the entire page, not just the suggestion. JS counts all observed decoded JavaScript resources, not just the plugin bundle. Page request counts do not indicate model request counts.

**Memory after GC.** Without the probe, measurements after switches 4 and 22 were as follows (heap in decimal MB / nodes / listeners): A 52.88 → 54.56 / 2774 → 2780 / 2638 → 2636; B 52.47 → 54.16 / 2742 → 2748 / 2635 → 2634; C 51.05 → 52.89 / 2654 → 2660 / 2634 → 2629. With `DOM.getDetachedDomNodes`, detached roots rose from 2 to 13 in all three states, with noticeably higher node and listener counts. The probe may retain the references it measures. This does not rule out leaks. We did not run a 60-minute soak test.

**Performance regressions remain inconclusive.** C showed worse startup, switching and idle CPU measurements. We can neither attribute them to the plugin nor rule out a regression. Idle task time measures the share of time the main thread was busy in two roughly 3 s windows immediately after scrolling. Background measurements used three short intervals with the hidden state verified. A variant of `scripts/bench-background.mjs` at `shots/next/background.mjs` opened the test session directly after the initial sidebar lookup timed out. C had one spike of 23.639%. These figures are not system CPU utilization. The module does not poll. Before considering release, repeat the measurements in a dedicated lab with a fixed theme directory and no competing workloads.

- **Lab conditions.** The lab was already running and in concurrent use. Its theme changed (chips/files and panes), and an external stop and restart occurred before the reverse A run. We did not overwrite, stop or restart that instance. The two long sessions stayed fixed, but the sidebar gained test sessions. The first B run preceded stricter model checks; the second included them. We added `usePaneShown` checks and RPC error handling after the C profiles and reran actions, extra and races. The runs did not all use the same binary.
- **Incomplete samples.** `summary.json` lists files with insufficient samples. Two A attempts could not locate the session switch link. In one C warm-up the suggestion appeared after 922 ms, beyond the 750 ms observation point. We changed the link lookup and switched to condition-based waits. One busy-state wait timed out before recording a sample, and one new session showed no suggestion. A ticket requires the page to be subscribed when the worker dispatches and to observe the state transition. The plugin deliberately skips missed turns rather than predicting retroactively.
- **Regression checks.** At `d35c702`, the first run passed 175/175 unit and 95/96 page tests (unbound request-inbox). A separate `git archive` rerun passed 175/175 and 96/96 but timed out during UI checks. A standalone `verify:ui` passed. After the standalone directory was added, two build tests initially treated it as Inkwell code. `test/build.test.mjs` now scopes the checks correctly and verifies that the theme neither copies nor imports the plugin. The final `npm run verify:full` passed 176/176 unit tests, 96/96 page tests, 48,678 contrast pairs, 28 tabs and spacing checks at 320/390/1024. See `shots/next-check/final2.log`. Neither `scripts/lab.mjs` nor the Inkwell manifest changed.
- **Not verified.** Stock Pi without Inkwell, commercial providers, real costs and caching, multilingual quality with live models, two physical devices, OS Telex/VNI keyboards, screen readers, forced colors, RTL, native browser zoom, contrast at all glass levels and the footer with a real on-screen keyboard open. We used the fixtures and scripts above instead of running the theme’s full `test:visual`, `bench:*` and `report` suites on the old session. No lab data went to production. We turned the preference off and removed the lab plugin, leaving the test project for future checks.
- **HEAD update.** During the review, `main` advanced outside this session from `d35c702` through `f86995b` and `6de7ae5` to `47a787e`. We did not edit or revert those changes. At `47a787e` with the uncommitted Next Prompt changes, `npm run verify:full` passed 180/180 unit tests, 97/97 page tests, 48,678 contrast checks, the sidebar checks and 28 tabs. See `shots/next-check/head-47a787e.log`. The earlier benchmark results do not describe the new HEAD alone.
