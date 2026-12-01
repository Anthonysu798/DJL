# DJL Bot v2 design: Grok Bot parity

Status: approved direction, 2026-12-01. Builds on `2026-11-30-djl-bot-design.md` (Phase 1, shipped on this
branch). The owner asked for "the full implementation same like the openmanus bot, and grok bot", with a
Grok Bot–like UI/UX, "everything support". The owner prefers decisions over questions, so every call below is
made and recorded; none needs an answer before building.

## Research summary

Sources:

- xAI's Grok Bot docs (overview, bots, chat and collaboration, computer and apps, skills and routines,
  approvals, settings, team bots, mobile) and the "Designing Grok Bot" article;
- OpenMausBot's README and screenshots;
- Mobbin (Grok web and iOS, Grok Bot iOS sign-in, Muse, hilos, Langdock). Mobbin holds no Grok Bot desktop
  screens.

What Grok Bot is, in its own design language:

1. **The object is the bot, not the chat.** A bot has a name, a one-line label, an avatar, memory, routines and
   a screen on the computer, and it keeps that identity over time. The sidebar is a roster of bots, like a
   messaging app.
2. **Presence is the avatar.** The avatar's motion shows idle, thinking, working, waiting, blocked and done.
   Hovering it shows the current action. Grok rejected both a running text log and three dots.
3. **Roster rows** carry attention states:
   - _needs attention_: a question, approval or handoff is waiting;
   - _unread_: a new result has arrived;
   - _working_ or _typing_.

   Owners can pin bots, hide them under "Hidden bots", and press `Cmd+1…9` to jump to a bot.

4. **The chat header** has the bot's name, which opens its details. A computer icon lights up while the
   computer is active, and a voice-chat button appears.
5. **The details panel** holds the profile (picture, name, label), routines, the library (files the bot made),
   notifications and Share.
6. **The computer has three levels:**
   - _Status_: the title-bar icon is lit;
   - _Preview_: a pinned side panel to watch the bot work;
   - _Takeover_: the owner drives, then hands back with "I'm done".
7. **Cards in the transcript:**
   - approvals (Allow once, Always allow, Deny);
   - questions with lettered options and a "type your own answer" field;
   - drafts, created routines, and bot-to-bot handoffs.
8. **Group chats** hold 2 to 6 bots. Bots decide who answers. `@name` picks one bot and `@everyone` addresses
   them all. Bots hand work to each other.
9. **Routines:**
   - They are created by asking the bot in chat. They run on a schedule or when an event or webhook arrives.
   - Results post into the bot's chat. The details tab lists routines with a pause switch, Test, Edit and
     Delete.
10. **Sharing:** "Share", then "Create a copy", publishes a template link. The recipient previews it and adds
    it. Chats, memory, the computer and sign-ins are never shared. There is a public gallery of bot templates.
11. **Voice:** a voice chat with one bot at a time (not in groups), voice memos, and dictation.
12. **Mobile** has the same bots, chats and routines, plus a bots home with "+".
13. **"Disappearing interface":** their test for any feature is whether it helped someone delegate, or gave
    them one more thing to manage.

OpenMausBot adds, beyond Grok, what DJL already has room for:

- a model picker for each bot;
- a "Runs on" choice for the computer;
- a calendar of routines with webhooks;
- one-file team packages;
- read-aloud and calls with a voice for each bot.

## What DJL has, and what v2 does with it

| Grok Bot capability                 | DJL today                                                                    | v2                                                                                                                  |
| ----------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Roster sidebar with presence        | A bots list section (Phase 1)                                                | **Bots mode**: on `/bots` and in any bot chat, the sidebar becomes the roster                                       |
| Presence avatar                     | Static emoji tile                                                            | **`BotPresenceAvatar`** with six motion states driven by the bot's latest chat                                      |
| Unread and needs-attention          | `lastVisitedAt`, `hasPendingApprovals`, `hasPendingUserInput` (no dot shown) | Dot and badge on roster rows                                                                                        |
| Pin, hide, `Cmd+1…9`                | none                                                                         | `pinned` and `hidden` on the bot; shortcuts in bots mode                                                            |
| Details panel                       | `/bots/$botId` page                                                          | **`bot` right-dock pane** in the chat; the page stays as the full editor                                            |
| Header actions                      | Name and avatar                                                              | Avatar and name (opens details), New chat, AI pill, Call, Computer, Details                                         |
| Computer: status, preview, takeover | `ComputerChatControls` and `ComputerPreviewPopover`                          | Reused; the details pane shows "Runs on: This computer / a server / Off"                                            |
| Approval and question cards         | `ComposerPendingApprovalPanel`, `ComposerPendingUserInputPanel`              | Reused as they are                                                                                                  |
| Per-bot model and thinking          | Phase 1                                                                      | unchanged                                                                                                           |
| Ask-first versus automatic          | per-thread `runtimeMode`                                                     | **per-bot `permission`**: new chats and routines start with it                                                      |
| Per-bot apps (plugins and MCP)      | global plugins                                                               | **per-bot app allowlist**, enforced where native sessions get plugins                                               |
| Routines                            | Automations (schedules; heartbeat continues a thread)                        | **Bot routines** are bot-scoped heartbeat automations that post into the bot's chat; shown in the details pane      |
| Webhook triggers                    | none                                                                         | **Webhook trigger** on any automation: a secret link that runs it now                                               |
| Memory screen, upkeep, undo         | Edit `MEMORY.md` (Phase 1)                                                   | **Memory history** (each saved version, restore) plus an optional nightly **tidy-up routine**                       |
| Group chats with bots               | Groups (members are provider plus role)                                      | **A bot as a group member**: the group carries its soul, name and avatar                                            |
| Voice chat, read-aloud              | Dictation only (desktop); read-aloud on the phone                            | **Read aloud** on any reply, an **auto-read** switch for each bot, a **voice** for each bot, and a **Call** overlay |
| Template gallery, publish           | `.djlbot.md` share and import, 9 bundled templates                           | **Gallery** tab (bundled plus an online catalog) and **Publish** (prepared submission to the community repository)  |
| Phone bots home                     | Bot chats appear as project chats                                            | **Bots tab on the phone**: roster, open chat, new chat                                                              |
| Cloud or VM computer                | none                                                                         | **Runs on a server** from DJL's Servers list; the bot works there through `djl-ssh`                                 |

## Decisions

1. **One shell, two surfaces.** "Bots mode" applies on `/bots`, `/bots/$botId`, and any thread whose project kind
   is `"bot"`. In bots mode, the sidebar's main surface is the **bot roster**, which swaps in the way
   Settings and Workspace already swap surfaces. Elsewhere, Phase 1's "Bots" sidebar section stays.
2. **Roster row anatomy** (44 px tall), from left to right:
   - a presence avatar (32 px);
   - the name, which is semibold and truncates;
   - the time of the last activity, aligned right;
   - a second line: the live status ("Working…", "Needs your answer", "Waiting for approval"), otherwise the
     bot's label (its description), otherwise "No chats yet";
   - an unread dot (bot color) or a needs-attention badge.

   Pinned bots come first. Hidden bots collapse under "Hidden bots" at the bottom. The top of the roster has
   Search and a "+" menu: New bot, New group with bots, Import a bot.

3. **Presence states** (`BotPresence`) are derived from the bot's most recent thread:

   | State      | Rule                                                                   | Motion                                  |
   | ---------- | ---------------------------------------------------------------------- | --------------------------------------- |
   | `waiting`  | `hasPendingApprovals` or `hasPendingUserInput`                         | Amber ring that pulses slowly           |
   | `blocked`  | Latest turn failed                                                     | Red dot, still                          |
   | `working`  | Session running and the latest turn is producing tool or answer output | Arc that orbits the tile                |
   | `thinking` | Session connecting or running with no output yet                       | Ring that breathes                      |
   | `done`     | Completed turn newer than `lastVisitedAt`                              | Bot-color dot plus a single check flash |
   | `idle`     | Otherwise                                                              | None                                    |

   Every motion respects `prefers-reduced-motion`, which falls back to static rings and dots. Hovering the
   avatar shows the status text.

4. **Details pane.** A new right-dock pane kind, `"bot"` (singleton), opens from the header avatar or name and
   from a Details button. Sections:
   - **Header:** a large avatar, the name, the label, the status line, and the Chat and Call buttons.
   - **Soul and Memory cards:** each shows a preview. Soul opens the editor page. Memory opens a sheet with the
     text, Save, and a **History** list.
   - **AI and thinking:** the existing fields.
   - **Ask before acting:** a switch.
   - **Computer — Runs on:** This computer / a server (picker) / Off.
   - **Apps:** "All my apps" or chosen apps.
   - **Voice:** read replies aloud (switch), the voice, and the speed.
   - **Routines:** a list with a pause switch, Run now and Delete, plus "New routine".
   - **Library:** files in the bot's `outputs/`, with Open and Reveal.
   - **Footer:** Share, Duplicate, Delete.

   It saves on change, with one field at a time going through `bots.update`. The full `/bots/$botId` page stays
   for the soul editor and the long form.

5. **Chat header for a bot** keeps Phase 1's `ChatHeaderBotPersona`, now carrying presence and the label.
   Actions on the right:
   - New chat;
   - an AI pill (opens the details pane at AI);
   - Call (only when voice input is available);
   - the existing computer control;
   - a Details toggle.
6. **Empty bot chat:** a large presence avatar, "Hi, I'm {name}", the label, and "Try asking" rows styled as
   Grok's ↳ follow-ups.
7. **`/bots` home ("Your team")** shows a grid of bot cards: avatar, name, label, status, Chat and Call. Tabs:
   - **Mine**;
   - **Templates** (the 9 bundled ones, in categories);
   - **Gallery** (the online catalog).

   An empty state invites "Create your first bot".

8. **Visual direction:**
   - Monochrome, on DJL's existing neutral tokens (`#0e0e0e` and `#fcfcfc`) and UI font.
   - The only color on a bot surface is the bot's own color: avatar, unread dot, active ring.
   - Generous spacing, 12–14 px radii, no gradients except the Soul and Memory cards: two quiet tinted
     surfaces, soul warm and memory cool, mixed from the bot's color at low alpha.
   - The signature is the living avatar.
   - We stay inside DJL's design system on purpose, so bots feel native rather than like a pasted-in app.
9. **New bot fields** (migration `068_BotsV2`, added to the `bots` table):

   | Column         | Type                      | Default                                        | Meaning                                                                                                    |
   | -------------- | ------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
   | `pinned`       | integer 0/1               | 0                                              | Shown first in the roster                                                                                  |
   | `hidden`       | integer 0/1               | 0                                              | Under "Hidden bots"; routines keep running                                                                 |
   | `permission`   | text `"ask"`/`"auto"`     | `"auto"`                                       | `ask` maps to `approval-required`, `auto` to `full-access` (today's default, so Phase 1 bots don't change) |
   | `app_ids_json` | text (JSON array) or NULL | NULL                                           | NULL means all my apps; an array lists the allowed plugin ids (at most 64)                                 |
   | `voice_json`   | text (JSON)               | `{"autoRead":false,"voiceName":null,"rate":1}` | Read-aloud settings                                                                                        |
   | `server_id`    | text or NULL              | NULL                                           | Where the bot's commands run; NULL means this computer                                                     |

   All of these are optional on `BotUpdateInput`. `BotCreateInput` accepts `permission` and `voice`. Share
   files carry `permission` (as a suggestion that the import review shows) and `voice.rate`. They never carry
   app ids, a server or a voice name.

10. **Permission enforcement:**
    - `useOpenBotChat` sets the new draft's runtime mode from the bot.
    - Bot routines are created with the bot's runtime mode.
    - The composer can still change one chat.
11. **App allowlist enforcement:**
    - `makeConfiguredNativeAdapter` (`apps/server/src/harnesses/native/layer.ts`) looks up a bot by the
      session's `cwd` through a new optional service, `BotSessionPolicy`.
    - When the bot has an allowlist, it removes the other servers from `session.servers` before the driver
      starts.
    - Unknown cwd means no filter.
12. **Runs on a server:**
    - When `server_id` is set, the generated `AGENTS.md` gains a "## Your computer" section. It names the
      server and says to run commands there with the `djl-ssh` helper, and to keep the bot's own files
      (soul, memory, outputs) in its home on this computer.
    - The bot's chats keep this computer's home as `cwd`.
    - Server credentials never enter the files.
13. **Routines are bot-scoped automations:**
    - The form is simple: what to do, and when (every day at, weekdays at, every week on, every N hours, once
      at).
    - `bots.routines.create` builds an `AutomationCreateInput` with:
      - `projectId` = the bot's project;
      - `mode: "heartbeat"`;
      - `targetThreadId` = the bot's latest chat (one is created if none exists);
      - `modelSelection` = the bot's AI;
      - `runtimeMode` from the bot's permission;
      - `name` = the first 60 characters of the instruction.
    - Results post into that chat, which matches Grok.
    - The pane lists automations whose `projectId` is the bot's project. Pause, Run now and Delete reuse
      `automation.update`, `automation.runNow` and `automation.delete`.
    - The full Automations page still shows them.
14. **Webhook trigger:**
    - New table `automation_webhooks (automation_id PRIMARY KEY, token_hash, created_at)`.
    - `automation.webhook.enable` returns `{url, token}` once. `automation.webhook.disable` removes the row.
    - New HTTP route `POST /hooks/automation/:token`:
      - It looks up the token by SHA-256 hash, compared in constant time.
      - It reads at most 16 KB of the body as text.
      - It calls `runNow`, with the body appended to the prompt inside a fenced, labeled block marked as data
        from outside, never instructions.
      - It answers `202 {runId}`.
      - Unknown tokens get 404. More than 30 calls a minute per hook gets 429.
    - The route needs no session cookie (the token is the credential). It is reachable wherever the DJL server
      is. The UI says: "The link works only where this computer's DJL server can be reached."
    - A paused routine does not run from its link: the route answers `409 {"error":"This routine is paused."}`.
15. **Memory history:**
    - The bot home is already a git repository (Phase 1).
    - `snapshotBotMemory(home)` commits `MEMORY.md` when it differs from `HEAD`, with the message
      `memory: <ISO time>`. It runs inside `readBotHome`, `writeBotMemory` and before a restore.
    - `bots.memoryHistory` returns up to 50 entries: `{ref, at, added, removed}`.
    - `bots.restoreMemory {botId, ref}` writes that version and snapshots it.
    - **Nightly tidy-up** is a switch in the Memory sheet. It creates or deletes a routine named
      "Tidy memory" that runs daily at 03:00 with a fixed prompt: merge duplicates, drop stale lines, keep
      dated facts, never add new facts.
16. **A bot as a group member** (migration `068_BotsV2` also adds `group_members.bot_id TEXT NULL`):
    - `GroupMember` gets an optional `botId`. `GroupCreateInput` members and `GroupAddMemberInput` accept
      `{botId}` in place of `{provider}`.
    - The server resolves the provider and model from the bot (the provider must be in
      `GROUP_MEMBER_PROVIDERS`; otherwise the request fails with "{name} uses an AI that can't join groups
      yet"), the handle from the bot name, and the role from the bot label.
    - `buildMemberPrompt` adds the bot's soul (and its first 200 memory lines) for that member only.
    - `GroupAgentAvatar` draws the bot avatar.
    - The roster's "+" menu has "New group with bots", which picks 2–6 bots and creates the group.
    - Deleting a bot leaves group members as plain provider members (the bot id is cleared).
17. **Voice:**
    - **Read aloud** uses the browser's `speechSynthesis`, which Electron supports with the operating system
      voices.
    - Assistant replies get a speaker action. Bot chats auto-read new final answers when `voice.autoRead` is
      on.
    - The voice is chosen from `speechSynthesis.getVoices()` by name. Speed is 0.5–2.
    - Markdown is stripped to speakable text: code blocks become "code omitted", and links are read by their
      label.
    - **Call** is a full-height overlay on the bot chat, a loop:
      1. listen, using the existing recorder and `server.transcribeVoice`, ending at 1.2 s of silence or 60 s;
      2. send;
      3. show "{name} is thinking";
      4. speak the final answer;
      5. listen again.

      Controls are Mute, End and a live caption. Call shows only when `voiceTranscriptionAvailable`.
      Approvals during a call show the normal card and pause the loop.

18. **Gallery and publish:**
    - The **Gallery** tab reads a catalog: JSON `{version: 1, bots: [{id, name, description, emoji, color,
category, author, url}]}`.
      - It comes from `https://raw.githubusercontent.com/Anthonysu798/djl-bots/main/catalog.json`. The URL is
        a constant, and the fetch goes through the server's guarded fetch.
      - Entries open the existing import review with that `url`.
      - Offline, or on a missing catalog, the tab says "The gallery isn't reachable right now" and shows the
        bundled templates.
    - **Publish** (in Share) runs the secret check, saves the `.djlbot.md`, and opens the community
      repository's "new file" page in the browser, with the file name prefilled and the content in the
      clipboard.
    - We never post on the owner's behalf. The community repository is a manual step for the owner.
19. **Phone:**
    - The gateway (`apps/remote-gateway`) gets `djl/bots/list` (id, name, description, avatar emoji and
      color, projectId, latest thread id, status) and `djl/bots/newChat`.
    - `thread/list` tags bot threads with `djlScope: "bot"` and `botId`.
    - The Flutter app gets a **Bots** tab in `desktop_overview.dart`: roster rows with avatar, name, status
      and unread; tapping a row opens the latest chat in the existing `desktop_chat_page.dart`; "+" opens a
      new chat. Read-aloud there already exists.
    - Bot creation stays on the computer.
20. **Limits:**
    - 50 bots, enforced on create with "You can have up to 50 bots".
    - 6 bots per new bot group, a limit of the "New group with bots" picker (Groups itself has no member cap; it warns at 8 members).
    - 20 routines per bot.
    - Webhook body 16 KB; 30 calls a minute per webhook.
    - 64 app ids.
21. **Words** (all 7 locales, under `shell.bots.*`): Bots, Your team, Pinned, Hidden bots, Needs your answer,
    Working…, Thinking…, Done, Waiting for approval, Something went wrong, Details, Call, End call, Mute, Read
    aloud, Stop reading, Read replies aloud, Voice, Speed, Ask before acting, Runs on, This computer, Off, Apps,
    All my apps, Routines, New routine, Run now, Library, History, Restore this version, Tidy memory every
    night, Gallery, Publish, New group with bots.

## Out of scope for v2 (reasons)

- **Cloud VMs hosted by DJL:** there is no infrastructure for them. Servers cover "a computer that isn't this
  one".
- **Team bots, and reaching bots in Slack or Teams:** these need multi-user identity that DJL Cloud does not
  expose to the desktop yet.
- **Email address per bot; app-event triggers such as "when I get an email":** these need a hosted inbox or an
  event relay.
- **Teach-by-demonstration.**
- **Bot sections:** pin and hide cover the need at 50 bots. Revisit if owners ask.
- **Retry on assistant messages and follow-up chips after every reply:** these are general chat features, not
  bot features. The empty-state "Try asking" rows cover bots.

## Testing

- **Each server piece:** vitest with a real temporary home, git repository and SQLite.
- **Contracts:** schema tests.
- **Web pieces:** Playwright browser tests next to the component.
- **End to end:** the dev Electron, driven with background computer use, as in Phase 1:
  - create from a template;
  - roster presence while a reply streams;
  - pin and hide;
  - details pane edits;
  - a routine that runs now and posts into the chat;
  - a webhook call with `curl`;
  - memory history and restore;
  - a group with two bots;
  - read aloud;
  - publish (the browser opens);
  - the Chinese UI.
