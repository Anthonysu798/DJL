# DJL Bot on the phone: Grok-style redesign and bot settings

Date: 2026-12-01. Status: approved by the user's request ("redesign … similar to grok bot … edit the bot
settings … all the configs … micro interactions"); product calls below are mine (user preference: decide,
don't ask).

## Why

The phone's Bots tab is a plain list. Its ⋯ menu shows the chats tab's generic items (new project, archived
chats). Nothing about a bot can be changed from the phone. The Bots tab icon (Phosphor `robot`) is wider than
the other tab icons and reads as stretched. The user wants the Grok app's bot experience: rich bot cards, a bot
sheet with every setting, Grok-style Tasks for routines, and small animations.

## References (Mobbin, Grok iOS)

- Companions grid: two columns of tall cards, big art, name, one-line tagline, a chat button and a
  voice button at the bottom.
- Voice Settings sheet: grabber, centered title, round close button, horizontal option cards, a speed
  slider with a floating value bubble ("1.2x"), grouped rows below.
- Tasks: sheet list of rounded cards (name, "Mar 4 at 09:30", status "Scheduled" / "Paused" /
  "Completed"), "+" in the top-right; New Task form: name field, Schedule group (Frequency menu Once/Daily/
  Weekly/…, Time chip, Date chip), Instructions box, Create button in the header.
- Settings rows use segmented pills (`6s | 10s`) for small choices.

## Decisions

**P1. Bots tab = companion grid.** Two columns of cards (aspect about 0.74), 12 pt gaps, 16 pt side
padding. Each card: a vertical gradient of the bot's color (lighter at the top, deeper at the bottom; a
neutral gradient when the bot has no color), the bot's emoji large in the upper half on a soft radial glow
(the "illustration"), name (17 pt semibold, white), tagline (2 lines, white 75%), a status chip when the bot
is busy ("Working…", "Needs your answer", "Something went wrong", "Done") with a pulsing dot, and a bottom row
of two pills: Chat (speech-bubble icon, dark translucent) opens the latest chat; New chat (plus icon, white)
starts one. A pin badge sits top-left on pinned bots; a ⋯ button top-right opens the bot sheet; long-press
opens it too. Order and sections as today: Pinned, Your team, then "Hidden bots · n" which folds open to dimmed
cards. Empty state: an illustration made of three overlapping emoji tiles plus the existing copy.

**P2. Bot sheet (all settings).** A Grok-style modal sheet: grabber, round close button, hero (88 pt avatar
with glow, name, tagline, live status), a quick-action row of four round buttons with labels (Chat, New
chat, Pin/Unpin, Hide/Show). Then grouped cards:

1. _Profile_: Name, What it does (text fields, saved on done/blur), Look: an emoji row (16 curated emoji plus
   the current one) and a color row (8 swatches). Picking either updates the hero at once.
2. _Personality_: the soul's first lines; tap opens a full-screen editor with Save.
3. _Memory_: the memory's first lines; tap opens the editor with Save; "Tidy every night" switch (03:00).
4. _AI_: the model row opens a picker of the computer's models grouped by provider (the existing
   `model/list` catalog); a Thinking segmented pill row from the model's supported efforts (hidden when it has
   none).
5. _Behavior_: "Ask before acting" switch with the desktop's hint copy; "Can use this computer's screen"
   switch (computer use).
6. _Voice_: "Read replies aloud" switch (used by the desktop); Speed slider 0.5×–2.0× in 0.1 steps with a value
   bubble that pops while dragging.
7. _Routines_ (Grok Tasks): cards with name, schedule text ("Daily at 9:00"), and status (Scheduled / Paused);
   a switch pauses; a ⋯ per card offers Run now and Delete (confirm). "+" opens the New routine form
   (Grok New Task): Instructions box, Frequency menu (Once, Daily, Weekdays, Weekly, Every few hours), Time
   chip, Day chips for Weekly, Date chip for Once, Hours stepper for Every. When the bot acts on its own
   (permission auto) the form shows the full-access warning and Create needs a second tap to confirm.
   No create or delete of bots on the phone: bots are still made and removed on the computer (unchanged).

**P3. Bots tab ⋯ menu.** When the Bots tab is showing, ⋯ shows bot items: New chat with… (opens a bot picker
sheet), Show hidden bots / Hide hidden bots, Refresh; then the connection items the other tabs have
(Connections, Secure pairing details, Your computer, Disconnect). Chats-only items (new project, quick chat,
archived chats) are not shown there.

**P4. Icons.** The Bots tab uses Phosphor `headCircuit` (light / fill), which is square like its neighbors.
Avatar emoji render in a fixed square box with `height: 1`, `TextHeightBehavior` trimming, and no text
scaling, so no emoji is stretched or clipped. Sheet and menu icons use the existing DjlIcons set at 20 pt.

**P5. Motion.** Card press: scale to 0.97 with a spring and a selection haptic. First load: cards fade and
rise 12 pt, staggered 40 ms. A working bot's emoji floats ±3 pt on a 3 s loop and its status dot pulses.
Sheet hero emoji does a small spring pop on open. Switches and segment changes play a light haptic. The speed
bubble scales in while dragging. A "Saved" check toast confirms each save. Everything is skipped when the
system asks for reduced motion (`MediaQuery.disableAnimations`).

**P6. Gateway methods (desktop side, `apps/remote-gateway/src/electron-bots.js`).** All are owner-only:
`initialize` keeps `djlBots: !guestScope` and adds `djlBotSettings: !guestScope`; guests get the same refusal
as the other `djl/bots/*` methods. Shapes:

- `djl/bots/get {botId}` → `{ bot, soul, memory, tidy, routines }`. `bot` = the list row plus
  `permission` ("ask"|"auto"), `computerUse`, `voice: {autoRead, rate}`, `model: {provider, model, effort}`
  (effort read with the adapter's `effortKeyFor`, null when none), `starters`. `tidy` = boolean (the bot has
  its tidy routine, found as on the desktop: prompt starts with `[djl:tidy-memory]`). `routines` = the bot
  project's automations except the tidy one: `{id, name, prompt, schedule, enabled, nextRunAt}`.
- `djl/bots/update {botId, name?, description?, emoji?, color?, pinned?, hidden?, permission?, computerUse?,
autoRead?, rate?, model?: {provider, model, effort?}, soul?}` → `{ bot }` (the get-shape row). Maps to
  `bots.update`; `emoji`/`color` set `avatar` keeping the other field and clearing an uploaded `image`;
  `autoRead`/`rate` merge into the current `voice`; `rate` clamps to 0.5–2; `model` becomes a
  `modelSelection` with the effort under the provider's effort key. Bad input → a plain error message.
- `djl/bots/memory/write {botId, memory}` → `{ ok: true }` via `bots.writeMemory`.
- `djl/bots/routines/create {botId, instruction, when, timezone, confirmFullAccess}`; `when` is the web's
  `RoutineWhen` (`daily|weekdays {time}`, `weekly {day, time}`, `every {hours}`, `once {at}`). Builds the same
  `AutomationCreateInput` as `apps/web/src/bots/botRoutines.ts` (heartbeat into the bot's latest chat, a new
  bot chat when it has none); a full-access bot without `confirmFullAccess` → error
  `"confirm-full-access"`; 20-routine limit → error. → `{ routine }`.
- `djl/bots/routines/update {routineId, enabled}`, `djl/bots/routines/runNow {routineId}`,
  `djl/bots/routines/delete {routineId}`: refused unless the automation's project is a bot's.
- `djl/bots/tidy {botId, enabled, timezone, confirmFullAccess}`: creates or deletes the tidy routine
  (fixed prompt and 03:00 daily, as the web's `tidyRoutineInput`).

**P7. Phone data layer.** `BotsRepository` gains `get`, `update`, `writeMemory`, `createRoutine`,
`setRoutineEnabled`, `runRoutineNow`, `deleteRoutine`, `setTidy`; a `BotSettingsController` (ChangeNotifier)
owns one open sheet, applies edits optimistically, and rolls back with a snackbar on failure. When the
computer lacks `djlBotSettings`, the sheet is read-only with the existing "update DJL on your computer"
message.

**P8. Copy.** Plain, short, second person, in all seven phone locales (en, es, fr, ja, ko, zh, zh_Hant),
matching the desktop's bot wording ("Ask before acting", "Read replies aloud", "Routines", "Memory",
"Personality").

## Out of scope

Creating, importing, sharing or deleting bots on the phone; per-bot app allowlist and "runs on a server"
(phone shows neither); voice calls; editing starters.

## Tests

Gateway: node tests per method (owner allowed, guest refused, validation, the automation input matches the
web's builder, tidy find/create/delete, project guard on routine methods). Phone: repository/controller unit
tests with a fake link; widget tests for the grid (sections, hidden fold, status chip), the sheet (each
setting round-trips through the controller, read-only without the capability), the New routine form
(full-access confirm), the ⋯ menu items on the Bots tab, and reduced motion.

## Addendum 2026-12-02: mascots and Hugeicons

**M1. Mascots.** 16 clay-style animal mascots with transparent backgrounds, generated with Codex image
generation: fox, owl, panda, bunny, cat, penguin, bear, octopus, bee, frog, koala, dragon, robot, unicorn,
hedgehog, otter. Each is trimmed to its bounds, padded to a square with 6% margin, and shipped as a 384 px
WebP in both apps (`apps/mobile/assets/mascots/<id>.webp`, `apps/web/public/bots/mascots/<id>.webp`).

**M2. Contract.** `BotAvatar` gains `mascot: optional NullOr(BotMascotId)` where `BotMascotId` is one of the
16 ids (`BOT_MASCOTS` in `packages/contracts/src/bots.ts`). Precedence when drawing: uploaded `image`, then
`mascot` (on the bot's color tile), then `emoji`. Setting a mascot clears `image`; setting an emoji clears
`mascot`; the emoji field stays filled (required by the schema) so older apps still show something. Share
files carry `mascot` (an id, never a picture); imports keep it when valid.

**M3. Wire.** The gateway's `djl/bots/list` and `get` rows carry `mascot`; `djl/bots/update` accepts
`mascot` (an id or null) with the same clearing rules.

**M4. Pickers.** Phone sheet Look: a row of mascot tiles first (the default choice), then the emoji row, then
colors. Desktop `BotAvatarPicker`: a Mascots section above the emoji. New-bot templates keep their emoji.

**M5. Icons.** The phone's icon set moves from Phosphor to Hugeicons (free stroke-rounded set, MIT) via a
generated icon font, so `DjlIcons` call sites are unchanged; selected states use a heavier stroke.
