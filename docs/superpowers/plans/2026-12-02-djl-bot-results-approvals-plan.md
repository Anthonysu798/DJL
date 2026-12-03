# DJL Bot: results, approvals, alerts, business profile, handoffs, phone parity

Date: 2026-12-02. Asked for: build every improvement from the "how to make DJL Bot much better" list
in this session, test end to end with computer use, then open a pull request.

Research (three read-only investigations) is summarised in each section. Decisions are mine, made
to keep each piece real and testable; they are listed so the owner can overrule them.

## Phase A: results cards and "This week"

- New Work MCP tool `djl_report_result` (bot chats get the Work MCP today): `headline`, `summary`,
  `metrics: [{label, value, unit?}]`, `severity: info|warning|alert`.
  It merges into the current routine run's `result_json` (`AutomationRunResult` gains optional
  `headline` and `metrics`), the way the completion check already merges, keeping read/archive.
- Bot instructions (`buildBotInstructions`) tell routines to finish with `djl_report_result`.
- Desktop: the bot's details pane shows the latest result per routine as a card (numbers, change
  since the previous run of the same routine), and a "This week" strip on the Bots home.
- Phone: `djl/bots/get` returns each routine's latest results; the bot sheet shows them.

## Phase B: approvals inbox

- New table `bot_approvals` (id, bot, thread, kind, title, body, recipient, status
  pending|approved|skipped, timestamps). Work MCP tool `djl_request_approval`; bots are told to
  ask with it instead of sending.
- Approve (optionally with edited text) posts "Approved: … go ahead" into the bot's chat and starts
  a turn, so the bot does it with its own plugins; Skip tells the bot not to. Only the person can
  resolve (actor check, like MultiPost's approve).
- RPC `bots.approvals.list` / `bots.approvals.resolve`. Desktop: "Needs you" tab on Bots home.
  Phone: gateway `djl/bots/approvals/*`, a "Bot drafts" section in the Needs-you tab with
  Approve / Edit / Skip.

## Phase C: alerts

- Event-triggered routines use the existing webhook link (`automation.webhookEnable`); runs from
  it get their own trigger type so they read "From a webhook". Money template documents pointing
  a Stripe "payment failed" webhook at it.
- A result with severity `alert`, or a new approval, notifies the phone with the existing
  "attention" push (no relay change); tapping opens the bot's chat or the inbox.

## Phase D: business profile

- One profile shared by all bots: site, business, products, customers, competitors, tone. Stored
  in the server's document store; RPC `bots.profile.get/set`.
- Written into every bot's AGENTS.md/CLAUDE.md ("## Your business") and group briefs; saving it
  rewrites every bot home. Templates read it instead of asking each time.
- Desktop: "Business profile" on Bots home; phone: same form in the Bots tab menu.

## Phase E: connectors

- Google Analytics, Gmail and Calendar have live Google-run MCP servers, but they need DJL's own
  Google OAuth client (no dynamic registration, no device flow) and Google's app verification
  (Gmail: restricted scopes). That needs the owner's Google Cloud account; not doable from code.
  Search Console has no official server; Shopify's admin MCP is "coming soon".
- So: templates recommend the existing Zapier connector for Shopify, WooCommerce, GA4, Gmail and
  Calendar, and say so plainly. Follow-up for the owner: create the Google OAuth client.

## Phase F: handoffs between bots

- Work MCP tool `djl_hand_off { bot, task }`: posts the task into the other bot's chat as from
  this bot and starts its turn (that bot's own permission and plugins). SEO briefs → Writer,
  Writer → Growth. Shown in both chats.

## Phase G: phone parity

- Bot list carries `presetId`; routine ideas ordered by template.
- Templates move to `packages/shared` so the server can create a bot from a template
  (`bots.createFromPreset`), used by the gateway's `djl/bots/create`; phone "New bot" sheet.
- Plugins on the phone: the template's plugins with their state; Connect opens that plugin on the
  computer.

## Phase H: template quality checks

- Static checks for every template: a Never section, no send/publish without approval, a fallback
  when a plugin isn't connected, profile use, prompt lengths. An opt-in live eval script runs each
  routine prompt against fixtures with a real model (not in CI).

## Phase I: performance leftovers

- Decided not to do either, with reasons:
  - Grouping the glass backdrops: `liquid_glass_widgets` 0.18.1 dropped shared `BackdropGroup`s on
    purpose (its `glass_backdrop_scope.dart`: under Impeller a shared group made app-bar
    backgrounds disappear); each `LiquidGlassLayer` keeps its own. Forcing one group risks visible
    glitches for a raster saving no one has measured on a device.
  - The header and composer off the whole-page rebuild: a big change to a 3,600-line page; busy
    turns already redraw it at most 4 times a second (`2a07958fd`).

## Phase J: end to end, then the pull request

- Computer use on the dev desktop and the simulator: template → profile → routine run → result
  card → approval on the phone → bot acts → handoff. Then push and open the PR.

## Progress log

- 2026-12-02: research done; Traditional Chinese templates and reply language (`9c99792cb`).
- Phase E done (`d7b3305b0`): Zapier in the SEO, sales and money templates. Phase H done
  (`44eca19f2`): quality rules for every template; found and fixed a missing fallback. Taiwan
  wording (`31deba1a5`). Phase I decided against (above).
- Phase A results cards (`619da4df0`, `91e4d208d`, `aa982ae2d`). Phase B approvals (`b1362706c`,
  `688d5990a`, `107f3dc72`). Phase D business profile (`a1fdf1d13`, `4d4595faf`, `a3a2ec8b1`).
  Phase C alerts (`5e5a6bb45`): webhook trigger type, Stripe how-to, attention pushes for drafts
  and warning/alert results. Phase F handoffs (`f302e2def`, `b5842cad2`, `9f02fd25a`). Phase G
  phone parity (`14d409078`, `e7f10544a`, `ca77cbb01`): templates in `@djl/shared`,
  `bots.createFromPreset`, phone New bot sheet.
- Security review of handoffs (`3ae188dea`): handed-off tasks run in their own "From <bot>" chat
  that always asks before each step; the team list is fenced as data, capped, and leaves out
  imported bots.
- End to end on the dev desktop (CDP) and the iOS simulator, with real model turns (Sonnet 4.6,
  Opus 5.5, Codex):
  - Business profile saved on desktop, shown in every bot's AGENTS.md and on the phone.
  - SEO bot called djl_request_approval (draft built from the profile) and djl_hand_off; the draft
    showed in desktop "Needs you" and phone "Bot drafts"; approved from the phone; the "Approved:"
    message reached the SEO chat; the Writer got a "From SEO coach" chat in approval-required mode.
  - Routine created from a phone idea form, run from the phone, reported "0 files in the outputs
    folder" (metric Files 0); shown in the phone routine card and the desktop "This week" strip.
  - Phone New bot sheet: templates with mascots, plugins with "Connect on your computer" (opened
    `#/plugins/semrush` on the desktop), routines checked, full-access note.
- Bugs found end to end and fixed:
  - "Handed to" card was folded into hidden steps (`e0d9dcd9b`).
  - Full-access routines on Claude ran in ask mode and stalled: Claude's full access is
    "bypass-permissions" (`dcb8d74a8`).
  - A routine run's message didn't say it was a routine, so bots never reported results
    (`e2c573378`).
- Known, not fixed: a phone sheet doesn't refresh by itself when a run finishes (reopen shows it);
  the Needs-you tab still lists old expired chat approvals (existing behaviour); a bot in Claude
  Code can use the owner's own claude.ai connectors (the test SEO run used OpenSEO and created a
  "Mugsmith" project there).

