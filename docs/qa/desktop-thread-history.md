# Desktop thread history performance

These measurements cover the first history-paging changes. The [20-worktree follow-up](./desktop-worktree-scrolling.md) measures scrolling, resizing, live context updates and concurrent replies.

On the 10,000-message thread, median time to visible messages fell from 558 to 200 ms on reopen and from 4.84 to 3.86 seconds on cold launch. Cold typing fell from 3.16 to 2.01 seconds. After switching, process-tree RSS settled at 727 MiB and idle CPU averaged 5.7% in the median run.

On a cold resume, a saved draft whose owner appears in the profile’s thread index accepts typing during the splash. The normal composer takes over its text and selection, and dispatches queued sends through the existing command path.

The desktop now requests the newest 64 messages when opening an ordinary thread and pages backward by creation time and message ID. Each earlier page contains up to 256 messages and the completed shell outputs from that time range. Pending approvals, plans, file changes and the latest turn remain available on open. Annotated threads retain the previous 2,000-message initial range so existing pins and markers have their previews. Selecting an annotation outside the loaded range fetches the intervening pages.

## Method

I compared production bundles from the base commit `e6240d1c9` and this branch on the same Apple M1 Max Mac with 32 GiB RAM, macOS 26.6.2, Electron 40.6.0, Node 24.22.3 and Bun 1.3.13. Both builds used the same migrated, isolated profile. The fixture has 10,000, 3,000 and 16 messages. The largest spans nearly seven days, and contains 313 JavaScript blocks of 180 lines and 39 shell outputs of 71,680 bytes each. User and assistant messages share timestamps to exercise the ID tiebreaker. The fixture creates real orchestration events and lets DJL build its SQLite projections before measurements.

Each build was launched three times into each of the large and small threads. Each launch used fresh Electron and backend processes with the filesystem cache left warm. The harness alternated builds and reversed their order in the second round. Sidebar clicks opened the other threads, including repeated returns to the large one. No provider credentials or external model calls were needed for the benchmark.

- **Visible messages** measures elapsed wall time to the first fixture message that passes a viewport hit test. It also measures the newest message separately, since a virtualizer can mount offscreen rows.
- **Usable input** ends when a real keyboard insertion appears after clicking the target thread’s editor. On a cold resume, this can be the profile-bound startup editor. The harness also checks that the full composer receives the text before clearing the probe. Input and paint are observed concurrently. A separate keyboard-only run measures typing into the already focused editor without clicking.
- **Scrolling** samples 120 animation-frame intervals per launch while scrolling upward 16 pixels per frame on the large thread.
- **Memory** sums resident set sizes across the process tree, including provider children. Shared memory can count more than once. The samples follow the cold open and repeated switches. Each large-start run also samples after 32 and 42 seconds without input.
- **Idle CPU** uses the last 10 seconds of that 42-second interval. One CPU core is 100%. Child CPU time includes exited processes. Background provider checks are included.


## Results

Times are medians in milliseconds. Each pair shows the baseline followed by this change. The full comparison includes 12 cold launches, 54 sidebar switches and 1,440 scrolling frame intervals. The keyboard-only comparison adds 12 cold launches.

| Scenario | Samples per build | First visible message | Newest visible message | Click and type |
|---|---:|---:|---:|---:|
| Cold launch, 10,000 messages | 3 | 4,838 → 3,862 | 4,839 → 3,866 | 3,156 → 2,009 |
| Cold launch, 16 messages | 3 | 5,444 → 4,318 | 5,445 → 4,320 | 3,668 → 2,092 |
| First large-thread open after small-thread launch | 3 | 578 → 313 | 578 → 314 | 752 → 432 |
| Reopen a previously visited large thread | 9 | 558 → 200 | 569 → 200 | 793 → 296 |
| All sidebar switches | 27 | 498 → 206 | 502 → 206 | 731 → 295 |

| Cold keyboard resume | Before | After | Drafts preserved after transcript paint |
|---|---:|---:|---:|
| Large | 3,120 ms | 2,129 ms | All 6 |
| Small | 3,338 ms | 2,143 ms | All 6 |

| Resource or frame metric | Before | After |
|---|---:|---:|
| RSS after cold large-thread open | 1,499 MiB | 1,284 MiB |
| RSS after cold small-thread open | 1,350 MiB | 1,358 MiB |
| RSS immediately after switches | 1,847 MiB | 1,119 MiB |
| RSS after 32 seconds without input | 2,347 MiB | 771 MiB |
| RSS after 42 seconds without input | 1,918 MiB | 727 MiB |
| Process-tree CPU, seconds 32–42 | 100.2% | 5.7% |
| Median scrolling frame | 8.3 ms | 8.3 ms |
| p95 scrolling frame | 9.4 ms | 9.2 ms |
| p99 scrolling frame | 17.3 ms | 16.5 ms |
| Worst scrolling frame | 41.6 ms | 17.1 ms |

### Startup milestones

Median milliseconds from process start on the large cold launches.

| Milestone | Before | After |
|---|---:|---:|
| backend-spawned | 921 | 886 |
| window-shown | 1,256 | 1,142 |
| app-loaded | 1,658 | 1,563 |
| backend-ready | 2,580 | 2,475 |
| ws-open | 2,630 | 2,535 |
| snapshot-applied | 2,745 | 2,881 |
| full-composer-ready | 2,928 | 3,091 |
| splash-removed | 3,209 | 3,372 |

## Regressions and remaining latency

On the large thread, the median shell-snapshot mark came 136 ms later and the full rich composer became ready 163 ms later. The startup editor accepted and preserved text before that handoff. The first actual message still took 3.86 seconds from cold process launch on this Mac.

The small thread used 8 MiB more median RSS immediately after cold open. Its median first paint improved by 1.13 seconds, but one of three pairs painted 230 ms later (4,503 to 4,733 ms). Two of the 27 paired sidebar switches also painted later, by 14 and 324 ms. The latter accepted input 343 ms later. The raw measurements preserve these samples.

## Profile findings

- A single large-thread subscription response went from 3,685,724 bytes to 26,923 bytes. The baseline also subscribed to the adjacent medium and small threads during reload. The new build waited for navigation intent. The reload trace still showed three deliveries for the active thread on both builds.
- The baseline SQLite query ranked all 10,000 rows and built a temporary ordering table to return 2,000. On this fixture, 15 reads had a median of 16.48 ms. Seeking the latest 65 rows with the existing compound index took 0.11 ms. The additional row determines whether another page exists.
- The initial large-thread navigation rail went from 1,000 DOM buttons to 32. Loading the whole thread previously exposed a button per user message. Windowing keeps the rail bounded as older messages arrive.
- The old renderer requested another full provider scan 30 seconds after the backend’s startup scan. That background work is included in reader-idle CPU. The desktop now reuses the startup scan and retains hourly and explicit refreshes. An explicitly selected Codex thread also stops triggering OpenCode model discovery.

## Switching after deep scroll

A separate stress run loaded the entire large thread, then switched small → medium → large four times. Total RSS was 1,379 MiB after the deep scroll, 1,171 MiB immediately after the switches, 836 MiB at 32 seconds and 717 MiB at 42 seconds. Renderer heap usage at those points was 80, 148, 77 and 79 MiB. A forced collection after the final sample brought the renderer heap to 55 MiB. The timed comparison uses natural memory behavior throughout.

## Correctness and compatibility

The Electron verifier walked the 10,000-message thread from newest to oldest. All 39 earlier pages matched SQLite in order, ID, role and full text. All 39 shell output payloads matched the database. The first visible message settled at the same position after prepending a page, with 0 px displacement. With the entire history loaded, the navigation rail mounted 81 buttons in the test window. Its End and Enter shortcuts still jumped to the last user message.

A separate Electron run used a deterministic local Codex-compatible CLI. The test held a real history RPC reply in transit, typed and sent through the composer, observed a partial response and then released the history page. The final response arrived in order and the Send button returned. A queued startup send appeared exactly once in SQLite. A macOS computer-use pass opened the large thread, loaded earlier messages, switched to the small thread and back, typed a message, submitted it and verified the completed reply after switching away and back.

The normal full-history export and legacy subscription contract retain their previous behavior. A server regression test compares the paged result with an uncapped export. Another regression test rebuilds 1,001 message events, crossing the event store’s default read limit.

## Reproduce

Build the base commit in a separate checkout with `bun install --frozen-lockfile` and `bun run build:desktop`. In the candidate checkout, run the same two commands and then run the following commands. The benchmark prints the disposable profile path. Use that path for `--root` when verifying or repeating the run. The scripts leave the fixture on disk for inspection.

```sh
node apps/desktop/scripts/measure-thread-history.mjs \
  --baseline /path/to/base/apps/desktop/dist-electron/main.js \
  --runs 3 --out /tmp/djl-thread-history.json

node apps/desktop/scripts/measure-thread-history.mjs \
  --root /path/to/disposable/profile-root --verify

node apps/desktop/scripts/measure-thread-history.mjs \
  --root /path/to/disposable/profile-root \
  --baseline /path/to/base/apps/desktop/dist-electron/main.js \
  --keyboard --runs 3 --out /tmp/djl-keyboard-resume.json
```

Per-launch timings, frame intervals rounded to 0.1 ms, memory and CPU samples are included in the [measurement data](./desktop-thread-history-results.json).
