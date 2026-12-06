# Real-app e2e and speed budgets

`real-app-e2e.mjs` launches the built desktop app, drives it over CDP the way a person does, and
fails when a flow breaks or a speed budget is exceeded. It runs on every PR in the Desktop CI
"Desktop runtime smoke" job (Linux, under xvfb).

- `fake-claude.mjs` stands in for the `claude` CLI. DJL launches it through the normal
  `providers.claudeAgent.binaryPath` setting. It speaks the Agent SDK's stream-json protocol,
  replies instantly with `Fake reply: <YOUR WORDS IN CAPITALS>` (a prompt with the word `slow`
  streams for six seconds), and appends its argv and every request to `DJL_FAKE_CLAUDE_LOG`.
- Each run uses a fresh temporary HOME, DJL home and Electron profile. Nothing touches your real
  Claude login, settings or chats, and no model usage is spent.

## Run it locally

```sh
bun run build:desktop
bun run test:desktop-e2e
```

It takes about a minute and a half. Options: `--keep` keeps the temporary profile and prints its
path; `--out <file>` sets where the results JSON goes (default: the system temp folder). Set
`DJL_PORT_OFFSET` and `DJL_E2E_CDP_PORT` to choose the app's ports when other DJL instances run.
On a failed check it saves a screenshot next to the results file and prints the app's last output.

## What it checks

1. A new chat streams a reply; a follow-up reuses the running CLI; Stop ends a reply mid-stream.
2. The model and effort picked in the picker reach the CLI as `--model` and `--effort`; changing
   effort restarts it with `--resume`; changing only the model does not restart it.
3. The picker keeps its scroll position when the composer re-renders, search keeps the Claude
   accounts row, and clicking a result picks it and closes the panel.
4. A chat on a second Claude account runs with that account's `CLAUDE_CONFIG_DIR`.
5. After quitting and relaunching, a chat resumes (`--resume` with its session id).
6. A chat whose saved session cursor is `null` still replies (PR #92).
7. Speed, on a third launch with a seeded 2,000-message thread: see below.

## Budgets

`budgets.json` holds the limits; the run fails when a measured number is above its limit. Every
run writes all numbers to the results JSON (CI uploads it as the `real-app-e2e` artifact).

| Metric                                                      | What it measures                                                                    |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `coldLaunchToComposerMs`                                    | First launch on an empty profile until the composer and its Send button show        |
| `relaunchToComposerMs`                                      | Relaunch until typed text lands in the composer and Send is enabled                 |
| `newChatEnterToFirstWordMs`                                 | Enter in a new chat until the first streamed word shows (includes starting the CLI) |
| `enterToFirstWordMs`                                        | Enter on a follow-up until the first streamed word shows (DJL's own overhead)       |
| `switchToShortThreadMs`, `switchToLongThreadMs`             | Click in the sidebar until the thread's newest message is painted (worst of 3)      |
| `scrollFrameP95Ms`, `scrollFrameMaxMs`, `scrollLongTasksMs` | Frame times and long-task total while scrolling the 2,000-message thread            |
| `rssMb`                                                     | Resident memory of the app's process tree after the flows (the fake CLI excluded)   |

The first limits come from local runs on an M-series MacBook only, set 5 to 10 times above the
slowest number seen, because a Linux CI runner under xvfb renders in software and is much noisier.
They catch large regressions (a hang, a reply that waits on something new, a scroll that stalls),
not small ones. To update them, read the numbers in the `real-app-e2e` artifact of recent green CI
runs (or run the suite a few times locally), set each limit to about three times the slowest
number seen, and say in the PR why it moved.
