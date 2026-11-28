# Phone: social posting, composer pickers, full usage, honest About pages

Date: 2026-11-27. Branch: `claude/flutter-simple-ui` (Flutter app `apps/mobile`, phone bridge
`apps/remote-gateway`, desktop server `apps/server`).

## Why

The DJL phone app should do from the phone what the user already does on the DJL desktop, and say
truthfully how it works:

1. **Social posting.** MultiPost (PR #49) is finished on the desktop. The user wants to ask an agent
   to post, or multi-post directly, from the phone.
2. **Composer pickers.** Typing `$`, `@` or `/` on the phone should open the same grouped pop-up as
   the desktop (skills, plugins, MCP, servers, files, subagents, commands), ready to use.
3. **Usage.** The phone's Settings → 用量 card must show every connected AI subscription, with
   provider icons, like the desktop usage popover.
4. **AI accounts.** Every subscription login on the desktop must show up and work on the phone.
5. **About.** "DJL 的工作原理", "交流与支持", "隐私政策", "使用条款" and the encryption footer must
   match the current code, so the app is transparent and legitimate.

## What exists today (from recon)

- **The phone talks to one bridge.** Every phone request goes through the encrypted relay to the
  desktop's bridge, `apps/remote-gateway`. Its Electron adapter
  (`src/electron-app-server-adapter.js:639-711`) is a `switch` of named methods. Its `default` branch
  sends `djl/groups/*` to `groups.handleRequest`, and anything else throws "DJL Electron does not
  support remote method". That switch is the real allowlist. Guests have their
  own narrower set (`src/guest-scope.js`). `djl/groups/*` is the precedent for adding DJL-specific
  methods.
- **MultiPost** is a vendored MultiPost-Extension (about 76 platforms). Posting is browser automation
  in hidden Electron windows, one persistent session per account per workspace
  (`apps/desktop/src/multipost/runtime.ts`, `identity.ts`). The server reaches it through a loopback
  host. The API is the plain HTTP route `/api/multipost/*` (`apps/server/src/http.ts:1571`,
  `multipost/handler.ts`), which is loopback-only (403 otherwise) and takes commands from
  `MultiPostCommand` (`packages/contracts/src/multipost.ts:223-275`). Media upload is a raw POST
  capped at 100 MB. State is scoped by `workspaceId = sha256(realpath(root))` and by thread. Only
  `actor === "ui"` may switch Autopilot (`service.ts:510`). The agent tool `djl_multipost_post` maps to
  `quick-post`; without Autopilot the post is saved and waits for a tap on Post. The phone reaches
  none of this today and has no post card.
- **Pickers.** Desktop trigger detection is `apps/web/src/composer-logic.ts:301-397`, items are in
  `hooks/useComposerCommandMenuItems.ts`, grouping is in `lib/skillOrigin.ts`, and the pop-up is
  `components/chat/ComposerCommandMenu.tsx`. A picked skill is inserted as `/<name> ` (`/skill:<name>`
  for Pi) plus `{name, path}` in `message.skills`. A plugin, MCP server or SSH server is inserted as
  `@name ` plus `message.mentions`. The phone has only a bottom sheet (`desktop_context_picker.dart`)
  fed by `skills/list`, `plugin/list` (hard-coded to Codex) and `fuzzyFileSearch`. **The bridge's
  `dispatchTurn` (adapter l.807-838) drops the phone's `skill` and `mention` input items**, so picks
  never reach the agent.
- **Usage.** `account/rateLimits/read` (adapter l.948-972) drops non-`ok` snapshots, `usageLines`
  (credits, 24h/7d/30d tokens), `source`, `planName`, and never reads `cliAccounts.*` or login state.
  The phone (`paired_usage.dart`) then merges rows by label, so every weekly window collapses into one
  "每周". Desktop derivation is `apps/web/src/lib/usageRing.ts` (`deriveUsageRingEntries`).
- **AI accounts.** The WS methods `cliAccounts.list/add/remove/setActive/usage`, `server.getConfig`
  (`providers[].authStatus`) and `settings.cliAccounts` (accounts, active, `autoSwitch`). Sign-in runs
  the provider CLI login in a desktop terminal and opens the browser on the desktop
  (`ProfileSignInDialog.tsx`); Codex's redirect returns to the desktop, so it cannot finish on the
  phone.
- **About.** `apps/mobile/lib/features/settings/presentation/about_djl_page.dart` and the arb files.
  It describes an old Codex-only design (`codex app-server`, `~/.codex/sessions`). The footer claims
  all chats are end-to-end encrypted. Privacy and Terms link to slcor.com pages that return 404.
  Drafts exist in `cloud/docs/legal-drafts/` (not approved; operator, address and law deliberately
  blank). The truth is summarised in `docs/remote/architecture.md` ("Relay privacy boundary").

## Decisions

### Made by the user

- Social posting: **a composer plus an agent post card.** The composer is reached from the chat
  composer's **+ menu**. It takes **original-quality photos and videos**. The phone **can switch
  Autopilot** on and off.
- Pickers: **all three triggers**, like the desktop. A pick must really reach the agent.
- AI accounts: **view, switch the active account, and "Sign in on computer"**, which starts the login
  on the desktop for the user to finish there.
- Legal: **full Privacy Policy and Terms inside the app**, in English and Chinese. The operator's legal
  name, address, governing law and effective date stay as **clearly marked placeholders** for the
  user to fill before release.
- Encryption wording: **precise.** "Chats with your paired computer are end-to-end encrypted. DJL
  Cloud chats are encrypted in transit and stored on DJL servers." Plus a "what the relay can see" list.
- Support page: **support@slcor.com and GitHub issues** (plus private security reporting).
- Approach: **A, named bridge methods**. Order: About → Usage → Pickers → Posting.
- What the phone may do in MultiPost: **posting actions only**:
  - post now;
  - approve and post agent drafts;
  - schedule;
  - check status;
  - switch Autopilot;
  - open the connect or manual-step window on the computer.

  Removing accounts, granting the agent authorizations and other setup stay on the computer.
- Which accounts the composer offers: **any workspace that has connected accounts**, picked in the
  composer. It defaults to the current chat's project when that project has accounts.
- Legal promises the code cannot prove: **each becomes a visible `[TO FILL]` marker**. These are:
  - human review or model training;
  - subprocessors and processing countries;
  - retention and backup periods;
  - refunds, renewals and credits;
  - the privacy-request process.

  The same applies to the operator name, address, governing law and effective date.
- "Every subscription login" means **everything the desktop shows**: CLI accounts (Claude, Codex),
  harness accounts (Cursor, Gemini, …), coding plans, the DJL Cloud account, and limits reported
  live by running agents.

### My calls (correct me)

- **Paired computer only.** None of the four features is offered in DJL Cloud mode. Cloud has no
  MultiPost, CLI accounts or provider skills.
- **Older desktops.** The bridge's `initialize` response already carries capability flags
  (`djlGroups` and others). Add one flag per part (`djlUsage`, `djlComposerCatalog`,
  `djlMultiPost`). When a flag is missing, the phone shows "Update DJL on your computer to use
  this", and usage falls back to today's card. Existing methods (`account/rateLimits/read`, `skills/list`, `plugin/list`) keep
  working for older phones.
- **Guests get none of the new methods.** `guest-scope.js` is already default-deny; add a test that
  proves each new method is refused for guests.
- **Locales.** The app ships en, zh-Hans and zh-Hant (reviewed), plus ja, ko, es-419 and fr. About,
  Privacy, Terms and Support are written in en, zh-Hans and zh-Hant. In ja, ko, es-419 and fr the old
  About and encryption keys are deleted, so those pages fall back to English and no stale claim
  survives. Short feature strings (buttons, labels) are translated in all seven.
- **`@` includes handoffs**, as on the desktop (`@Claude` and so on, type `handoff-model`). If the
  phone cannot perform a handoff through the bridge, those rows are hidden rather than faked. Model
  switching stays on `/model` and the model chip.
- **Phone images are also dropped today.** `dispatchTurn` hard-codes `attachments: []` (adapter
  l.825). The Part 3 bridge fix forwards attachments as well as skills and mentions.
- **The bridge stays thin.** New methods call existing server WS methods or the loopback MultiPost
  route and return their data mostly unshaped. Display logic lives in Dart and mirrors the desktop
  logic (`usageRing.ts`, `skillOrigin.ts`), with tests ported from the desktop's.
- **The phone's MultiPost identity.**
  - Today `/api/multipost/*` runs every command as actor `"ui"` (`handler.ts:118-122`), and
    `MultiPostActor` is `"ui" | "agent"`.
  - Add a third actor, `remote-owner`. The handler takes it from a header that the bridge always sets
    on phone calls. The route stays loopback-only.
  - The service treats `remote-owner` like `ui` for an explicit list: `state`, `quick-post` (as the
    user, so it posts rather than saving an agent draft), `approve-draft`, `submit-draft`,
    `verify-job`, `cancel-job` (the undo window), `retry-job`, `set-autopilot`, `connect-account` and `open-job`. It refuses every other command.
  - The bridge has its own matching command allowlist, so there are two gates.
  - Before turning Autopilot on, the phone shows a confirmation sheet with the limits (posts per day,
    30-day expiry). Turning it off needs no confirmation.
- **Opening things on the computer.** `signInOnComputer` (AI accounts) and "Connect accounts on your
  computer" (MultiPost with no accounts, or a new platform) both bring the desktop window forward on
  the right screen. They share one mechanism, `djl/desktop/openScreen {screen, …}`.

## Approaches considered

- **A. Named bridge methods (chosen).** New `djl/usage/*`, `djl/accounts/*`, `djl/composer/*` and
  `djl/multipost/*` cases in the Electron adapter, plus forwarding skills and mentions in
  `dispatchTurn`. Each method can be tested on its own, the guest scope stays explicit, and it
  follows the `djl/groups/*` precedent.
- **B. One general pass-through** (`djl/rpc` with a list of allowed desktop WS methods). Less code,
  but it couples the phone to desktop internals and widens what a stolen phone could do.
  Rejected.
- **C. Phone-only.** Impossible: usage, accounts and posting need data the bridge drops or cannot
  reach. Rejected.

## Design

### Part 1: About and legal pages (phone only)

- **How DJL works**, rewritten from the code (en, zh-Hans, zh-Hant; see Locales), with every string in the arb files (no
  hard-coded claims in Dart):
  - **What DJL is.** A desktop app that runs your AI agents (Claude, Codex, Cursor, Gemini and
    others) on your own computer. The phone is a remote for it, or a DJL Cloud client.
  - **Route.** Phone → end-to-end encrypted channel through the DJL relay (`api.slcor.com`) →
    the DJL bridge on your computer → the DJL server → the agent CLIs on your computer. No direct
    LAN path.
  - **Pairing.** The QR carries the relay, session, computer key and a one-time pairing secret that
    is never stored. Both sides prove they know it, so the relay cannot pair a device. The typed-code
    fallback is stretched with PBKDF2.
  - **Encryption.** X25519 key exchange, Ed25519 identities, HKDF-SHA256 keys per direction,
    AES-256-GCM, counters against replay.
  - **What the relay can see.** It cannot see message content. It can see:
    - device IDs and public keys;
    - the computer's display name;
    - IP addresses;
    - message sizes and timing;
    - online/offline state and pairing expiry;
    - push tokens;
    - for push, the thread and turn IDs and whether a task finished or failed;
    - rate-limit events.

    Take the full list from `docs/remote/architecture.md` "Relay privacy boundary" and keep it in step
    with it.
  - **Where the relay runs.** Name the actual hosting for `api.slcor.com` (Cloudflare Workers, or
    workerd on a VPS). If that can't be confirmed from the repo and deploy notes, it becomes a
    `[TO FILL]`.
  - **Notifications.** Generic text ("DJL task finished") sent through Apple or Google push by the
    relay (paired mode) or by DJL Cloud (Cloud mode).
  - **DJL Cloud.** Sign in with Apple or Google. Conversations, files and usage are stored on DJL
    servers, encrypted in transit but not end-to-end. "Report" sends the reported text to DJL.
  - **On the phone.** Keys and sessions in the system's secure storage. An encrypted local history
    cache. No analytics or crash reporting.
  - **Groups and guests.**
  - **Open source.** The MIT licence and GitHub link stay; the copyright line matches `LICENSE`.
  - **Removed.** The outdated git command list and the Codex-only route.
- **Privacy Policy and Terms of Use** become in-app pages (en, zh-Hans, zh-Hant), written from the drafts in
  `cloud/docs/legal-drafts/` and extended to cover the desktop, the phone remote and the relay
  (`PRIVACY.md`, `docs/remote/architecture.md`). The operator, address, governing law and effective
  date, and each unprovable promise listed under Decisions, are Dart constants set to visible
  `[TO FILL: …]` markers, so filling them is a small edit and an unfilled page is obvious. The marker is added to the mobile release notes or checklist
  so it is filled before an App Store submission.
- **Support** becomes an in-app page: email support@slcor.com (mailto), GitHub issues, and private
  security reporting (link from `SECURITY.md`).
- **Encryption wording.** The footer uses the precise wording. The "encrypted" caption appears only on
  paired-computer chats, never on Cloud chats. Review `hostConnectedFooter` and
  `chatUiEncryptedCaption` with the same rule.

### Part 2: Usage and AI accounts

- **Bridge, `djl/usage/read`.** Returns everything the desktop popover and the account settings
  use:
  - `server.listProviderUsage` (all statuses, all fields);
  - `cliAccounts.list` and `cliAccounts.usage`;
  - `settings.cliAccounts` (active account and `autoSwitch`);
  - login state from `server.getConfig().providers`;
  - harness accounts (`harnesses.listAccounts`);
  - coding plans (`codingPlans.list`);
  - DJL Cloud status (`cloud.getStatus`);
  - the latest live limits reported by running agents (what the desktop holds as `liveRateLimits`).

  The phone port mirrors exactly how `usageRing.ts` combines these.
- **Bridge, `djl/accounts/setActive`.** Calls `cliAccounts.setActive`.
- **Sign in on computer.** Uses `djl/desktop/openScreen` to bring the desktop window forward with
  that account's sign-in open, the same as clicking Sign in there. That covers CLI accounts, harness
  accounts and coding plans; the settings UI is `CliAccountsSettingsPanel` and `HarnessSignInDialog`.
  How the bridge reaches the desktop UI is the builder's to find; `account/login/openOnMac` in
  `bridge.js` is prior art. The phone then shows "Finish signing in on your computer" and refreshes
  when it returns to the foreground.
- **Phone model.** A Dart port of `deriveUsageRingEntries`: one entry per account (main logins
  named "X · 主账户", extra accounts by name). Each entry holds provider, name, in-use, plan, status
  pill (使用中 / 已登录 / 未登录), limit rows, usage lines, credits and source. Rows are never merged
  across accounts.
- **Phone UI.** A glass card per account, matching the desktop popover:
  - provider mark (`DesktopProviderMark`), then name, then badges;
  - each limit: its window label, remaining %, bar and reset time;
  - credits and 24h/7d/30d token totals;
  - "用量来源: …" in small text.

  Signed-out accounts appear as a single row. The normal UI font replaces monospace. Tapping an
  account opens actions: Make active, or Sign in on computer. Pull to refresh. Add `copilot.svg` and
  a DJL mark to `assets/agents/`.

### Part 3: `$`, `@` and `/` pop-up

- **Bridge, `djl/composer/catalog {threadId | provider, cwd}`.** Returns:
  - skills, via `provider.listSkills` when the provider can list its own skills, else
    `provider.listSkillsCatalog`, keeping `scope`, `path`, `plugin` and `interface.displayName`;
  - DJL built-in commands and `provider.listCommands`;
  - plugins, via `provider.listPlugins` for the thread's provider, not hard-coded Codex;
  - MCP servers, via `provider.readPlugin` for each installed plugin, as `usePluginMcpServers` does;
  - DJL plugins (`plugins.getSnapshot`);
  - SSH servers (`servers.list`);
  - subagents (`provider.listAgents`);
  - models.

  Files keep using `fuzzyFileSearch`, extended to folders.
- **Bridge, `dispatchTurn` fix.** Phone `skill` and `mention` input items become `message.skills` and
  `message.mentions` on `thread.turn.start`, exactly as the desktop sends them, so the server's
  skill injection works for providers that cannot load skills themselves. Phone image items become
  real `attachments` instead of the hard-coded `[]`.
- **Phone trigger detection.** A Dart port of `detectComposerTrigger`, with its tests: `/` at line
  start or after whitespace, `$token`, `@token` / `@"…"`, last `@` wins.
- **Phone pop-up.** A floating glass panel directly above the composer, like the desktop:
  - grouped section headers (适用于 Claude, 内置, Claude, Codex, 智能体, 插件, MCP, 服务器, 子代理, 文件, 命令);
  - each row: icon, then name, then a one-line description, then a right-aligned source label;
  - it filters as you type and scrolls within about 45% of the screen;
  - the keyboard stays up, tapping a row inserts it, and a tap outside or Esc closes it.

  Inserted text matches the desktop: a skill is `/<name> ` (`/skill:<name>` for Pi), a plugin, MCP
  server or SSH server is `@name `, and a file is `@path `. The structured item is kept so it is sent.
  A handoff row behaves as on the desktop.
- **`/` commands.** Only DJL commands the phone can actually perform are listed (the builder maps
  each to an existing phone action, or hides it). Provider-native commands are sent as text.
- **The old picker sheet** goes away. The + menu's "Add context" opens the same pop-up on `@`.

### Part 4: Social posting

- **Bridge, `djl/multipost/*`.** Proxies over loopback to `/api/multipost/*` as actor
  `remote-owner`; the route itself stays loopback-only. Commands:
  - `state` (accounts with platform, sign-in state and Autopilot, quota, jobs with status);
  - `quick-post` (text, media IDs, account IDs, optional schedule time);
  - `approve-draft` then `submit-draft` (the Post button, as in `MultiPostReview.tsx:93-98`);
  - `verify-job`;
  - `set-autopilot`;
  - `connect-account` and `open-job`, which show the sign-in or manual-step window **on the
    computer**.

  Plus `djl/multipost/workspaces`, which lists the workspaces that have connected accounts.

  Media upload is chunked (384 KiB, the group-chat pattern) and streamed to the MultiPost media
  upload, with the 100 MB cap enforced before upload starts.
- **Workspace and thread.** The composer has a workspace picker that lists workspaces with
  connected accounts, defaulting to the current chat's project when it has accounts. The handler
  requires an existing thread (`handler.ts:44-55`). When the chosen workspace is the chat's, use the
  chat's thread. Otherwise the builder picks a sound way, for example the latest thread in that
  workspace, or letting `remote-owner` quick-posts run without one.
- **Phone composer.** A full-screen sheet from the composer's + menu → "发布到社交平台":
  - text field and a media grid (photos and videos at original quality; HEIC converted to JPEG);
  - account chips with platform icons (ported from the desktop's MultiPost icons);
  - per-platform warnings returned by the server;
  - Post now, or Schedule (date and time picker);
  - per-account results: queued, posted (with link), needs a step on your computer, or failed with
    reason;
  - an upload progress bar, with cancel.

  If no accounts are connected: "Connect accounts on your computer", with a button that opens the
  desktop's MultiPost accounts screen through `djl/desktop/openScreen`. If the computer is offline, posting is disabled with that reason.
- **Agent post card.** When a phone chat shows a `djl_multipost_post` (or other `djl_multipost_*`
  draft) result, the timeline renders a post card: preview text and media, target accounts,
  Autopilot state, and status. It has a **Post** button (`approve-draft` then `submit-draft`) when
  the post is waiting, and live status after. The builder confirms how tool results reach the phone timeline.
- **Autopilot on the phone.** Each account's Autopilot switch is in the composer's account list.
  Turning it on opens the confirmation sheet described in "My calls".

## Goals, non-goals, anti-goals

- **Goals:** each part works end-to-end on a real paired desktop. Light and dark glass match the
  current redesign. Locales as described under "My calls".
- **Non-goals:**
  - signing into social or AI accounts on the phone (those finish on the computer);
  - publishing legal pages on slcor.com;
  - managing MultiPost workflows, draft libraries or schedules beyond creating one;
  - Cloud mode for any of this;
  - removing the unused `NSLocalNetworkUsageDescription` (noted only).
- **Anti-goals:**
  - a post that silently fails or reports success it did not observe;
  - any claim in the About or legal text that the code does not back;
  - Autopilot turned on without an explicit confirmation;
  - guests or the agent reaching the new methods;
  - picks that show as chips but never reach the agent.

## Constraints

- Bridge changes ship with a desktop release. The phone features work only against a desktop that has
  them.
- Relay frames are capped at 1 MiB. Uploads must chunk.
- Keep TextFields mounted across theme or glass toggles (the remount rule from the redesign).
- Never run root `bun fmt`. Commit only when the user asks.
- Tests: bridge methods in `apps/remote-gateway/test`; Dart unit and widget tests for every model,
  detector and page; a simulator check of each part. The mobile suite must stay at its 31 known
  failures.

## Left to the builder

- How `signInOnComputer` reaches the desktop UI.
- Which DJL slash commands map to phone actions.
- How agent tool results appear in the phone timeline.
- Exact chunk-upload plumbing.
- Platform icon selection.
- Pop-up layout details within the desktop's pattern.
