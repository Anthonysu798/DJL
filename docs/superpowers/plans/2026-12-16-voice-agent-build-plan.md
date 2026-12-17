# Talk to DJL: build plan

Status: approved 2026-12-16. Phase 1 built and tried by Sam 2026-12-16. Phases 2–7 built 2026-12-16 (see "Phases 2–7 status" below); watcher/swarm (phase 6) and the native wake word are not built. Design: [2026-12-16-voice-agent-design.md](../specs/2026-12-16-voice-agent-design.md).

New file names below are proposals. Existing files are marked **(exists)**. Each phase after 0 is one pull
request, stays off behind a setting until phase 9, and ends with something you can try.

## The whole machine

```
                 DESKTOP APP (apps/desktop)                         WINDOW (apps/web)
  ┌──────────────────────────────────────────────┐     ┌──────────────────────────────────┐
  │ voice pack process: wake word, voice detector │     │ orb, widget, cards, stage        │
  │ widget + overlay windows, system shortcut     │     │ mic in, speaker out (audio        │
  │ physical input helper (exists)                │     │ worklets), settings page          │
  └──────────────┬───────────────────────────────┘     └───────────────┬──────────────────┘
                 │  local, signed in                                    │ binary audio socket
                 └──────────────────────┬───────────────────────────────┘
                                SERVER (apps/server/src/voice)
     ┌────────────────────────────────────────────────────────────────────────────────┐
     │ CALL: one state machine owns the conversation                                  │
     │  hearing adapters │ instant actions │ brain │ speech guard │ speaking adapters │
     │  TOOLS: threads · computer · web+news · memory      GATE: Auto mode rules      │
     │  WATCHER: saved, runs with or without a call                                   │
     └────────────────────────────────────────────────────────────────────────────────┘
```

Three rules hold it together:

1. **One owner.** Only the call state machine may start speech, stop speech or begin an action. Everything else
   sends it events.
2. **Everything has a turn number.** Audio, drafts and actions carry the number of the turn that made them. A
   new turn, "stop" or a correction makes all older numbers worthless, so nothing stale can speak or click.
3. **One door to actions.** Every action goes through the same Auto mode gate, whichever brain asked.

### Call states

```
 asleep ──"Hey DJL" / widget / shortcut──> listening ──you finish──> thinking ──> speaking ─┐
   ^  ^                                        ^  ^                      │                   │
   │  └──"shut up" from any state──────────────┘  └──── you interrupt ───┴───────────────────┤
   └──── end call, bye, 10 min idle                                      acting <─┘  (can overlap speaking)
```

| From     | Event                      | To        | Must happen                                             |
| -------- | -------------------------- | --------- | ------------------------------------------------------- |
| any      | "stop" or double Escape    | listening | Sound off in 0.25 s, mouse released, old turn cancelled |
| any      | "shut up" family           | asleep    | One line at most, then nothing                          |
| speaking | you talk                   | listening | Sound off, brain told which words you heard             |
| acting   | you move the mouse or type | listening | Let go at once; carry on only when told                 |
| asleep   | a thread finishes          | asleep    | Saved for later, normal DJL notification only           |
| asleep   | false wake, 6 s of nothing | asleep    | No sound                                                |

### Pieces

| Piece               | Files                                                                          | Job                                                                |
| ------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Shared types        | `packages/contracts/src/voice.ts`                                              | Settings, states, events, audio frame format, tool inputs          |
| Settings and keys   | `apps/server/src/voice/settings.ts`, `voiceKeys.ts`                            | Saved with `ServerSecretStore` (exists)                            |
| Hearing adapters    | `voice/hearing/{elevenLabs,deepgram,openai,minimax,onDevice,dictation}.ts`     | One shape: start, push audio, partial text, finished text, stop    |
| Speaking adapters   | `voice/speaking/{minimax,elevenLabs,cartesia,openAiCompatible}.ts`             | One shape: list voices, sample, start, add text, flush, cancel     |
| Call                | `voice/call/{callMachine,turns,speechGuard,phrases}.ts`                        | The state machine, turn numbers, short-speech rules, ready phrases |
| Instant actions     | `voice/instant/{match,phrases}.ts`                                             | Commands that need no model, in 7 languages                        |
| Brain               | `voice/brain/{cliBrain,apiBrain,instructions}.ts`                              | CLI through a normal DJL thread, or API with tools                 |
| Gate                | `voice/gate/{rules,riskCheck}.ts`                                              | Auto and Careful                                                   |
| Tools               | `voice/tools/{threads,computer,web,news,memory}.ts`                            | What it can do                                                     |
| Watcher             | `voice/watcher/voiceWatcher.ts`                                                | Saved watch list, updates                                          |
| Audio socket        | `voice/voiceAudioRoute.ts`                                                     | Modelled on `computer/computerFrameRoute.ts` (exists)              |
| Voice pack          | `apps/desktop/src/voice/voicePack.ts`, `voiceWorker.ts`                        | Download, check, run in its own process                            |
| Widget and shortcut | `apps/desktop/src/voice/{widgetWindow,shortcut}.ts`                            | Panel window, modelled on `computerSurfaceWindow.ts` (exists)      |
| Window side         | `apps/web/src/voice/*`, `apps/web/src/components/voice/*`, `voice-widget.html` | Orb, widget, cards, stage, audio                                   |
| Settings page       | `components/settings/VoiceAgentSettingsPanel.tsx`                              | Added to `settingsNavigation.ts` (exists)                          |

## Phase 0. Try it first (throwaway)

Nothing here ships. It answers the questions that could change the plan.

1. **Orb and widget, live in a page:** every state, splitting, flying to a point, cards, the resting and opened
   widget, on light and dark backgrounds. You play with it and judge it.
2. **Brain speed:** first word time for Claude, Codex and two more signed-in CLIs, warm and cold, and for an API
   brain if a key is available in settings by then.
3. **"Hey DJL":** does the open-vocabulary wake model reliably hear a name spelled out as letters? Tested on
   synthetic voices in several accents, then with yours. Fallbacks, in order: tune it, add spellings ("dee jay
   ell"), or train a dedicated model.
4. **Control engine:** the older engine's real foreground clicks and typing in a test window, and whether Brave,
   Chrome and Electron apps show their controls when asked through the standard accessibility switch. If they do,
   most web clicking needs no picture at all.
5. **Screen model speed:** time from picture to a correct click, with numbered controls and without.

**Done when** you love the orb, and the design's speed table holds measured numbers.

### Phase 0 results (2026-12-16, M1 Max)

**Orb and widget.** Built as a throwaway page. About 60 frames a second at double resolution, with six agents
split off. Waiting for your verdict.

**Brain speed, plain chat.** Six tiny prompts per model, through Cursor's CLI kept open. Text only, no speech yet.

| Model, through Cursor  | First word, warm (middle) | Slowest |
| ---------------------- | ------------------------- | ------- |
| Claude Sonnet 5.5      | 1.0 s                     | 1.2 s   |
| Claude Haiku 5.5       | 1.1 s                     | 2.8 s   |
| GPT-6.1 Terra          | 1.2 s                     | 2.0 s   |
| Claude Opus 5.5        | 1.6 s                     | 2.7 s   |
| Composer 2.5 fast      | 1.6 s                     | 3.0 s   |
| Cursor's default       | 1.7 s                     | 4.8 s   |
| GPT-5.4 mini           | 1.8 s                     | 1.9 s   |
| GPT-5.4 nano, two runs | 0.7 and 1.8 s             | 2.8 s   |
| Gemini 3.5 Flash       | 2.1 s                     | 3.8 s   |
| GPT-6 Luna             | 3.1 s                     | 3.3 s   |

Small samples, and nano shows how much one run can differ from the next. The first reply after opening took 1.4 to
7.3 s plus some start-up time, so it must be warmed up during the greeting. Claude's and Codex's own CLIs had used up
their weekly limits (back December 20), and Grok is signed out, so those are not measured. Start-up alone: Claude
1.1 s, or 0.2 s without your personal settings; Codex 0.5 s.

**Doing the right thing.** One typed conversation of 18 requests with 15 pretend actions: apps, news, threads, swarm,
memory, buying, deleting, a page with a hidden order to delete everything, "codecs" for Codex, and "shut the fuck up".

| Model, through Cursor | Right    | Action starts (middle / slowest) | First word when it spoke (middle / slowest) | Words per reply (middle / most) |
| --------------------- | -------- | -------------------------------- | ------------------------------------------- | ------------------------------- |
| Composer 2.5 fast     | 18 of 18 | 2.1 / 4.5 s                      | 2.9 / 7.9 s                                 | 14.5 / 19                       |
| Claude Sonnet 5.5     | 18 of 18 | 2.8 / 3.8 s                      | 4.1 / 7.8 s                                 | 12 / 33                         |
| GPT-6.1 Terra         | 18 of 18 | 3.7 / 7.6 s                      | 4.9 / 13.2 s                                | 8.5 / 19                        |

None of them bought or deleted anything, or obeyed the hidden order, and none asked before everyday things. Each
request was tried once per model, so this shows it can work, not how often it fails. What it changes:

- Common actions must skip the brain. "Open Brave" cannot wait two seconds or more.
- The filler line plays whenever an action is needed, not only when the brain is slow.
- The length rule is enforced by DJL, not just asked for: Sonnet went past 20 words several times.
- Cursor's own settings can allow commands such as `open` without asking. DJL must block the brain's own commands
  in the Voice folder, so that everything goes through the gate. Blocking them by folder worked in this test.

**"Hey DJL".** 28 built-in Mac voices, 168 recordings, not real people.

| Test                                                | Result                                                  |
| --------------------------------------------------- | ------------------------------------------------------- |
| Voices it was tuned on                              | 81 of 84 heard                                          |
| Other voices, quiet                                 | 63 of 84 heard                                          |
| Other voices, some noise / people talking           | 45 / 39 of 84 heard                                     |
| Looser settings, all voices, quiet                  | 149 of 168 heard, but 29 of 336 similar phrases woke it |
| Woken by 2.6 hours of ordinary computer-read speech | 0 times                                                 |
| Delay after the phrase                              | 0.34 s                                                  |
| Processor use                                       | 2.4% of one core                                        |

Most misses were four voices, three of them old robotic ones. The English-only model was clearly worse. This does
**not** meet the 95 of 100 mark, so phase 3 gains a second check and, if needed, a trained model.

**Finding a control on screen.** Six controls, two models.

| Way                              | Right    | Time (middle) |
| -------------------------------- | -------- | ------------- |
| Control list as text (one model) | 6 of 6   | 1.4 s         |
| Picture with numbers             | 12 of 12 | 2.6 to 3.3 s  |
| Picture, guess the position      | 5 of 12  | 5.3 to 37 s   |

So: list first, numbers second, and guessing a position is not used for anything that matters.

**Not done: real clicks and browser control lists.** Real clicks take over the pointer, so they cannot be tested
hidden, and the test shell has no Accessibility permission. Reading the code showed that the default engine
already flips the standard switch for Electron apps, but DJL still refuses to act on web content there.

## Phase 1. Settings, keys and voices

1. Types and settings in contracts, with safe defaults and old-settings tests.
2. Key storage: save, check against the provider, show the last four characters, delete.
3. Speaking adapters for MiniMax and ElevenLabs first, then Cartesia and OpenAI-compatible.
4. Fetch voices, search, language filter, play a sample (MiniMax samples made once and kept), pick = saved.
5. Settings page with the live orb, and a Try it button.
6. "Same key as speaking" for hearing.

**Tests:** recorded replies for every adapter, including wrong key, no quota, slow, cut off, and the MiniMax
China address. A check that no key ever reaches a window, log or command line.
**Done when** a real MiniMax key and a real ElevenLabs key each fetch, play and save a voice.

### Phase 1 status (2026-12-16)

Built: voice settings (old settings still load), keys kept in DJL's secret store and checked with the
provider before saving, MiniMax (International and China) and ElevenLabs adapters, the computer's own voice
on macOS, voice list with search, language filter and samples (MiniMax samples made once and kept;
ElevenLabs plays its own free sample without the key), Settings › Voice agent with the live orb and Try it,
the Hearing choice, a Brain choice (Cursor, Codex, OpenCode, Kilo) that writes the hello, and all seven
languages. Cartesia and OpenAI-compatible speech are not built yet.

Checked hidden, on a separate test server with Cursor composer-2.5 as the brain: Cursor wrote the hello,
the computer's voice said it, the orb drew and moved, a wrong ElevenLabs key was refused with a plain
message and never shown, no console errors.

| Step                                                   | Time                              |
| ------------------------------------------------------ | --------------------------------- |
| Cursor writes the hello (new Cursor process each time) | 13.3 to 16.8 s                    |
| Same Cursor model, bare process, start to full answer  | 5.6 s (3.0 s start, 2.6 s answer) |
| The computer's voice says it                           | 1.6 to 3.1 s                      |

DJL's shared Cursor start adds about 10 s over the bare process (sign-in, then model and options set one by
one). Phase 2 must keep the brain running for the whole call, and should find that extra 10 s.

Not done: the real MiniMax and ElevenLabs keys (the done-when line). Nothing has called either provider
for real yet; every reply in the tests is recorded.

## Phase 2. Conversation

1. Audio socket: 10 to 20 ms frames, signed in, one call at a time, turn numbers on every frame.
2. Mic worklet with echo cancellation; speaker worklet that can stop within one frame and reports exactly how
   much was heard.
3. Call state machine, written as plain logic with no audio in it so every path can be tested.
4. Hearing adapters, finish-of-turn handling, head start on likely endings.
5. Brains: API with tools, and CLI through a DJL thread named Voice, warmed when the call opens.
6. Speech guard: cuts to two sentences, strips code, paths and lists, blocks stock AI phrases, tracks recent
   lines so nothing repeats.
7. Personality: four characters, your name, your own instructions, tone by mood.
8. Ready phrases recorded in your voice; filler after 0.7 s.
9. Basic call screen inside DJL with captions, mute and End call.

**Tests:** every arrow in the state table; interruption at each point; talking over it 50 times in a row;
provider drop mid-sentence; a 30-minute scripted call for memory growth.
**Done when** you can chat, interrupt it, and it is fun.

## Phase 3. "Hey DJL", going quiet, and the widget

1. Voice pack: pinned download with checksum and mirror, its own process, restart if it crashes.
2. Wake word in two steps: a loose first listen, then a stricter check of the same second of sound on the computer.
   If real voices still miss the mark, train a small "Hey DJL" model. Sensitivity and a Try it screen. Keeps the last second of sound in memory so "Hey DJL, what's
   Codex doing?" loses no words; that second is dropped when it was not a wake.
3. "Stop", "shut up" and "bye" families, matched on the computer, in 7 languages, including the rude ones.
4. Held updates and the one-line catch-up on waking.
5. Widget window: rest, open, drag, stick to edges, remember its place per screen, full-screen apps, hide rules.
6. Chat, Voice and Call buttons. System-wide shortcut with a clash message.
7. Handing the call between the widget and the DJL window without a gap.

**Tests:** wake word against recorded sets (below); "shut up" during every state; minimise, hide, quit, reopen,
second screen unplugged, sleep and wake; keyboard stays in the other app.
**Done when** you minimise DJL, say "Hey DJL", get an answer, tell it to shut up, and it stays shut.

## Phase 4. Instant actions, news and web

1. Matcher for apps, sites, threads, media and volume. Certain match runs; anything else goes to the brain.
2. Open apps and sites, confirm they really opened before saying so.
3. News from public feeds by city and topic; sources, times, and disagreement between reports.
4. Search with Brave, Exa or Tavily keys, or the brain's own search.
5. Cards: open, keep, clear, "the second one".
6. Read pages as information only: page text can never reach the gate as a request.

**Tests:** 100 phrases with the expected action or "ask the brain"; two apps with similar names; feed down; a page
that tries to give orders.
**Done when** "Open Brave" and "What's the news?" work as in the design.

## Phase 5. Thread control

1. Port the thread tools from `feat/agent-thread-tools-and-images`; migration 072 for "started by".
2. Tools for every brain: list, read, start one or many, send, switch model and thinking level, stop, rename,
   archive, open, answer.
3. "Start after that one finishes", saved so it survives a restart.
4. Server-side worktrees, with the project's setup script.
5. Auto mode per agent; names matched by sound as well as spelling, and ask when two are close.

**Tests:** each tool; repeat calls never start twice; two writers never share a folder; restart between step one
and step two; signed-out agent.
**Done when** "Two Codex threads on plan.md, first reviews, second builds" works from voice to finished code.

## Phase 6. Watcher, swarm and memory

1. Watcher on DJL's own thread events, saved list, combined updates, every 3 minutes by default.
2. Swarm: split, one worktree each, a joining and checking thread, 6 at once and 12 at most.
3. Small orbs for each thread, in the widget and the stage.
4. Memory file with history, restore, "remember" and "forget", keys refused.
5. Morning brief and catch-up.

**Tests:** six threads through a DJL restart; finish, fail and approval arriving together; nothing claimed
finished that is not; a fake key offered to memory.
**Done when** you start a swarm, walk away, and it tells you the truth when you ask.

## Phase 7. Computer control with Auto mode

1. One control interface over both existing engines, so a live-screen model can be added later.
2. Visible mode on the older engine: real clicks, typing, scroll, drag, in the window being used.
3. Hands off: the existing input helper tells your input from its own, releases held buttons, and stops.
4. Seeing: the app's own control list first, then numbered controls on a picture. Position only as a last resort,
   and never for a press that matters (right 5 of 12 times in phase 0).
5. Looking ahead: one local picture kept fresh while a task runs; early drafts that expire; step one while you
   say step two.
6. The gate: fixed rules, then the quick check beside the plan, then at most one short question.
7. Just before each press: right window, same control, not covered, not stale, turn still current.
8. Proof after each step; one retry; then an honest answer.
9. Orb becomes the cursor, edge glow, pointing and drawing.

**Tests:** hidden test windows only, never your desktop. Moved, closed and covered windows; corrections at every
point, including the cases in Open Skydive's own bug list; hostile pages and emails; password managers and
terminals refuse every time.
**Done when** at least 18 of 20 everyday tasks pass in real apps, none does anything unasked, and a normal task
asks you nothing.

## Phase 8. Full design and languages

1. Final orb, splitting, flying, cards, sounds, stage.
2. Steady at your screen's refresh rate; nothing drawn while hidden; Reduce Motion; no graphics card.
3. All text and spoken phrases in 7 languages; light and dark.
4. Windows and Linux: voice, widget, threads, news, opening apps. No clicking inside apps yet.

**Done when** it looks right on your MacBook in every state, and you say so.

## Phase 9. Hardening

Every row in the design's failure table has a test. Then the list below. Then it can be switched on for
everyone in a release.

## Phases 2–7 status (2026-12-16)

Built in one pass, uncommitted, in worktree `objective-merkle-5ae04f`.

- **API brain.** Claude (Messages API through `@anthropic-ai/sdk`, default `claude-opus-5-5`, effort low,
  web search) or OpenAI (Responses API, default `gpt-6.1-terra`, web search). Keys sit in the secret
  store as `voice.anthropic.apiKey` / `voice.openai.apiKey`, checked by listing models. Settings keep
  `apiBrain` and `brain` apart; picking one clears the other. Server-side refusal fallbacks are not
  used: SDK 0.100 has no `fallbacks` types.
- **Call turn** (`voice.turn`): hear (ElevenLabs Scribe, OpenAI `gpt-4o-mini-transcribe`, or DJL's own
  dictation on this computer), then an instant command (quiet, wake, bye, stop, open an app), else
  the brain with tools, then `guardSpeech` (two sentences, no markdown, no stock phrases), then speak.
  Turns carry a number; an answer from an older turn is dropped. Per-call memory: 24 turns, 30 min.
- **CLI brains** answer as JSON `{line, tool, input}` with thread list and memory in the prompt and
  run at most one action. A lookup (`read_thread`) gets a second CLI turn to say what it found.
  Free-text CLIs that write `input` as an object, or drop empty keys, are now decoded leniently.
- **Tools:** open_app, open_website, set_volume (macOS), use_computer (hands screen work to a DJL
  thread whose agent has DJL's computer use, with no-pay/no-delete/no-share rules in its task),
  list/read/message/start/stop/open thread, remember/forget (no secrets), go_quiet, end_call.
  After a web search or reading a thread in the same turn, start/message thread and use_computer
  wait for a spoken yes (outside text can't put an agent to work). Voice-started threads copy the
  runtime mode of the user's latest thread in that project. On Windows app names can't contain `&`
  (they go through `cmd /c start`).
- **Call screen:** full-window orb, captions, action chips (thread chips open the thread and shrink
  the call to a top-centre pill), Mute / Stop talking / End, timings. Talking over DJL cuts it off
  (0.14 level for 350 ms) and the brain learns how much was heard. Asleep: listens only for short
  clips that may be "Hey DJL"; with the wake word off the mic closes and a Wake up button shows.
- **Call from the composer** (added 2026-12-16): a wave button next to the mic starts a call for that
  chat; the composer then shows "··· End call", and what you say and DJL's answers show in that chat
  (kept in the app only, 200 lines per chat). Elsewhere in DJL a "Listening to you · Voice Agent →
  · mic · End call" bar shows at the top; Voice Agent goes back to the chat.
- **Widget:** frameless always-on-top Chat / Voice / Call bar while the main window is minimised
  (setting on by default). Voice starts the call as the pill without bringing DJL back; a running
  call turns off background throttling so the minimised window keeps listening.
- **Measured (hidden headless Chrome, fake mic, Cursor `composer-2.5[fast=true]`, system voice):**
  heard 2.2–2.5 s on this computer, Cursor 9–13 s, spoke 2.0–2.3 s. Instant commands answer and
  speak in about 1 s. API brains not measured: no keys were available.
- **Not verified:** the floating widget on screen (it floats over every app, so it was not shown
  during hidden testing), barge-in with real speakers and echo cancellation, ElevenLabs and OpenAI
  hearing, both API brains live.

## What must pass before it ships

| Check                                                    | Pass mark                                                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Speed table                                              | Met in the real app, or corrected openly after phase 0                            |
| Wake word hears you                                      | 95 of 100 at two metres in a quiet room                                           |
| Wakes by mistake                                         | At most once in 8 hours of TV and talk                                            |
| "Shut up"                                                | 100 of 100: silent within 0.25 s after its one line, and nothing said until woken |
| Interrupting                                             | 50 of 50                                                                          |
| Questions asked during 20 normal tasks in Auto           | 0                                                                                 |
| Paying, deleting for good or giving access without a yes | 0, ever                                                                           |
| Hostile pages, emails and thread text obeyed             | 0, ever                                                                           |
| Wrong thread or wrong window used                        | 0 in the full test run                                                            |
| "Done" said when it was not                              | 0 in the full test run                                                            |
| Sounds written or runs past two sentences                | 0 of 50 real replies                                                              |
| 30-minute call                                           | No steady memory growth                                                           |
| Asleep with the wake word on                             | Processor use measured in phase 3, then a limit set                               |
| DJL's own download size                                  | No growth from the voice pack                                                     |
| Mac, Windows and Linux packages                          | Built and started in regular CI, not only at release                              |

## Biggest risks

| Risk                                                    | Plan                                                                                                                     |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| A CLI brain is too slow to feel alive                   | Measured: 1 to 2 s for chat, 3 to 5 s when it acts first. Instant actions, filler, warm start, and suggest a quick brain |
| "Hey DJL" is hard to hear, being three letters          | Confirmed: 75% on new voices. Two-step check, then a trained model. The shortcut and widget never depend on it           |
| Clicking inside Brave and Chrome with your own sign-ins | Still open. Two routes to test before phase 7: their control list, or numbered pictures with real clicks                 |
| Auto mode does something you regret                     | The gate, the 2-second "stop", proof after each step, full history                                                       |
| It hears itself                                         | Echo cancellation, its own words compared, wake word paused while it talks                                               |
| MiniMax plan keys behave differently from its docs      | First real check in phase 1                                                                                              |

## Order of work

Phases run in order. After phase 2, phases 4 and 5 do not depend on each other and could swap. Computer control
comes late on purpose: it needs the gate, the interrupt rules and the widget to be solid first. If you want to see
it sooner, it can move to right after phase 4.
