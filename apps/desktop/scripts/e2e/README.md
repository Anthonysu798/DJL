# Real-app e2e and speed budgets

`real-app-e2e.mjs` launches the built desktop app, drives it over CDP the way a person does, and
fails when a flow breaks or a speed budget is exceeded. It runs on every PR in the Desktop CI
"Desktop runtime smoke" job (Linux, under xvfb).

- `fake-claude.mjs` stands in for the `claude` CLI. DJL launches it through the normal
  `providers.claudeAgent.binaryPath` setting. It speaks the Agent SDK's stream-json protocol,
  replies instantly with `Fake reply: <YOUR WORDS IN CAPITALS>` (a prompt with the word `slow`
  streams for six seconds), and appends its argv and every request to `DJL_FAKE_CLAUDE_LOG`.
- Each run uses a fresh temporary HOME, DJL home and Electron profile, and no model usage is
  spent. A temporary HOME is not enough on its own: on macOS the Claude login lives in the
  Keychain, which DJL reads with `security`, and some code runs `claude` from PATH whatever
  `binaryPath` says. So the app gets only the environment variables it needs (no API keys or
  tokens) and a short PATH (`/usr/bin:/bin:/usr/sbin:/sbin` plus Node) that starts with stubs:
  `claude` is the fake, while `security`, `codex`, `opencode` and `gh` exit with an error and
  are listed under `blockedCalls` in the results. `SHELL` points at a stub too, because DJL puts
  the login shell's PATH first. Title generation is pinned to Claude, which DJL does not use
  for titles, so it never starts opencode or codex. DJL reaches Ollama and LM Studio at fixed
  addresses (`127.0.0.1:11434` and `:1234`), so on macOS the app runs under `sandbox-exec` with a
  profile that refuses connections to those two ports (with Chromium's own sandbox off, since it
  can't start inside another); elsewhere the run refuses to start while
  either port is listening (CI runners have neither).

## Run it locally

```sh
bun run build:desktop
bun run test:desktop-e2e
```

It takes about a minute and a half. Options: `--keep` keeps the temporary profile and prints its
path; `--out <file>` sets where the results JSON goes (default: the system temp folder). The app
and its DevTools port pick free ports, so it can run beside other DJL instances. On a failure it
saves a screenshot, the app's log and the fake CLI's log next to the results file.

## What it checks

1. A new chat streams a reply; a follow-up reuses the running CLI; Stop ends a reply mid-stream.
2. The model and effort picked in the picker reach the CLI as `--model` and `--effort`; changing
   effort restarts it with `--resume`; changing only the model does not restart it.
3. The picker keeps its scroll position when the composer re-renders, search keeps the Claude
   accounts row, and clicking a result picks it and closes the panel.
4. A chat on a second Claude account runs with that account's `CLAUDE_CONFIG_DIR`.
5. After quitting and relaunching, a chat resumes (`--resume` with its session id).
6. A chat whose saved session cursor is `null` still replies (PR #92).
7. Speed, on a third launch with a seeded 2,000-message thread (`thread-history-fixture.mjs`):
   see below. A click in the sidebar that does not open the thread fails this launch.

## Budgets

`budgets.json` holds the limits; the run fails when a measured number is above its limit. Every
run writes all numbers to the results JSON (CI uploads it as the `real-app-e2e` artifact).

| Metric                                                      | What it measures                                                                                                                                                     |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `coldLaunchToComposerMs`                                    | First launch on an empty profile until the composer and its Send button show                                                                                         |
| `relaunchToComposerMs`                                      | Relaunch until typed text lands in the composer and Send is enabled                                                                                                  |
| `newChatEnterToFirstWordMs`                                 | Enter in a new chat until the first streamed word shows (includes starting the CLI)                                                                                  |
| `enterToFirstWordMs`                                        | Enter on a follow-up until the first streamed word shows (DJL's own overhead)                                                                                        |
| `switchToShortThreadMs`, `switchToLongThreadMs`             | Click in the sidebar until the thread's newest message is painted (worst of 3)                                                                                       |
| `scrollFrameP95Ms`, `scrollFrameMaxMs`, `scrollLongTasksMs` | Frame times and long-task total while scrolling the 2,000-message thread (the run also checks that it really scrolled at least 3,600 px and older messages rendered) |
| `rssMb`                                                     | Resident memory of the app's process tree after the flows (the fake CLI excluded)                                                                                    |

The first limits come from local runs on an M-series MacBook only, set 5 to 10 times above the
slowest number seen, because a Linux CI runner under xvfb renders in software and is much noisier.
They catch large regressions (a hang, a reply that waits on something new, a scroll that stalls),
not small ones. `rssMb`, `scrollFrameMaxMs` and `scrollLongTasksMs` in particular are only hang
detectors until they are retuned from CI artifacts. To update them, read the numbers in the `real-app-e2e` artifact of recent green CI
runs (or run the suite a few times locally), set each limit to about three times the slowest
number seen, and say in the PR why it moved.

## Found along the way

App bugs this suite ran into; it works around them rather than fixing them.

- Setting `providers.localChat.enabled` to `false` does not keep DJL away from local models: only
  the provider status check reads it. A new chat with no remote model picked a local model and
  loaded `granite4.1:3b` into a real Ollama.
- On a fresh profile the composer takes typing before the backend is up, and Enter in that window
  is dropped without a message. The suite counts the composer usable once Send is enabled.
- The usage refresh (`providerUsage/cliRefresh.ts`) and Claude command discovery run `claude`
  from PATH instead of the configured `binaryPath`.
