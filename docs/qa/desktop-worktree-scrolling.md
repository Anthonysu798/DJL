# Scrolling with 20 worktrees

The six ordinary up-and-back scroll tests on the updated build attached 0 message rows, removed 0, rebound 0 and sampled 0 blank frames. Median worktree switching fell from 237 to 135 ms. A first fast fling across distant history still exceeded a 16.7 ms frame budget.

The comparison starts from the previous PR head, `37e0d609a`. The same Apple M1 Max Mac, Electron 40.6.0 runtime and isolated database were used for both builds. Four local repositories each have five registered Git worktrees and a hundred tracked JavaScript files. The twenty branches have between one and twenty changed files apiece. The desktop rebuilt the fixture through its normal orchestration projections before timing.

The dataset contains 29,000 messages, 921 distinct 180-line code blocks, 115 large command outputs and 290 context-window events. One thread has 10,000 messages spanning almost a week. The other nineteen have 1,000 messages each spanning more than four days. The live-provider tests use separate database copies and keep the timing dataset intact.

## How scrolling changed

- Visible messages and a bounded neighborhood stay mounted. The desktop warms that neighborhood after the reader pauses and cancels speculative work when they switch away. The target is 72 rows with a 32 Ki-character allowance for additional offscreen message text. The virtualizer can mount more rows to fill the viewport. Distant history is still paged and virtualized.
- Each unmeasured message gets a stable height estimate. Short plain messages reuse a measured height for their row style and font size. A long code block or a growing reply no longer changes the estimate for every unseen message. When the pane reflows, the scroller restores the visible row’s pixel offset and yields to new user input.
- Large, newly visited fences show their complete code while the viewport is moving. They acquire syntax colors near the viewport after it settles. A fence that is already highlighted keeps its DOM, selection and wrap setting as adjacent text streams in.
- Scrolling updates the navigation rail directly without rerendering its React button tree. Finding the reading marker uses binary search over message positions.
- Opening a Git menu or detecting a branch mismatch refreshes that worktree. The sidebar watches the branch and PR fields it displays. A known PR retains its minute refresh. A checkout without a known PR uses the existing five-minute safety poll, with normal event, focus and manual refreshes.
- Thread catch-up seeks through the existing SQLite stream index. The shell waits briefly for the corresponding live event before requesting replay, and periodic recovery checks quiet running threads. Global replay is still available to callers that request it.

## Measurement

All four projects were expanded. Each run scrolled up and back through the recent transcript and an earlier page, then opened all twenty threads. Mutation observers counted message nodes being attached, removed or rebound. Viewport hit tests sampled blank frames. Chrome DevTools Protocol supplied renderer task time, including positioning and settling. The wheel and resize checks used the real renderer and its context-window popover.

The same stored fixture was reused for three fresh processes per build. The baseline observations were collected earlier in the same session. The table compares medians across those runs. Frame percentiles pool 540 intervals per build for each scroll scenario. Switch percentiles cover 60 opens per build. RSS sums the Electron process tree, including provider children, and can count shared pages more than once. Idle CPU samples seconds 62–72 after switching. One core is 100%.

| Metric | Before | After |
|---|---:|---:|
| Recent messages · message nodes attached / gesture | 29 | 0 |
| Recent messages · message nodes removed / gesture | 25 | 0 |
| Recent messages · renderer task time | 1,103 ms | 743 ms |
| Recent messages · absolute round-trip scroll drift | 627 px | 0 px |
| Recent messages · p95 frame interval | 18.3 ms | 10.1 ms |
| Recent messages · p99 frame interval | 32.4 ms | 18.1 ms |
| Earlier page · message nodes attached / gesture | 49 | 0 |
| Earlier page · message nodes removed / gesture | 49 | 0 |
| Earlier page · renderer task time | 953 ms | 614 ms |
| Earlier page · absolute round-trip scroll drift | 0 px | 0 px |
| Earlier page · p95 frame interval | 17.0 ms | 10.1 ms |
| Earlier page · p99 frame interval | 25.1 ms | 10.3 ms |
| Switch to another worktree thread · median | 237 ms | 135 ms |
| Switch to another worktree thread · p95 | 312 ms | 211 ms |
| Git status requests | 80 | 20 |
| RSS before scroll trials | 1,202 MiB | 1,447 MiB |
| RSS after switching through all 20 threads | 1,416 MiB | 1,482 MiB |
| RSS after 72 seconds without input | 708 MiB | 813 MiB |
| Process-tree CPU in seconds 62–72 | 4.0% | 3.5% |

The streaming and switching tests used four expanded projects. Each build also kept the context popover visible during three 700 px wheel gestures. A separate 200 px renderer resize check measured the anchor displacement in each run. A wrapping-text Chromium regression reproduced a 177 px jump before the anchor fix and passed a 2 px tolerance afterward.

## Fast traversal and complete history

The verifier compared every message ID, role and full text in the 10,000-message thread and all 39 command outputs against SQLite across 39 pages. Prepending an earlier page settled with 0 px drift. The navigation rail’s End and Enter shortcuts reached the last user message.

With all 10,000 messages available, the verifier scrolled from message 9989 to 9868. This first traversal crossed the retained reading window. Each build took 93 native wheel inputs. The offset includes virtualizer adjustments as it discovers actual row heights. Values are from one matched traversal per build.

| First traversal of the same history | Before | After |
|---|---:|---:|
| Observed travel | 18,325 px | 22,335 px |
| Messages mounted | 125 | 66 |
| Sampled frames | 268 | 282 |
| Blank samples | 0 | 0 |
| p95 frame interval | 25.8 ms | 33.3 ms |

An intermediate build took 41.7 ms p95 on this range. Its CPU profile attributed about 0.9 seconds to synchronous bounds reads during row mounting. Moving those reads to the virtualizer’s resize observer left the first traversal near 41 ms. CSS containment also provided no repeatable gain. The final build reuses heights measured from ordinary short messages and leaves the virtualizer dependency unchanged.

## Twenty concurrent turns

The reader opened the context popover and moved more than 1,200 px above the live edge before releasing twenty deterministic provider processes. The context capacity grew from 200k to 400k. Each turn persisted its user prompt once and completed its full reply. One run per build was measured. CPU sums the app and all provider processes.

| Live-stream sample | Before | After |
|---|---:|---:|
| Distinct context meter readings | 12 | 12 |
| Historical row displacement | 0 px | 0 px |
| Catch-up RPCs | 35 | 6 |
| Catch-up response bytes | 847,965 B | 10,177 B |
| Process-tree RSS at release | 2,387 MiB | 2,508 MiB |
| RSS at final reply | 2,396 MiB | 2,486 MiB |
| RSS 35 seconds after completion | 1,433 MiB | 1,558 MiB |
| CPU during simultaneous streaming | 173.3% | 171.9% |

A macOS computer-use pass opened the context popover, scrolled with it visible, prepended history, switched to worktree 20 and reopened the large thread. Both completed replies were visible on their respective threads.

## Cold-resume controls

The original 10,000-message and 16-message fixture was restored three times per build for each starting thread. All twelve keyboard drafts survived handoff to the full composer. Launches used fresh processes and a warm filesystem cache.

| Median cold launch | Newest visible message, before → after | Focused keyboard input, before → after |
|---|---:|---:|
| Large | 3,341 ms → 3,157 ms | 1,624 ms → 1,550 ms |
| Small | 3,340 ms → 3,159 ms | 1,560 ms → 1,553 ms |

## Trade-offs

Median RSS before scrolling went from 1,202 to 1,447 MiB. RSS after switching went from 1,416 to 1,482 MiB. RSS after 72 seconds went from 708 to 813 MiB. In the twenty-stream test, RSS 35 seconds after the last reply went from 1,433 to 1,558 MiB. The first fast traversal into distant content took longer than the reference build. Newly visited large code blocks can appear in plain text before their syntax colors are applied.

## Reproduction

Build both revisions using `bun install --frozen-lockfile` and `bun run build:desktop`. From the updated checkout, run the following on a wide desktop. Keep the disposable profile printed by the first command for the subsequent checks.

```sh
node apps/desktop/scripts/measure-thread-history.mjs --worktrees --prepare

node apps/desktop/scripts/measure-thread-history.mjs --worktrees \
  --root /path/to/fixture --baseline /path/to/baseline/apps/desktop/dist-electron/main.js \
  --runs 3 --out /tmp/worktree-scroll.json

node apps/desktop/scripts/measure-thread-history.mjs --worktrees --verify \
  --root /path/to/fixture

node apps/desktop/scripts/measure-thread-history.mjs --live-worktrees \
  --root /path/to/fixture --out /tmp/worktree-streams.json
```

The last command clones the fixture and configures a deterministic local Codex-compatible process. Twenty prompts go through the actual desktop composer. The processes start replying together so the context meter, event delivery, scrollbar and completion path are exercised concurrently. Pass the baseline executable with `--baseline` to run the same workload on the reference build.

The [individual measurements](./desktop-worktree-scrolling-results.json) include frame intervals rounded to 0.1 ms.
