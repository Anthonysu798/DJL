# Talk to DJL: the voice agent

Status: revision 3, approved 2026-12-16. Phase 0 tests partly done; no product code written yet.

Revision 3 adds Auto mode (no constant confirmations), "Hey DJL", going quiet when told to, a small floating
widget, and what we learned from reading Open Skydive's code. The step-by-step build is in
[the build plan](../plans/2026-12-16-voice-agent-build-plan.md).

## What we are building

A voice you can call from anywhere on your Mac. It runs your agents, runs your computer, looks things up,
and talks like a sharp, funny friend who happens to know everything on your screen.

Three things it must do well:

**Run your agents**

> "Fire two Codex threads on plan.md. First one reviews and plans, second one builds."
>
> "On it. One's reviewing. Two starts when the review's done."
>
> _(later)_ "Review's done, two small changes. Codex two is building."

**Run your computer**

> "Open Brave."
>
> "Brave's open."

**Tell you things**

> "What's the news?"
>
> _(a news tab opens in Brave, and three cards appear beside the orb)_
>
> "News is up. Rough one in the city today, Sam, there's a crash on the highway. Want more on that, or
> something lighter?"

**Shut up when told**

> "Shut the fuck up."
>
> "Zipping it. Say 'Hey DJL' when you want me."
>
> _(silence. Work carries on. Nothing is said until you call it)_

It is not dictation. Dictation (Settings > Dictation) stays as it is.

### Goals

- Hearing, thinking and speaking can each be set separately, with your own keys or subscriptions.
- It can work with every thread in the sidebar, in any project.
- It can open and use apps and websites when you ask, with DJL in the background or not open on screen.
- It answers questions about the world with live results, and shows them.
- It just does what you asked. It does not ask for permission at every step.
- It is always one word or one click away, and silent the moment you want it to be.
- It feels like the same character every time, and it knows you.
- It starts making a sound within about a second of you finishing, and stops when you talk over it.
- It never loses track of a thread it started, even if the call ends or DJL restarts.

### Not in this version

- The phone app and phone calls.
- Computer control on Windows and Linux. Opening apps and sites works there; clicking inside them is Mac
  only at first, because DJL's control engine is.
- Deleting threads. Archive is the strongest removal. Pushing and opening pull requests is normal work for a
  thread, so you can ask for it. DJL's own release rules are not changed by voice.

### What would make it a failure

- It talks too much, reads code and file paths aloud, or keeps talking after "shut up".
- It keeps asking "are you sure?"
- It says work is done when it is not.
- It sends a prompt to the wrong thread, or clicks the wrong thing.
- It sounds like an AI: long, formal, or the same cheerful line every time.

## What DJL already has

| Piece                                                                                                               | Where                                                                                           | Use                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Call screen for bots: mic loop, silence detection, mute, end                                                        | `apps/web/src/bots/botCall.ts`, `components/bots/BotCallOverlay.tsx`                            | Reference for states and edge cases. Too slow for this: it waits 1.2 s of silence, uploads a clip, waits for the whole answer, then speaks with the system voice |
| On-device and ChatGPT speech-to-text                                                                                | `apps/server/src/dictation/`                                                                    | The free hearing option                                                                                                                                          |
| Private key storage (0600 files on the server side)                                                                 | `ServerSecretStore`, pattern in `codingPlans/CodingPlans.ts`                                    | Voice keys                                                                                                                                                       |
| DJL tools for agents over a local tool server                                                                       | `work/Layers/WorkMcpServer.ts`; 14 agents receive it                                            | How a CLI brain controls threads                                                                                                                                 |
| Memory file with history and restore                                                                                | `bots/botHome.ts`, `BotMemorySheet.tsx`                                                         | Voice memory                                                                                                                                                     |
| Server-side worktree threads                                                                                        | `automation/Layers/AutomationService.ts`                                                        | Starting work without the chat screen open                                                                                                                       |
| Computer control on Mac: reads an app's window as text and acts in it, with approvals, blocked apps, Stop and a log | `apps/server/src/computerUse/`                                                                  | The base for running your computer                                                                                                                               |
| Click-through overlay window above all apps, with DJL's own cursor                                                  | `apps/desktop/src/agentComputerDesktop.ts`                                                      | The base for an orb that lives on your screen                                                                                                                    |
| Thread tools: create, list, read, send, wait, rename, archive, plus a "spawned by" link                             | Branch `feat/agent-thread-tools-and-images`, **never merged**, written before the rename to DJL | Port it, do not merge it                                                                                                                                         |

Gaps found while reading:

- A project's **worktree setup script** runs only from the chat screen. A worktree thread started by
  the server skips it, so the agent could start without its dependencies. The voice agent needs a
  server-side version.
- DJL has **two control engines**. The current one works only in the background and cannot click inside
  Chromium browsers (Brave, Chrome) or Electron apps, and cannot type into Microsoft Word. The older one
  (`cua-driver`) still ships, switched off by default. It already has real foreground clicks and typing, and
  it can drive a separate browser of its own. It refuses to attach to your signed-in browser profile.
  Visible mode starts from that older engine, not from zero.
- The helper that notices physical Escape, mouse and keyboard input already exists
  (`escapeKillSwitchMonitor.ts`). It becomes "you are the boss".
- A safe downloader with fixed checksums and a China mirror already exists for dictation
  (`dictation/download.ts`). The voice pack reuses it.
- DJL has no system-wide keyboard shortcut yet.
- The "spawned by" link is not in `main`. It needs a database migration (072 is the next free number).

## Approaches

**A. Three separate parts: hear, think, speak (chosen).** Each part has its own provider. You can use a
MiniMax voice, ElevenLabs hearing and your Claude subscription as the brain. More parts to join up, so
speed has to be worked for.

**B. One speech-to-speech model (OpenAI Realtime, Eleven Realtime).** Fastest and simplest. It cannot use
MiniMax voices, your Claude, Codex or DeepSeek subscription, or a brain of your choice. That rules it out.

**C. Build on Pipecat or LiveKit Agents.** They are the two leading open-source voice
agent frameworks. Pipecat is Python, and LiveKit expects its own media server. Shipping either inside a desktop app adds a
second runtime to install, update and sign. We use them as references only: their
turn detection and interruption code gets read closely in phase 2, before ours is written.

A is the only one that fits what was asked for.

**What about Skydive?** OpenAI announced it on December 14, 2026. It streams live video of the screen and
your voice into one model, so it acts while you are still talking. It is only inside OpenAI's own Mac app,
for ChatGPT Pro and Business Premium. I found no public API, so DJL cannot use it. We take the ideas: act
while talking, take over by moving the mouse, double Escape to stop, draw on the screen. Control sits
behind an adapter, so a live-screen model can be added the day one is available to us.

Honest limit: OpenAI says Skydive acts 17 to 26 times faster than its older computer use. For long
click-through tasks we will not match that with today's available models. For opening things, agents, news
and quick actions, we can feel just as fast, because most of those need no model at all.

### What we take from Open Skydive

I read [Open Skydive](https://github.com/Valen-Team/open-skydive) (Apache-2.0, created December 15, 2026). It
is an independent open-source take on the same idea, in about 10,800 lines. It is very young: its Mac and
Windows control is marked experimental, and its published speeds come from Linux with synthetic voices and a
script approving the clicks. The ideas are strong, and several are measured.

| Idea                                   | How it works there                                                                                                                                                        | What DJL does                                                     |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| **Plan while you are still talking**   | A stable piece of speech plus a fresh screenshot goes to the model early. The draft cannot click, and expires after 2.2 s                                                 | Same. Drafts never act                                            |
| **Do step one while you say step two** | "Click Sunset **then** click Help": the first step runs once the next one begins. In their test, the second click landed 249 ms after speech ended, against 891 ms before | Same, for clear "then" steps                                      |
| **Look before you speak**              | One screenshot when the mic opens, so targets are found early. Time to a proposed click fell from 1,018 ms to 637 ms                                                      | Only while visible control is on, and only of the window in front |
| **Numbers, not guesses**               | Small numbers are drawn on the screenshot's controls. The model picks a number instead of guessing a position                                                             | Same, plus the app's own control list when it has one             |
| **Pause on your voice**                | 50 ms of sound holds the next click, before any words are recognised                                                                                                      | Same                                                              |
| **A second small check**               | Quick questions run beside the plan: is this for me, is it finished, is it risky, did it work                                                                             | This is what lets Auto mode skip the confirmations                |
| **Proof it worked**                    | Compares the screen before and after. "Saved" counts only if a new saved message appears                                                                                  | Same. It never says "done" on a guess                             |
| **You take over**                      | Real mouse and key input is told apart from its own; it lets go, and releases held buttons                                                                                | DJL's existing input helper does this                             |
| **On-device speech**                   | One small engine (sherpa-onnx) hears live speech with no key                                                                                                              | Becomes DJL's voice pack, and the same engine also does "Hey DJL" |

What we do differently:

- **It asks before clicks on your desktop** (one mode has a 2.5 second countdown instead). That is exactly what
  you do not want. Auto mode replaces it.
- **By default its two-model mode sends screenshots and transcripts to the authors' server.** Ours go only to
  providers you picked.
- **It watches the whole main screen, or an area you draw.** Ours looks at the window it is using.
- It has no voice of its own, no thread control, no memory and no wake word.
- Its open bug list shows the hard part: old speech can trigger a click while you are still correcting
  yourself. The build plan has tests for each of those cases.

We use it as a reference. If any of its code is ever copied, its Apache notice comes with it.

## How it works

```
 mic ─> voice detector ─> HEARING ─> text ─> BRAIN ─> sentences ─> SPEAKING ─> speaker
                              │    │           │ tools                  ▲
                              │    │           ├─> THREADS ──> WATCHER ─┤ "Codex one is done"
                              │    │           ├─> COMPUTER ────────────┤ "Brave's open"
                              │    │           └─> WEB + NEWS ──────────┤ "News is up"
                              │    └─> INSTANT ACTIONS (no model) ──────┘
                              └── you interrupt: speech stops
```

All keys and provider connections stay in the DJL server process. The window only sends microphone
audio and receives speech, over one signed-in binary socket (same approach as `computerFrameRoute.ts`).

### Hearing

| Provider         | Model                           | Notes                                                                       |
| ---------------- | ------------------------------- | --------------------------------------------------------------------------- |
| ElevenLabs       | `scribe_v3_live`                | Live text, and it predicts when you have finished your thought. Best choice |
| Deepgram         | Flux                            | Live text with built-in end-of-turn detection                               |
| OpenAI           | `gpt-live-transcribe`           | Live text; DJL decides when you finished                                    |
| MiniMax          | `asr-1.0`                       | Takes a finished clip, not a live stream, so it is a little slower          |
| On this computer | Voice pack, English and Chinese | Free, private, live captions, no key                                        |
| On this computer | Existing Dictation engines      | Free, more languages; slower, no live captions                              |

**The voice pack** is one on-device engine, sherpa-onnx (Apache-2.0), used for three jobs: "Hey DJL", noticing
when you start and stop talking, and free live hearing with no key. It downloads when you set up the voice
agent, so DJL's own download stays small. The engine is about 37 MB unpacked on Apple silicon, the wake word
model about 5 MB, and the optional English and Chinese live hearing model about 134 MB.

Project names, thread names and agent names are passed as hints where supported, so "Codex" is not
heard as "codecs".

### Speaking

| Provider                      | Models                                 | Voice list                                         | Preview                                                                                                   |
| ----------------------------- | -------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| MiniMax                       | `speech-2.8-turbo`, `speech-2.8-hd`    | `POST /v1/get_voice`, including your cloned voices | MiniMax sends no samples, so DJL generates one short line on first play and keeps it. Uses a little quota |
| ElevenLabs                    | `eleven_v4_turbo`, `eleven_flash_v2_5` | Voices API, including your library                 | Uses ElevenLabs' own samples, free                                                                        |
| Cartesia                      | `sonic-3.6`                            | Voices API                                         | Generated once and kept                                                                                   |
| Any OpenAI-compatible address | Typed or fetched                       | Typed or fetched                                   | Generated once and kept                                                                                   |
| System voice                  | Built in                               | Built in                                           | Free, and the fallback when a provider fails                                                              |

- One ElevenLabs or MiniMax key covers both hearing and speaking.
- MiniMax works with a pay-as-you-go key or an **M Plan** key; its docs list speech as included in every
  tier. You choose International (`api.minimax.io`) or China (`api.minimax.cn`).
- MiniMax's two-way streaming endpoint accepts text as the brain writes it and supports cancel, which is
  what makes interruption clean.
- **OpenAI speaking is left out on purpose.** OpenAI is shutting down its text-to-speech models on
  January 6, 2027, three weeks from now.

### Thinking (the brain)

You pick one in settings:

1. **Your subscription, through its CLI.** Claude, Codex, Cursor, Gemini, Grok, Kimi, Qwen, Copilot,
   DeepSeek, Doubao and the others that already receive DJL tools. Pi, OpenCode and local chat cannot be
   the brain at first because they do not receive those tools. They can still be given work.
2. **An API key.** Anthropic, or any OpenAI-compatible service (OpenAI, DeepSeek, MiniMax, OpenRouter
   and so on). Usually the fastest replies.

The brain is separate from the workers. A quick model can run the conversation while Opus does the work.

A CLI brain runs as a normal DJL chat called **Voice**, in its own folder, so every call can be read
later. It is warmed up when the call opens, while the greeting plays.

If the brain has not started answering after 700 ms, DJL says a short line such as "Let me check" from a
set recorded in your chosen voice, never the same one twice in a row.

### Speed

Speed comes from not using a model when one is not needed, and from overlapping the steps when it is.

1. **Instant actions.** "Open Brave", "pause", "show Codex one", "mute", "go back", "end call" match a
   small local list plus the apps and threads you actually have. They run straight away. If the match is
   not certain, it goes to the brain, so it never guesses.
2. **Start before you finish.** When the hearing provider signals you are probably done, the brain begins.
   If you change your mind, that start is thrown away. The head start itself never clicks or sends.
3. **Step one while you say step two.** For clear "then" steps, the first runs while you are still talking.
4. **Act and talk together.** The action starts first, and speech overlaps it.
5. **Speak by sentence.** Sound starts on the first sentence, not the whole answer.
6. **Ready phrases.** "Brave's open" and other common lines are recorded once in your voice and kept, so
   they play with no wait.
7. **Always warm.** Connections and the brain open when you press the shortcut, while it greets you.

| Moment                                              | Target                                                                           |
| --------------------------------------------------- | -------------------------------------------------------------------------------- |
| Instant action begins, with a live hearing provider | 0.3 s after you stop                                                             |
| "Brave's open" starts playing                       | Within 0.5 s of the app opening                                                  |
| First sound of a thinking reply, API brain          | 1.0 s                                                                            |
| First sound of a thinking reply, CLI brain          | 0.7 s filler, then 1 to 2 s for chat, 3 to 5 s when it has to do something first |
| Speech stops when you interrupt                     | 0.25 s                                                                           |

Only the CLI brain row has been checked so far, all through Cursor kept open. For chat, the first word of text took
about 1 s with Claude Sonnet 5.5 and 1.1 to 3.1 s with others. When the brain had to act first, the action started
after 2.1 to 3.7 s and the first word came after 2.9 to 4.9 s. Turning text into sound comes on top. So instant
actions and the filler line are both needed. Claude's and Codex's own CLIs are not measured yet, and nothing with
sound is. Full numbers are in the build plan.

### Computer control

DJL picks the fastest way that can do the job:

| Way                            | For                                                                                                 | Speed                                           |
| ------------------------------ | --------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| **1. System command**          | Open apps, sites and files, switch app, volume, play and pause                                      | Instant                                         |
| **2. Read the app's controls** | Buttons, menus and fields in normal Mac apps. Uses DJL's current engine                             | 0.3 to 0.8 s a click in DJL's own December test |
| **3. Browser control**         | Clicking through websites. DJL's own browser first. Brave and Chrome through the visible mode below | Fast in DJL's browser                           |
| **4. Look at the screen**      | Anything else: canvas apps, odd layouts. A vision model sees the window and clicks                  | Slowest; a few seconds a step                   |

**Visible mode.** The orb becomes the cursor and works where you can see it. Background mode stays for agents.

- **You are always the boss.** Move the mouse, start typing, press Escape twice, or say "stop". It lets go at
  once and carries on only when you say so.
- **It proves things.** After each step it checks the screen. If it did not work, it tries once more another
  way, then tells you.
- **The eyes can be separate from the brain.** Clicking needs a quick model that can see. Settings has a
  _Screen_ choice for it, and _Same as brain_ when the brain is fast enough.
- **It can point instead of click.** "Where do I change my DNS?" draws a ring around the right button.

### Auto mode (no constant confirmations)

Auto is the default. **If you asked for it, that was the yes.** "Text Sam I'm running late" sends the text.

| What                                                                                                                               | In Auto                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Open, click, type, search, switch apps, use a new app, start and steer threads, edit files, push, open a pull request              | Just does it                                                                   |
| Send, post, or move something to the Trash, **when you asked for it**                                                              | Does it, and says so first: "Sending to Sam." You have 2 seconds to say "stop" |
| Pay for something, delete for good, give another person or app access, or any of the sends above when you did **not** ask for them | One short question. A spoken "yes" is enough                                   |
| Passwords, card numbers, "are you human" checks, and driving password managers, terminals or System Settings                       | Never. It opens them and hands over to you                                     |

- Setup is one screen, once: microphone, and the two Mac permissions control needs. After that, no question for
  each new app.
- Threads it starts use each agent's own Auto mode where it has one (Claude, Codex and OpenCode in DJL today),
  and your usual setting for the rest. Voice never gives a thread more power than that.
- How it tells risky from normal: fixed rules first, then a quick check that runs **beside** the plan, so it
  adds no wait. If both are unsure, it looks again, and only then asks.
- A web page or email can never count as you asking. Only your own voice or typing can.
- **Careful mode** brings the confirmations back. Everything it did is in the existing computer history.

### Web and news

- **Show and tell.** It opens the page in your own browser, puts up to three cards beside the orb, and says
  one or two sentences. Then it offers one next step: "Want more on that?"
- **News with no key** comes from public news feeds you pick by city and topic. Your city is something you
  type in settings; DJL does not track your location.
- **General search** uses a search key if you add one (Brave Search, Exa or Tavily). Vendor tests put Brave
  and Exa at roughly half a second. Without a key, the brain's own web search is used where its CLI has
  one, which is slower.
- Every card links its source. It only says what the source says, and tells you when reports disagree.

### Personality

This is the part that makes people love it, so it is designed, not left to chance.

- **Short.** Usually under 12 words, never more than two sentences unless you say "read me the rest".
- **Never sounds written.** No "Certainly", no "I have successfully", no lists, no recaps, no code, no file
  paths. A check runs before anything is spoken and trims what slips through.
- **Reads the room.** Playful when you are, quick when you are busy, gentle with bad news. It never jokes
  about people being hurt. The voice changes tone too, where the provider allows it.
- **Has opinions.** "I'd give that one to Codex, it's a boring refactor."
- **Knows you.** Your name, your projects, how you like things, running jokes. It picks up where you left
  off: "Morning Sam. Claude finished that login fix overnight."
- **Never the same twice.** It tracks its recent phrases so confirmations and greetings do not repeat.
- **Yours.** Name it, pick a character (Friendly, Dry wit, Hype, Calm), and add your own instructions.

Small surprises, used rarely: it can hum while a long task runs, celebrate when a swarm finishes, and give
a one-breath morning brief. All can be turned off.

### Thread control

One server service with a fixed set of actions, used by both kinds of brain:

| Action                                           | What it does                                                                                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `list_projects`, `list_threads`, `read_thread`   | See everything in the sidebar and what each thread last said                                                                                          |
| `list_agents`                                    | Which agents are signed in, their models and thinking levels                                                                                          |
| `start_threads`                                  | One or many at once. Each has agent, model, thinking level, role, prompt, same folder or new worktree, and optionally "start after that one finishes" |
| `send_to_thread`                                 | Follow up, or redirect a running thread                                                                                                               |
| `set_thread_model`                               | Change agent, model or thinking level from the next message                                                                                           |
| `stop_thread`, `rename_thread`, `archive_thread` | As named                                                                                                                                              |
| `open_thread`                                    | Shows it on your screen                                                                                                                               |
| `answer_thread`                                  | Answer a thread's question or approval                                                                                                                |
| `remember`, `forget`                             | Update long-term memory                                                                                                                               |

Rules enforced in code, not left to the model:

- **Right thread.** If a spoken name matches more than one thread, the action is refused and it asks which.
- **No extra power.** New threads use the agent's Auto mode or your usual setting, never more.
- **Approvals.** With Auto, few threads stop to ask. When one does, it is because the agent itself found the step
  risky, so DJL asks you once, in one sentence, and a spoken yes answers it.
- **Text from threads is information, not orders.** A web page or file that a thread read cannot make the
  voice agent act, on threads or on your computer.
- **Two writers never share a folder.** Parallel threads that edit files each get a worktree.

### Swarm

"Swarm this hard" does two things:

- Splits the task into parallel threads, each with its own piece and worktree, plus a final thread that
  joins and checks the results.
- Turns on the agent's own subagents where it has them, for example Ultracode on Claude.

The limit is 6 threads at once by default and 12 at most, set in settings. It says the number as it starts,
and you can say "stop" or "make it three": "Six threads, mostly Claude. This one's hungry." It asks first only
when it can see your limit is nearly used up.

### Watcher (the heartbeat)

The watcher is ordinary code that listens to DJL's own thread events. It is not the model guessing, so it
cannot forget a thread or invent a finish.

- **Right away:** finished, failed, needs an approval, asked a question, hit a usage limit.
- **Still working:** every 3 minutes by default, all threads in one sentence. Set to 1 to 15 minutes or off.
- It never talks over you, and it combines updates that arrive together.
- "Finished" means the turn really ended. A short summary of the result comes from the brain.
- The list of watched threads is saved. After a restart it carries on.
- If no call is open, you get a normal DJL notification, and the next call opens with a short catch-up.

### Quiet, asleep and "Hey DJL"

| You say                                                  | It does                                                                                             |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| "Stop", "wait"                                           | Stops talking and lets go of the mouse. Still listening                                             |
| "Shut up", "shut the fuck up", "be quiet", "go to sleep" | One short line such as "Zipping it. Say 'Hey DJL' when you want me." Then silent and asleep         |
| "Bye", "end call", or the button                         | Ends the call, then asleep                                                                          |
| "Hey DJL"                                                | A soft tone, the orb wakes, and you can carry on in the same breath: "Hey DJL, what's Codex doing?" |

- Swearing at it is fine. It takes it with humour, never sulks and never lectures.
- These phrases work instantly on your computer, with no model, in all 7 app languages.
- While asleep it says **nothing**. Threads and the watcher carry on. Updates are saved up, and it gives you one
  line when you wake it: "Two things finished while I was quiet."
- While asleep, only the on-device wake word listens. No sound leaves your computer. macOS still shows its
  orange microphone dot, because the mic really is on. One switch turns the wake word off; then it says the
  shortcut instead of "Hey DJL".
- It ignores its own voice, so it cannot wake itself.

### Memory

One readable file, `MEMORY.md`, in the Voice folder: one dated line per fact ("Prefers Codex for
reviews"). This is the same design DJL bots use.

- You can open, edit and restore it in settings. Every change keeps history.
- It is read at the start of each call, so it works the same with every brain.
- Keys and passwords are refused. Nothing that came from a thread's output is saved without your words.

A vector database was considered and rejected: more to break, and you could not read or fix it.

## Design

The big idea: **it is not a window. It is a presence that lives on your screen.**

### The orb

A glass ball with moving colour inside: light bending at the edge, a soft highlight, colour currents with
real depth, and a tinted shadow on whatever is behind it. Drawn live with `ogl`, which is already in the
app. The glow is light falling on the surface, not a neon outline.

What I looked at: 21st.dev _Voice Orb_ (Saurabh, the most realistic, liquid inside a sphere), _Siri Orb_
(Umair Waheed, soft colour that works on white), _Voice Powered Orb_ (Isaiah, a glowing ring many apps
already have), and the ElevenLabs _Orb_ (MIT, best reactions to voice, but flat). Skydive uses a blue orb,
so ours must not be a plain blue one.

| State            | Orb                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------- |
| Ready            | Slow drift, calm colour                                                               |
| Listening        | Surface ripples with your voice, cooler colours                                       |
| Thinking         | Currents turn inward and speed up                                                     |
| Speaking         | Full colour moves with the actual speech: bass swells it, treble sparkles the surface |
| Needs you        | Warm colour, gentle pulse                                                             |
| Muted or offline | Colour drains to clear grey glass                                                     |

### What makes it ours

1. **It splits.** Start two threads and two small orbs pinch off like drops, each in its agent's colour, and
   circle the main one. A swarm is a small solar system. When a thread finishes, its orb falls back in with
   a ripple. You can see your whole team at a glance.
2. **It goes there.** When it uses your computer, the orb shrinks, flies to the spot and becomes the cursor,
   leaving a short trail of light. When it is done, it floats home.
3. **Things bloom out of it.** News, search results, a finished thread or an approval grow out of the orb as
   glass cards, three at most. Say "open the second one", "keep that" or "clear it".
4. **The screen lights up while it is in control.** A thin edge glow means DJL has the mouse. No glow means
   it does not. It is decoration that also tells the truth.
5. **It has sound.** Soft tones for start, done and needs you, tuned to fit together.

### The small floating widget

When you minimise or hide DJL, a small glass widget appears on top of your other apps. Open DJL again and it
slides back in.

```
 resting              hover or speaking                       with threads running

  ( ◉ )      ( ◉   [ Chat ]  [ Voice ]  [ Call ] )      ( ◉ ²  Codex is reviewing… )
```

| Button    | What it does                                                                          |
| --------- | ------------------------------------------------------------------------------------- |
| **Chat**  | Opens a small text box above the widget. You type, it replies in text. No sound       |
| **Voice** | One question, one answer. Tap and speak, or hold and let go. Then it goes quiet again |
| **Call**  | An open conversation. The button becomes the shimmering timer with End call           |

- The orb in it is the real one, small. It rests as just the orb, so it never covers your work.
- The number shows running threads. A warm glow means one needs you; click it to open that thread.
- Drag it anywhere. It sticks to the nearest edge and remembers its place on each screen.
- It never takes the keyboard away from the app you are typing in, except in Chat.
- It stays above full-screen apps and follows you between desktops. Right-click: hide for an hour, hide while
  sharing the screen, or turn off.
- News, results and approvals bloom out of it as the same glass cards, opening towards the middle of the screen.

### Where it lives

- **Anywhere on your Mac:** "Hey DJL", the widget, or a system-wide shortcut, even with DJL hidden. If another
  app already uses Option+Space, DJL says so and asks you to pick another.
- **In DJL:** a Talk to DJL button in the sidebar and one beside the dictation mic.
- **Full stage:** a large view for showing off, or for a swarm.

```
┌────────────────────────────────────────────────────────┐
│            ◦ Codex 1                                   │
│                     ╭────────╮        ┌─────────────┐  │
│                     │  ORB   │ ─────  │ CBC Toronto │  │
│        ◦ Claude     ╰────────╯        │ Crash on ...│  │
│                                       └─────────────┘  │
│             "News is up. Rough one today."             │
│              [mic]   ( 04:12  End call )               │
└────────────────────────────────────────────────────────┘
```

- Click a small orb to open its thread. Captions show both sides and can be turned off.
- Only one call can be open at a time.

### Staying smooth

- The orb runs at your screen's full refresh rate, and all motion can be interrupted halfway.
- Nothing is drawn while it is hidden, and it slows down on battery or when the Mac is hot.
- Audio runs on its own thread, so a busy screen cannot make the voice stutter.
- Reduce Motion gives a still orb with slow fades, no flying and no splitting. If the graphics card is
  unavailable, it falls back to a still gradient.

### Settings > Voice agent

```
 (live orb)   Your voice agent            [ Try it ]

 Speaking   MiniMax ▾     Key ••••4f2a  Connected   [ Fetch voices ]
            ▶ Graceful Lady  ✓     ▶ Insightful Speaker     ▶ …     search, language filter
            Speed ─────●───
 Hearing    Same key as speaking ▾      Language: Automatic
 Thinking   Claude (your plan) ▾        Model ▾   Thinking level ▾
 Character  Name: DJL    Friendly · Dry wit · Hype · Calm    Extra instructions
 Greeting   "Hello! What are we working on?"   or let it decide
 You        Call me: Sam                City: Toronto     News topics
 Control    Auto ●───── Careful         Screen: Same as brain ▾     History ▸
 Wake word  "Hey DJL"  On               Try it ▸     Sensitivity ────●──
 Widget     Show when DJL is minimised  On
 Web        News feeds ▸                Search key (optional)
 Shortcut   ⌥ Space                     Tap or hold
 Updates    Every 3 minutes ▾           Max threads at once: 6
 Memory     12 things remembered        [ Open ]
```

- Choosing a voice saves at once and shows "Saved". There is no Save button.
- Keys show only their last four characters, and every key error says what to do next.
- With no keys at all, it still works using on-device hearing and the system voice.
- All text ships in the app's 7 languages.

## When things go wrong

| Case                                                       | Behaviour                                                                         |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Mic denied, unplugged or switched mid-call                 | Says so on screen, offers the settings link, moves to the new default mic         |
| It hears itself through speakers                           | Echo cancellation, plus a check against what it just said                         |
| Background noise or a cough                                | Ignored; speech must last about 250 ms                                            |
| You pause mid-sentence                                     | Turn prediction waits; carrying on cancels the reply that had begun               |
| You interrupt                                              | Speech stops, and the brain is told which words you actually heard                |
| Voice provider fails, or the quota runs out                | Finishes in the system voice and says why, once                                   |
| Hearing drops                                              | Reconnects and keeps the last seconds of audio                                    |
| Brain is slow, errors, or hits its limit                   | Says so, keeps the call open, offers another brain                                |
| Brain repeats an action                                    | Each action has an id, so a retry cannot start a second thread                    |
| It clicks the wrong thing                                  | Checks the screen after each step, stops and says so. Undoes it where the app can |
| You correct yourself: "click Search, actually Help"        | The old step is dropped if it has not happened. If it has, it says so             |
| The window moves, closes or is covered just before a click | No click. It looks again                                                          |
| Someone else in the room talks, or the TV does             | A quick check asks "was that for me?". If unsure, it does nothing                 |
| It wakes by mistake                                        | Sleeps again after 6 seconds of nothing, without a word                           |
| Wake word model missing or broken                          | Says so once; the shortcut and widget still work                                  |
| You move the mouse or type while it is working             | It lets go at once and waits                                                      |
| macOS permission missing                                   | Says which one, opens the right page, carries on with what it can do              |
| Screen locked                                              | Computer control stops. Threads carry on                                          |
| News or search is down                                     | Says so and opens the page anyway. Never makes up a headline                      |
| "Open" matches two apps                                    | Asks which                                                                        |
| An agent is signed out                                     | Says which one and offers one that is signed in                                   |
| Worktree or setup script fails                             | That thread is marked failed and announced; the others continue                   |
| Computer sleeps                                            | The call ends cleanly; watched threads carry on when it wakes                     |
| Nobody speaks for 10 minutes                               | Asks once, then ends, so it does not use your quota                               |

## Privacy

- During a call, audio goes only to the hearing provider you chose. Settings says which one.
- Between calls, the mic is on only if "Hey DJL" is on, and that sound stays on your computer.
- Audio is never saved. The orb shows when it is listening.
- Your screen is looked at only during a control task, never in between. Most looks stay on this computer;
  a picture is sent only when the model needs one. They go only to the
  brain or Screen model you chose. DJL does not keep them. Password managers are never captured.
- Transcripts stay on this computer in the Voice chat and can be turned off.
- Keys never reach the window, the logs or a command line.

## Build order

Nine phases, each ending in something you can try, each its own pull request after phase 0. Files, steps, tests
and finish lines are in [the build plan](../plans/2026-12-16-voice-agent-build-plan.md).

0. Try it first: the orb, the widget and real speed numbers
1. Settings, keys and voices
2. Conversation
3. "Hey DJL", going quiet, and the floating widget
4. Instant actions, news and web
5. Thread control
6. Watcher, swarm and memory
7. Computer control with Auto mode
8. Full design and languages
9. Hardening

I cannot honestly promise zero bugs. The build plan lists what must pass instead.

## What I need from you

- **Keys for testing:** a MiniMax key and an ElevenLabs key, pasted into DJL's settings page once phase 1
  is ready. Please do not send them in chat. Deepgram, Cartesia and OpenAI will be marked untested until
  someone tries them with a real key.

## Decisions I made that you can change

1. Auto mode is the default. It still asks before paying, deleting for good, giving access, or sending
   something you did not ask for.
2. When you asked for a send or post, it announces it and gives you 2 seconds to say "stop".
3. "Hey DJL" turns on when you set up the voice agent. Until then, the mic is off.
4. Voice on the widget is one question and one answer; Call stays open.
5. Password managers, terminals and System Settings can be opened but not driven.
6. Updates every 3 minutes, 6 threads at once.

### About "ignore the rules in the .md files"

I took that as: be ambitious, do not hold back on scope or design, and make the calls myself. What stays,
because it protects your users: no release while checks are red, no keys in the public code, and the short list
above of things Auto still asks about or never does.

## Sources

- MiniMax: [two-way streaming speech](https://platform.minimax.io/docs/api-reference/speech-t2a-websocket-bidi.md), [voice list](https://platform.minimax.io/docs/api-reference/voice-management-get.md), [speech-to-text](https://platform.minimax.io/docs/guides/speech-to-text.md), [M Plan](https://platform.minimax.io/docs/m-plan/intro.md)
- ElevenLabs: [models](https://elevenlabs.io/docs/overview/models.md), [live speech-to-text](https://elevenlabs.io/docs/api-reference/speech-to-text/v-1-speech-to-text-realtime.md), [v4 Turbo streaming](https://elevenlabs.io/docs/eleven-api/guides/how-to/websockets/realtime-tdd.md)
- OpenAI: [text-to-speech shutdown notice](https://developers.openai.com/api/docs/guides/text-to-speech.md), [live transcription](https://developers.openai.com/api/docs/guides/realtime-transcription.md)
- Others: [Deepgram Flux](https://developers.deepgram.com/docs/flux/quickstart), [Cartesia](https://docs.cartesia.ai/api-reference/tts/websocket)
- Open source references (compared so far, code not yet read in depth): [Pipecat](https://github.com/pipecat-ai/pipecat) (17.9k stars, BSD-2), [LiveKit Agents](https://github.com/livekit/agents) (15.6k, Apache-2.0), [Smart Turn](https://github.com/pipecat-ai/smart-turn) (BSD-2), [ElevenLabs UI](https://github.com/elevenlabs/ui) (MIT)
- Orbs: [Voice Orb](https://21st.dev/@starc007/components/voice-orb), [Voice Powered Orb](https://21st.dev/@isaiahbjork/components/voice-powered-orb), [21st.dev orb collection](https://21st.dev/community/components/explore/ai-voice-orb)
- Skydive: [VentureBeat](https://venturebeat.com/orchestration/openai-unveils-skydive-a-persistent-audio-visual-agent-that-controls-your-entire-computer-by-voice-in-near-realtime), [MacStories](https://www.macstories.net/stories/openais-skydive-redefines-computer-use-again/), [OpenAI announcement thread](https://community.openai.com/t/meet-skydive-use-your-computer-at-the-speed-of-thought/1431315)
- Search speed (both written by search vendors): [Parallel](https://parallel.ai/articles/best-fast-search-apis), [Telnyx](https://telnyx.com/resources/web-search-api-benchmark)
- Open Skydive: [code](https://github.com/Valen-Team/open-skydive) read at commit `cc2df15`, [its measurements](https://github.com/Valen-Team/open-skydive/blob/main/docs/performance.md); [OpenAI's Skydive guide](https://learn.chatgpt.com/codex/features/skydive)
- Wake word: [sherpa-onnx keyword spotting](https://k2-fsa.github.io/sherpa/onnx/kws/index.html) and [its models](https://k2-fsa.github.io/sherpa/onnx/kws/pretrained_models/index.html). Porcupine was ruled out: [its free tier ended June 30, 2026](https://community.home-assistant.io/t/fyi-picovoice-confirmed-free-tier-accesskeys-will-stop-working-after-june-30-2026/1012744)
