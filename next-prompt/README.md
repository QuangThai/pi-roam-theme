# Next Prompt

An experimental standalone Pi Roam **1.11.0** plugin, `quangthai.next-prompt`. Not part of Inkwell's deployment. It works through a session worker, not a browser API key. No model is bundled.

## Using it

Install this directory as a separate local plugin in a disposable Pi, not the parent theme. Enable the plugin, then turn on **Settings → Preferences → Suggest next prompt** (off per person by default). Leave the conversation open for the next reply. If a dialog is open or another pane is active when the reply finishes, returning to the same empty chat within 12 seconds can start the prediction. No request is sent while waiting. If the request already started before you opened a dialog or switched panes, it may finish. A suggestion received while the chat is inactive is held in page memory for up to 12 seconds, not sent again or inserted into the draft. Typing, hiding the page, leaving the conversation or a newer turn cancels the wait. Press Tab in the empty editor or tap the suggestion to edit it, Escape to dismiss. Once shown, a suggestion hides while you type or attach a file. Clear the draft (even after accepting it) to see the same suggestion again without another model call. Escape on a visible suggestion dismisses it for that turn. Sending, switching conversations or models, turning it off or reloading clears it. Enter and Space are not acceptance shortcuts. Switching off unmounts the bridge and cancels the page's interest immediately. Other active clients may still be waiting for the same result.

**Each prediction may be billed, even if cancelled or ignored.** The selected conversation model receives a short instruction and two JSON fields: excerpts of your initiating text and the final visible answer. No fallback, new login or external prediction service. Turn it off for sensitive work. The filters are heuristics, not a guarantee against disclosure or unsafe model output. Review drafts before sending. Open Preferences on the same page before reloading to see the latest prediction status across panes. Only a status code is kept in memory, reset on toggle or reload. “No suggestion” means an explicit NONE; rejected output, truncation, cancellation, timeout, unavailable provider and skipped checks are separate. “No matching run” means no valid worker ticket (including expired or missed hooks); “context or privacy check” means the author, excerpts or final model did not qualify. “Waiting” alone does not prove a subscription or provider request. The wire result changed in version 2 of Predictions: apply the page and worker together.

### Troubleshooting

Check **Last prediction** on the same page without reloading or toggling. It reports the most recent phase across panes, not necessarily the current chat. “Ready” is historical, not a promise that a dismissed suggestion is still on screen.

| Phase | Meaning and next step |
| --- | --- |
| Watching reply / Checking composer | A run was seen / the empty editor is being checked. Neither proves a model call. |
| Waiting for chat to become active | Return to the same empty chat within 12 s. No prediction has been sent yet. |
| Request in progress | The page requested a prediction from the worker. Provider dispatch is not yet confirmed. |
| Suggestion ready — return to chat | A result arrived while the editor was covered. Return within 12 s of receipt. No second call. |
| Context or privacy check | Only the initiating person’s text and final visible answer qualify. Image-only messages, long identifiers or sensitive labels may be excluded. Do not paste private data to diagnose a skip. |
| No suggestion / Output rejected / Output limit reached | The model abstained / the answer failed validation / output was truncated. No automatic retry. |
| Timed out / Provider unavailable | Check the selected provider’s availability and quota. The plugin does not switch providers. |
| Cancelled / expired | Read the reason. Typing, hiding the page, leaving a conversation or starting another turn can discard a result. A consumed prediction is not replayed. |

Never share transcripts, credentials or sign-in links in a bug report. A phase, timing, device class and whether a dialog was open are usually enough. See [readiness audit](READINESS.md) for evidence and unverified cases.

## Why a separate plugin

A theme-only approach would load worker code and require access to session APIs even for people who only want typography. Separate facets give a separate switch, permission checks, tests and release cycle. No change to Inkwell, its manifest or its deployment script. Pi's plugin loader rejects dynamic imports in web facets; the small static bridge is mounted only while enabled. The off state still pays registration, preference binding and constant-time worker hook checks, not composer listeners, model requests, timers or transcript subscriptions.

### Supported paths verified in Pi Roam 1.11.0

- See `pi:pi-roam`, `pi:writing-plugins`, `pi:plugins`, `pi:target-api` §7, `pi:sessions` → Models and locations, `pi:harness`, `pi.transcript`, `pi.providers`, `pi.model-tools`. Imports below are relative to `@earendil-works/pi-roam/v1`.
- `server/preferences` → Preferences, `web/preferences` → usePreference, preferenceView and Pi's SwitchRow. `web/transcript` → composerPart, footer, ComposerButtonProps.insert/focus. `web/layout` → usePaneShown. `sessions` → AgentConversation and ConversationChoice. The page follows committed `pi.live` state without rendering every token. Initial idle, a replay, queued work, failures, tools and non-final answers do not trigger a prediction. A missing transition is skipped, not recovered by scraping history.
- `worker/harness` → HarnessPlugins, SessionSettings, SessionHarness. `worker` re-exports Durable and pi-ai. `beforeRequest` checks the active task when followed. For a new session whose composer mounts after dispatch, `beforeProviderRequest` keeps just the task and resolved model choice until run end, even if not followed yet (no payload, prompt, credentials or additional observation). `onRunEnd` requires a current follower and issues a short-lived ticket only for an uncut answered run. Its `RunEndApi` provides `entry()` and `models`. These are public extension APIs; see `plugins/harness/contract.worker.ts`, `src/api/v1/worker.ts`, `pi-durable/dist/harness/types.d.ts` and `pi-ai/dist/models.d.ts` in the installation. No extra submission, tool or fabricated entry. The hook is observe-only, not a durable job: a crash or late page can miss an answer.
- The page holds the `Predictions` remote's watching field and invokes `predict({answer})` only after a new completion and local eligibility check. Session host + conversation + answer + generation task identify the turn. Each RPC has its own cancellable context; the worker requires Send via `admitBySessionAccess`, checks the caller is the initiating person, the same session/model is still active, the latest durable entry matches, and `SessionRequests` has no pending request. The native preference belongs to the person, not the worker principal: opt-in is enforced by the page, not an independent server policy against a modified authorized client.
- One worker claim per answer for up to 45 s. Tabs share a promise; only the last cancellation aborts provider work. Deadline 10 s, possibly shorter if the transport cancels. A late reply is ignored even if provider cancellation is ineffective. No disk log or learning history. The code records returned usage in Durable `pi.usage` under models, not a new transcript entry. It is not a separate invoice; cancelled requests may have no reported usage.
- `models.getModel(provider, id)` then `completeSimple` with no tools, no SDK retries and at most 128 requested output tokens. Pi's held provider performs per-request authorization and applies its retention settings. No `getAuth`, token storage, manual OAuth flow or private provider endpoint. `TypedModels` is only for image and classifier models; `ModelProviderCode` registers implementations, not a UI completion API. Internal provider code is evidence, not imported. Only a held chat model with text input and matching identity is eligible. Some adapters may not support this cap, return no text, require more reasoning tokens, or impose subscription rules. No vendor-wide support claim. A short, different prefix trades possible reuse of the original long prompt for bounded context (~1,203 UTF-16 units per side plus instructions and JSON). Estimate cost with provider-reported uncached input, cache reads/writes and output at its own rates. No assumption of a cache hit.
- **Compatibility boundary**: no official inline ghost slot or complete editor-state API. The suggestions slot handles trigger completions. `ghost/` uses the local composer DOM and a scoped observer only while pending/visible. If the expected editor is missing it does nothing. This is the part to retest on upgrade. See `DESIGN.md` and `REVIEW.md`.

## Verification from repo root

Use the project's installed dependencies and Node 26.15.1 (put `D:\Personal\pi-roam\runtime` first in this shell's PATH). No credentials needed for the non-browser suites.

```sh
node_modules/.bin/tsc -p next-prompt
node_modules/.bin/biome check next-prompt scripts/next-*.mjs scripts/next-lab
node --import ./scripts/junctions.mjs node_modules/@earendil-works/pi-roam/dist/pi-roam.js plugin check next-prompt
node --test "next-prompt/test/*.test.mjs"
node --disable-warning=ExperimentalWarning --import @earendil-works/pi-roam/v1/testing/page --test --test-force-exit "next-prompt/test/*.test.tsx"
```

The worker integration uses a disposable Pi testServer and TEST_MODEL_PROVIDER, two signed-in WebSocket clients and a read-only viewer. Windows uses test-only directory junctions and skips the unrelated SSH plugin. The page test uses Pi pageStandIns, not browser E2E.
