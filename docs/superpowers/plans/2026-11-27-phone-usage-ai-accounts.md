# Phone Usage and AI Accounts Implementation Plan (Part 2)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The phone's Settings → 用量 card shows every AI subscription signed in on the paired desktop as its own glass card (limits, credits, token totals, source), and lets the user make an account active or start its sign-in on the computer.

**Architecture:** Three named bridge methods in the Electron adapter (`djl/usage/read`, `djl/accounts/setActive`, `djl/desktop/openScreen`) behind a new `djlUsage` capability flag. `djl/usage/read` returns the desktop's raw usage sources; a Dart port of `apps/web/src/lib/usageRing.ts` (and the parts of `rateLimits.ts` it needs) turns them into entries. `djl/desktop/openScreen` reuses the existing "open thread" path: adapter callback → gateway child IPC message → Electron main → renderer menu action → settings/social route that starts the sign-in.

**Tech Stack:** Node (CommonJS, `node --test`) for `apps/remote-gateway`; TypeScript/Electron (`vitest`) for `apps/desktop`; React + TanStack Router (`vitest`) for `apps/web`; Flutter 3.38.5 for `apps/mobile`.

**Spec:** `docs/superpowers/specs/2026-11-27-phone-posting-pickers-usage-about-design.md` (Part 2, plus "Decisions" and "My calls").

## Global Constraints

- Flutter app is `apps/mobile` (Flutter 3.38.5). Mobile test command: from `apps/mobile`, `flutter test <path>`. The full mobile suite (`flutter test`) has a known baseline of 31 failures, all in `test/live/*` and `test/core/remote_transport_test.dart`; it must not get worse.
- Phone bridge is `apps/remote-gateway`. Its test command (package.json `test`): from `apps/remote-gateway`, `node --test ./test/*.test.js`; one file: `node --test test/<file>.test.js`.
- Desktop server `apps/server`, contracts `packages/contracts`, desktop UI `apps/web` (from `apps/web`: `bun run test <path>`, `bun run typecheck`), Electron `apps/desktop` (from `apps/desktop`: `bun run test <path>`, `bun run typecheck`).
- Never run root `bun fmt`. Format only touched files: JS/TS with `bunx oxfmt <files>` from the repo root; Dart with `dart format <files>` from `apps/mobile`.
- Commit steps are written as "Checkpoint: commit (only if the user has asked for commits in this session)". The user commits only on request.
- Keep TextFields mounted across theme/glass toggles (wrappers always present, null painters instead of conditional wrappers).
- Light-theme glass helpers live in `apps/mobile/lib/core/presentation/djl_control_surface.dart` (`DjlControlSurface`, `DjlGlassPanel`, `djlMenuGlassSettings`). Reuse them for new surfaces.
- New strings go in `apps/mobile/lib/l10n/*.arb`. The real files are `app_en.arb` (template), `app_zh.arb` (zh-Hans), `app_zh_Hant.arb`, `app_ja.arb`, `app_ko.arb`, `app_es.arb` (es-419), `app_fr.arb`. Regenerate with `flutter gen-l10n` from `apps/mobile` (`generate: true` in pubspec, `l10n.yaml`); the generated `lib/l10n/app_localizations*.dart` are checked in. Short feature strings are translated in all seven.
- Guests: `apps/remote-gateway/src/guest-scope.js` is default-deny. Each new bridge method gets a test proving guests are refused.
- Capability flags: the bridge's `initialize` response (`electron-app-server-adapter.js:648-657`, next to `djlGroups`) carries capability flags. This part adds `djlUsage`. Part 3 adds `djlComposerCatalog`, Part 4 adds `djlMultiPost`. The phone gates each feature on its flag. When `djlUsage` is missing, usage falls back to today's card (`PairedUsageCard` on `account/rateLimits/read`), which keeps working for older phones.
- Cross-plan interface, owned here, fixed names: bridge method `djl/desktop/openScreen` with params `{screen: 'aiAccountSignIn' | 'multipostAccounts', provider?: string, accountId?: string, workspaceRoot?: string}` returning `{opened: boolean}`, and the Dart helper `DesktopController.openScreenOnComputer(String screen, {String? provider, String? accountId, String? workspaceRoot})`. Part 4 consumes these without redefining them.
- Paired computer only. Nothing here is offered in DJL Cloud mode.
- The bridge stays thin. It calls existing server WS methods and returns their data mostly unshaped. Display logic lives in Dart and mirrors `usageRing.ts`.
- Rows are never merged across accounts. Codex "Weekly" and Claude "Weekly" stay separate.

## Review Focus

1. **One desktop source fails or is missing on an older server** (for example `codingPlans.list` throws, or `cloud.getStatus` times out). The other sources must still render, and the failed one is simply absent. Pinned in Task 1 (`djl/usage/read keeps the other sources when one fails`) and Task 6 (`derive tolerates null sources`).
2. **The same window label on several accounts** (Claude main "Weekly", Claude Work "Weekly", Codex "Weekly"). Each account keeps its own row. Pinned in Task 6 (`never merges same-named windows across accounts`) and Task 8 (`one card per account, each with its own Weekly row`).
3. **openScreen can't open anything.** This happens on a CLI-only bridge with no desktop window, or for multipostAccounts in a workspace with no chat. The bridge must answer `{opened: false}` and the phone must show the failure text, never "Finish signing in on your computer". Pinned in Task 3 (`openScreen answers opened false without a desktop or a thread`) and Task 8 (`sign in on computer reports when the computer could not open it`).
4. **Re-pairing a different computer while old entries are shown.** Accounts from computer A must never show under computer B, and actions must never target A. Pinned in Task 7 (`accounts mode clears entries when the paired computer changes`).
5. **Make active fails** (the account was removed on the desktop: "That account no longer exists."). The phone shows `usageMakeActiveFailed`, keeps the current entries and re-reads. Pinned in Task 7 (`setActiveAiAccount surfaces failure and re-reads`).

---

## File Structure

| File | Responsibility |
| --- | --- |
| `apps/remote-gateway/src/electron-app-server-adapter.js` (modify) | `djlUsage` flag; `djl/usage/read`, `djl/accounts/setActive`, `djl/desktop/openScreen` cases and their functions |
| `apps/remote-gateway/src/codex-transport.js`, `src/bridge.js` (modify) | Pass `onOpenScreenRequested` from `startBridge` to the adapter |
| `apps/remote-gateway/test/electron-app-server-adapter.test.js`, `test/guest-scope.test.js` (modify) | Bridge method tests and guest refusal |
| `apps/desktop/src/remoteGatewayChild.ts`, `src/remoteGatewayRuntime.ts`, `src/main.ts` (modify) | Gateway child → main `open-screen` message → renderer menu action |
| `apps/web/src/lib/remoteOpenScreen.ts` (create) + `.test.ts` | Parse the menu action and build the navigation target; read sign-in search params |
| `apps/web/src/routes/_chat.tsx`, `components/settings/CliAccountsSettingsPanel.tsx`, `components/settings/HarnessAccountsPanel.tsx` (modify) | Navigate on the action; auto-start the requested sign-in once |
| `apps/mobile/lib/features/settings/domain/rate_limits.dart` (create) | Port of `rateLimits.ts` parts: label normalisation, live-limit extraction, merge, visible rows, reset countdown |
| `apps/mobile/lib/features/settings/domain/usage_ring.dart` (create) | Port of `deriveUsageRingEntries`, plus signed-out rows and the `djl/usage/read` payload decoder |
| `apps/mobile/lib/features/settings/presentation/paired_usage_controller.dart` (modify) | Accounts mode: reads `djl/usage/read`, holds entries, notice/error |
| `apps/mobile/lib/features/desktop/presentation/desktop_controller.dart` (modify) | `supportsUsage`, `setActiveAiAccount`, `openScreenOnComputer` |
| `apps/mobile/lib/features/settings/presentation/usage_accounts_card.dart` (create) | New glass card, account actions sheet |
| `apps/mobile/lib/features/settings/presentation/local_settings_page.dart` (modify) | Pick new vs old card; pull to refresh |
| `apps/mobile/assets/agents/copilot.svg`, `djlCloud.svg` (create); `desktop_model_panel.dart` (modify) | Provider marks |

---

### Task 1: Bridge `djl/usage/read` and the `djlUsage` flag

**Files:**
- Modify: `apps/remote-gateway/src/electron-app-server-adapter.js:33-39` (constants), `:648-657` (initialize), `:646-711` (switch), next to `readRateLimits` at `:948-972`
- Test: `apps/remote-gateway/test/electron-app-server-adapter.test.js` (use `createDiscoveryTransport` at `:1701`), `apps/remote-gateway/test/guest-scope.test.js:61-98`

**Interfaces:**
- Produces: bridge method `djl/usage/read`, params `{forceRefresh?: boolean}`, result:
  ```
  {
    providerUsage: ServerProviderUsageSnapshot[] | null,      // server.listProviderUsage, all statuses and fields
    providerStatuses: {provider, status, available, authStatus, authLabel?}[] | null, // server.getConfig().providers, these fields only
    cliAccounts: CliAccountSummary[] | null,                   // cliAccounts.list().accounts
    cliAccountUsage: CliAccountUsage[] | null,                 // cliAccounts.usage({forceRefresh}).usage
    cliAccountSettings: {accounts: {id, provider, name}[], active: {claudeAgent?, codex?}, autoSwitch: boolean} | null, // server.getSettings().cliAccounts, `dir` dropped
    harnessAccounts: HarnessAccount[] | null,                  // harnesses.listAccounts().accounts
    codingPlans: {planId, connected}[] | null,                 // codingPlans.list().plans, keyHint dropped
    cloud: CloudAccountStatus | null,                          // cloud.getStatus()
    liveRateLimitActivities: {kind, createdAt, payload}[],     // see step 3
    errors: Record<string, string>                             // source name → error message, one per failed source
  }
  ```
- Produces: `initialize` capabilities gain `djlUsage: true`.

- [ ] **Step 1: Write the failing tests**

In `electron-app-server-adapter.test.js`:
- `djl/usage/read returns every usage source the desktop popover uses`. Handlers for `server.listProviderUsage` (one `ok` codex snapshot with `usageLines` and `planName`, one `needs-auth` claudeAgent snapshot), `cliAccounts.list`, `cliAccounts.usage`, `server.getSettings` (with `cliAccounts.accounts[0].dir: "/secret"`), `harnesses.listAccounts`, `codingPlans.list` (with `keyHint: "abcd"`) and `cloud.getStatus`. Assert:
  - `providerUsage` deep-equals the handler output, so the needs-auth snapshot and `usageLines` survive;
  - `cliAccountSettings.accounts[0]` has no `dir`;
  - `codingPlans[0]` has no `keyHint`;
  - `errors` deep-equals `{}`.
- `djl/usage/read passes forceRefresh to provider and account usage`. Send `{forceRefresh: true}`. Assert the `server.listProviderUsage` and `cliAccounts.usage` payloads both carry `forceRefresh: true`.
- `djl/usage/read keeps the other sources when one fails`. The `codingPlans.list` handler throws `new Error("boom")`. Assert `codingPlans === null`, `errors.codingPlans === "boom"`, and that `providerUsage` is still present.
- `djl/usage/read returns the newest live rate-limit activities`. An `orchestration.getSnapshot` handler returns threads that carry `account.rate-limits.updated` and `account.rate-limited` activities plus an unrelated `tool.updated`. Assert that only the two rate-limit kinds come back, newest `createdAt` first, as `{kind, createdAt, payload}`.
- `initialize advertises djlUsage`. Assert `result.capabilities.djlUsage === true`.

In `guest-scope.test.js`, add `"djl/usage/read"`, `"djl/accounts/setActive"` and `"djl/desktop/openScreen"` to the denied-method loop at `:73-95`. Add a test `a lent agent cannot read usage, switch accounts or open screens` that asserts `guestAdapterRequest(agentScope, method, {})` is `{kind: "deny"}` for the same three methods.

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd apps/remote-gateway && node --test test/electron-app-server-adapter.test.js test/guest-scope.test.js`
Expected: the new adapter tests FAIL with "DJL Electron does not support remote method: djl/usage/read". The guest tests already PASS, because the scope is default-deny. They pin that behaviour.

- [ ] **Step 3: Implement `readDesktopUsage(params)` in the adapter and add `case "djl/usage/read"`**

- Add the tag constants `SERVER_GET_CONFIG`, `SERVER_GET_SETTINGS`, `CLI_ACCOUNTS_LIST`, `CLI_ACCOUNTS_USAGE`, `HARNESSES_LIST_ACCOUNTS`, `CODING_PLANS_LIST` and `CLOUD_GET_STATUS`, using the tag strings from `packages/contracts/src/ws.ts:295-348`.
- Run every source with `Promise.allSettled`. A rejected source becomes `null` plus `errors[name] = error.message`.
- Live limits come from `rpc.request(ORCHESTRATION.getSnapshot, {})` directly, not from `readSnapshot()`, so a usage read never subscribes to threads. Collect the activities of every thread in `snapshot.threads` (skip deleted and archived threads) whose kind is `account.rate-limits.updated` or `account.rate-limited`. Sort them by `createdAt` descending and keep the newest 50.
- Add `djlUsage: true` to `initialize`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd apps/remote-gateway && node --test test/electron-app-server-adapter.test.js test/guest-scope.test.js`
Expected: PASS. Then run the whole bridge suite, `node --test ./test/*.test.js`. Expected: no new failures.

- [ ] **Step 5: Format, then checkpoint**

`bunx oxfmt apps/remote-gateway/src/electron-app-server-adapter.js apps/remote-gateway/test/electron-app-server-adapter.test.js apps/remote-gateway/test/guest-scope.test.js`
Checkpoint: commit (only if the user has asked for commits in this session).

---

### Task 2: Bridge `djl/accounts/setActive`

**Files:**
- Modify: `apps/remote-gateway/src/electron-app-server-adapter.js` (switch at `:646-711`)
- Test: `apps/remote-gateway/test/electron-app-server-adapter.test.js`

**Interfaces:**
- Produces: bridge method `djl/accounts/setActive`, params `{provider: 'claudeAgent' | 'codex', id: string}`. It returns `cliAccounts.setActive`'s result unshaped (`{accounts: CliAccountSummary[]}`).

- [ ] **Step 1: Write the failing tests**
  - `djl/accounts/setActive forwards provider and id to cliAccounts.setActive`. Assert that the recorded payload is `{provider: "codex", id: "work"}` and that the result equals the handler's `{accounts: [...]}`.
  - `djl/accounts/setActive refuses an unknown provider or a malformed id`. With `{provider: "cursor", id: "x"}` and `{provider: "codex", id: "../x"}`, the response has an `error`, and `cliAccounts.setActive` is never called.
  - `djl/accounts/setActive reports the desktop's refusal`. The handler throws `new Error("That account no longer exists.")`. Assert `error.message` is that text.

- [ ] **Step 2: Run to verify they fail**: `node --test test/electron-app-server-adapter.test.js`. Expected: FAIL with "does not support remote method".

- [ ] **Step 3: Implement `setActiveCliAccount(params)`**

Validate `provider` against `new Set(["claudeAgent", "codex"])` and `id` against `/^[a-zA-Z0-9_-]{1,80}$/` (the `CliAccountId` pattern in `packages/contracts/src/settings.ts:179`). Otherwise throw `new Error("DJL account request is invalid.")`. Then return `rpc.request("cliAccounts.setActive", {provider, id})`.

- [ ] **Step 4: Run to verify they pass** (same command). Expected: PASS.

- [ ] **Step 5: Format touched files with oxfmt.** Checkpoint: commit (only if the user has asked for commits in this session).

---

### Task 3: `djl/desktop/openScreen` from the bridge to Electron main

**Files:**
- Modify: `apps/remote-gateway/src/electron-app-server-adapter.js` (factory options `:75-85`, switch)
- Modify: `apps/remote-gateway/src/codex-transport.js:13-30` (add `onOpenScreenRequested` and pass it as `openScreen`)
- Modify: `apps/remote-gateway/src/bridge.js:783-791` (`startBridge` option `onOpenScreenRequested = null`) and `:1010-1018` (pass it to `createCodexTransport`)
- Modify: `apps/desktop/src/remoteGatewayChild.ts:7-18` (interface) and `:116-137` (`onOpenScreenRequested` → `send({type: "open-screen", ...request})`)
- Modify: `apps/desktop/src/remoteGatewayRuntime.ts` (new pure helper) and `apps/desktop/src/main.ts`:
  - `:3728-3747`, the phone gateway child message handler;
  - `:3338-3349`, the guest child handler: drop `"open-screen"` next to `"open-thread"`.
- Test: `apps/remote-gateway/test/electron-app-server-adapter.test.js`, `apps/desktop/src/remoteGatewayRuntime.test.ts`

**Interfaces:**
- Produces (bridge, cross-plan): `djl/desktop/openScreen`, params `{screen: 'aiAccountSignIn' | 'multipostAccounts', provider?: string, accountId?: string, workspaceRoot?: string}`, returns `{opened: boolean}`.
- Produces (adapter option): `openScreen(request)`, where `request` is `{screen: "aiAccountSignIn", provider: string, accountId?: string}` or `{screen: "multipostAccounts", threadId: string}`.
- Produces (child → main IPC): `{type: "open-screen", screen, provider?, accountId?, threadId?}`.
- Produces (`remoteGatewayRuntime.ts`): `export function remoteOpenScreenMenuAction(message: unknown): string | null`. It returns `"remote-open-screen:" + new URLSearchParams({screen, ...})`, or null for anything invalid.
- Provider values the phone sends: `claudeAgent` / `codex` (with `accountId` for an extra account; omitted or `"default"` for the main login), any harness id (`cursor`, `gemini`, `copilot`, …), `codingPlan:<planId>`, and `djlCloud`.

- [ ] **Step 1: Write the failing bridge tests**
  - `openScreen sends an AI account sign-in to the desktop`. Pass `openScreen: (r) => calls.push(r)` into the transport. Request `{screen: "aiAccountSignIn", provider: "codex", accountId: "work"}`. Assert that `calls` deep-equals `[{screen: "aiAccountSignIn", provider: "codex", accountId: "work"}]` and the result is `{opened: true}`.
  - `openScreen opens MultiPost accounts on the newest chat of that workspace`. The fixture has two readable threads in `/a` with different `updatedAt` values and one in `/b`. Request `{screen: "multipostAccounts", workspaceRoot: "/a"}`. Assert that `calls[0]` is `{screen: "multipostAccounts", threadId: <newer /a thread id>}`. A thread matches a workspace by `worktreePath`, or by its project's `workspaceRoot` via `projectId`.
  - `openScreen answers opened false without a desktop or a thread`. With no `openScreen` option the result is `{opened: false}`. With `workspaceRoot: "/none"` the result is `{opened: false}` and nothing is called.
  - `openScreen refuses unknown screens and malformed values`. Each of these returns an error, and nothing is called:
    - `{screen: "settings"}`;
    - `{screen: "aiAccountSignIn"}` with no provider;
    - `provider: "a b"`;
    - `accountId: "../x"`.
  - `a guest gateway refuses usage, accounts and openScreen`. Build the transport with `guestScope: parseGuestScope({guestId: "abcdefgh", groupId: "g", threadId: "t", role: "chat", name: "n"})`. For each of the three methods, assert `error.message === "This is not available to guests."` and that no backend request with a `cliAccounts.*`, `server.listProviderUsage` or `openScreen` call was made.

- [ ] **Step 2: Write the failing desktop test** in `remoteGatewayRuntime.test.ts`, `describe("remoteOpenScreenMenuAction")`:
  - `{type: "open-screen", screen: "aiAccountSignIn", provider: "codex", accountId: "work"}` → `"remote-open-screen:screen=aiAccountSignIn&provider=codex&accountId=work"`;
  - `{type: "open-screen", screen: "multipostAccounts", threadId: "t-1"}` → `"remote-open-screen:screen=multipostAccounts&threadId=t-1"`;
  - each of these → `null`:
    - wrong `type`;
    - unknown screen;
    - provider longer than 80 characters or failing `/^[A-Za-z0-9:._-]+$/`;
    - multipostAccounts without a threadId.

- [ ] **Step 3: Run to verify they fail**
  - `cd apps/remote-gateway && node --test test/electron-app-server-adapter.test.js`. Expected: FAIL.
  - `cd apps/desktop && bun run test src/remoteGatewayRuntime.test.ts`. Expected: FAIL ("not a function").

- [ ] **Step 4: Implement**
  - Adapter:
    - add the `openScreen = null` factory option;
    - add `case "djl/desktop/openScreen": return openDesktopScreen(params)`;
    - validate `provider` with `/^[A-Za-z0-9:._-]{1,80}$/` and `accountId` with `/^[a-zA-Z0-9_-]{1,80}$/`;
    - resolve the multipost thread from `rpc.request(ORCHESTRATION.getSnapshot, {})` with `readableThreads`, newest `updatedAt` first. Without `workspaceRoot`, take the newest readable thread.
  - Thread the callback through `codex-transport.js` and `bridge.js`.
  - `remoteGatewayChild.ts`: forward the request as the IPC message.
  - `main.ts`: in the phone child handler, `const action = remoteOpenScreenMenuAction(record); if (action) { focusMainWindow(); mainWindow?.webContents.send(MENU_ACTION_CHANNEL, action); return; }`. In the guest child handler, return early for `type === "open-screen"`.

- [ ] **Step 5: Run to verify they pass**
  - Rerun the two commands from Step 3. Expected: PASS.
  - Then run `cd apps/desktop && bun run typecheck`. Expected: no errors.
  - Then run `cd apps/remote-gateway && node --test ./test/*.test.js`. Expected: no new failures.

- [ ] **Step 6: Format touched files with oxfmt.** Checkpoint: commit (only if the user has asked for commits in this session).

---

### Task 4: Desktop renderer opens the requested sign-in

**Files:**
- Create: `apps/web/src/lib/remoteOpenScreen.ts`, `apps/web/src/lib/remoteOpenScreen.test.ts`
- Modify: `apps/web/src/routes/_chat.tsx:494-515`. Add a second `onMenuAction` subscription with no action filter, as `notifications/taskCompletion.tsx:181-201` does.
- Modify: `apps/web/src/components/settings/CliAccountsSettingsPanel.tsx:159-328`, `apps/web/src/components/settings/HarnessAccountsPanel.tsx:73-` (around `startSignIn` at `:214`)

**Interfaces:**
- Consumes: the menu action string from Task 3 (`remote-open-screen:<URLSearchParams>`).
- Produces (`remoteOpenScreen.ts`):
  - `REMOTE_OPEN_SCREEN_PREFIX = "remote-open-screen:"`
  - `type RemoteOpenScreenRequest = {screen: "aiAccountSignIn"; provider: string; accountId: string | null} | {screen: "multipostAccounts"; threadId: string}`
  - `parseRemoteOpenScreenAction(action: string): RemoteOpenScreenRequest | null`
  - `remoteOpenScreenNavigation(request, nonce: string)`. It returns one of:
    - `{to: "/settings", search: {section: "accounts", signIn: provider, signInAccount?: accountId, signInNonce: nonce}}` for CLI and harness providers;
    - `{to: "/settings", search: {section: "accounts", target: SETTINGS_TARGETS.modelProviders}}` for `codingPlan:*`;
    - `{to: "/settings", search: {section: "accounts"}}` for `djlCloud`;
    - `{to: "/social/$socialThreadId", params: {socialThreadId: threadId}, search: {multipostView: "accounts"}}` for multipostAccounts.
  - `readRemoteSignInRequest(search: Record<string, unknown>): {provider: string; accountId: string | null; nonce: string} | null`

- [ ] **Step 1: Write the failing tests** (`remoteOpenScreen.test.ts`):
  - `parses an AI account sign-in and a MultiPost request`. Round-trip both strings from Task 3 Step 2.
  - `rejects other actions and incomplete requests`: `"open-settings"`, `"remote-open-screen:screen=x"`, and multipostAccounts without a threadId → `null`.
  - `routes CLI accounts, harnesses, coding plans, DJL Cloud and MultiPost`. Assert the five navigation targets above exactly. A main login (`accountId` null or `"default"`) yields no `signInAccount`.
  - `reads a sign-in request from the settings search only with provider and nonce`.

- [ ] **Step 2: Run to verify they fail**: `cd apps/web && bun run test src/lib/remoteOpenScreen.test.ts`. Expected: FAIL (module not found).

- [ ] **Step 3: Implement the helper, the route handler and the two panels**
  - `_chat.tsx`: on a parsed action, call `navigate(remoteOpenScreenNavigation(request, String(Date.now())))`.
  - `CliAccountsSettingsPanel`: read `useSearch({strict: false})` through `readRemoteSignInRequest`. When `provider` is `claudeAgent` or `codex`, `accountId` is non-default and the account is in `accounts.data`, call `setSignIn(account)` once per nonce. Keep the handled nonce in a `useRef`.
  - `HarnessAccountsPanel`: when `provider` is a known harness id and the request is for the main login, and its account is installed, enabled and not `incompatible`, call `startSignIn({harness}, label)` once per nonce. Otherwise do nothing; the section is already on screen.

- [ ] **Step 4: Run to verify**: `bun run test src/lib/remoteOpenScreen.test.ts` PASS, then `bun run typecheck` with no errors.

- [ ] **Step 5: Format touched files with oxfmt.** Checkpoint: commit (only if the user has asked for commits in this session).

---

### Task 5: Phone strings and provider marks

**Files:**
- Modify: `apps/mobile/lib/l10n/app_en.arb`, `app_zh.arb`, `app_zh_Hant.arb`, `app_ja.arb`, `app_ko.arb`, `app_es.arb`, `app_fr.arb`. Regenerate `lib/l10n/app_localizations*.dart`.
- Create: `apps/mobile/assets/agents/copilot.svg` from the desktop's `CopilotIcon` (`apps/web/src/components/Icons.tsx:432-444`, `currentColor` → `#000000`).
- Create: `apps/mobile/assets/agents/djlCloud.svg`, the DJL mark copied from `apps/ios/DJL/Assets.xcassets/djl-outline.imageset/djl-svg.svg`.
- Modify: `apps/mobile/lib/features/desktop/presentation/desktop_model_panel.dart:18-33`. Add `'copilot'` and `'djlCloud'` to `_providerMarks`; both stay inked (not in `_colourMarks`).
- Test: `apps/mobile/test/l10n/usage_strings_test.dart` (create)

**Interfaces:**
- Produces these arb keys. Reuse the existing `settingsUsageWeekly` and `settingsUsageLeft(percent)`. The en / zh-Hans / zh-Hant values match the desktop's `settings.usage.*` and `settings.aiAccounts.*`:

| key | en | zh-Hans | zh-Hant |
| --- | --- | --- | --- |
| `usageWindowFiveHours` | 5h | 5 小时 | 5 小時 |
| `usageWindowCurrent` | Current | 当前 | 目前 |
| `usageResetsInDaysHours(days, hours)` | Resets in {days}d {hours}h | {days} 天 {hours} 小时后重置 | {days} 天 {hours} 小時後重設 |
| `usageResetsInHoursMinutes(hours, minutes)` | Resets in {hours}h {minutes}m | {hours} 小时 {minutes} 分钟后重置 | {hours} 小時 {minutes} 分鐘後重設 |
| `usageResetsInMinutes(minutes)` | Resets in {minutes}m | {minutes} 分钟后重置 | {minutes} 分鐘後重設 |
| `usageResetsSoon` | Resets soon | 即将重置 | 即將重設 |
| `usageMainAccount` | Main account | 主账户 | 主要帳戶 |
| `usageInUse` | In use | 使用中 | 使用中 |
| `usageStatusSignedIn` / `usageStatusNotSignedIn` | Signed in / Not signed in | 已登录 / 未登录 | 已登入 / 未登入 |
| `usageStatusUnsupported` / `usageStatusUnavailable` | Unsupported / Unavailable | 不支持 / 不可用 | 不支援 / 無法使用 |
| `usageNoLimitData` | No limit data | 未提供限额数据 | 未提供限制資料 |
| `usageSource(source)` | Usage source: {source} | 用量来源：{source} | 用量來源：{source} |
| `usageCredits(credits)` | {credits} credits available | 可用积分 {credits} | 可用點數 {credits} |
| `usageAccountsFooter` | Every AI subscription signed in on your computer. | 你电脑上登录的所有 AI 订阅。 | 你電腦上登入的所有 AI 訂閱。 |
| `usageMakeActive` | Make active | 设为使用中 | 設為使用中 |
| `usageSignInOnComputer` | Sign in on computer | 在电脑上登录 | 在電腦上登入 |
| `usageFinishSignIn` | Finish signing in on your computer. | 请在电脑上完成登录。 | 請在電腦上完成登入。 |
| `usageOpenOnComputerFailed` | Couldn't open DJL on your computer. Open DJL there to sign in. | 无法在电脑上打开 DJL。请在电脑上打开 DJL 后登录。 | 無法在電腦上開啟 DJL。請在電腦上開啟 DJL 後登入。 |
| `usageMakeActiveFailed` | Couldn't switch accounts. Try again. | 无法切换账户，请重试。 | 無法切換帳戶，請重試。 |
| `desktopFeatureNeedsUpdate` | Update DJL on your computer to use this | 请更新电脑上的 DJL 后使用此功能 | 請更新電腦上的 DJL 後使用此功能 |

  `desktopFeatureNeedsUpdate` is shared: Parts 3 and 4 reuse it rather than adding their own. Translate every key in ja, ko, es and fr too.

- [ ] **Step 1: Write the failing test** `usage strings match the desktop in en and Chinese`. Use `lookupAppLocalizations(const Locale('zh'))`, then check `usageMainAccount == '主账户'`, `usageSource('x') == '用量来源：x'`, `usageResetsInDaysHours(2, 3) == '2 天 3 小时后重置'`. Check zh_Hant `usageInUse == '使用中'`, and that every one of the seven locales has a non-empty `usageSignInOnComputer`.
- [ ] **Step 2: Run to verify it fails**: `cd apps/mobile && flutter test test/l10n/usage_strings_test.dart`. Expected: compile error (getter not defined).
- [ ] **Step 3: Add the keys** (with `@key` placeholder blocks for the parameterised ones) and the two SVGs and the mark set. Run `flutter gen-l10n`.
- [ ] **Step 4: Run to verify**: `flutter test test/l10n/usage_strings_test.dart test/l10n/locales_test.dart`. Expected: PASS.
- [ ] **Step 5: `dart format` the touched Dart files.** Checkpoint: commit (only if the user has asked for commits in this session).

---

### Task 6: Dart port of `rateLimits.ts` and `deriveUsageRingEntries`

**Files:**
- Create: `apps/mobile/lib/features/settings/domain/rate_limits.dart`, `apps/mobile/lib/features/settings/domain/usage_ring.dart`
- Test: `apps/mobile/test/features/settings/rate_limits_test.dart`, `apps/mobile/test/features/settings/usage_ring_test.dart`

**Interfaces:**
- Consumes: Task 5 strings through the global `appStrings` (as `paired_usage.dart` does), and the Task 1 payload shape.
- Produces (`rate_limits.dart`):
  - `class RateLimitWindow {String window; double? usedPercent; double? utilization; DateTime? resetsAt; int? windowDurationMins;}`
  - `class ProviderRateLimit {String provider; DateTime updatedAt; List<RateLimitWindow> limits; String? status;}`
  - `String normalizeRateLimitLabel(String? label, [int? windowDurationMins])`: a port of `rateLimits.ts:104-139`.
  - `List<ProviderRateLimit> deriveAccountRateLimits(List<Map<String, dynamic>> activities, {required DateTime now})`: a port of `rateLimits.ts:65-327`, including the by-id, array, Codex, Claude and fallback extractors and the upcoming-reset filter. It takes the bridge's `liveRateLimitActivities`.
  - `List<ProviderRateLimit> mergeProviderRateLimits(List<ProviderRateLimit> preferred, List<ProviderRateLimit> fallback)`: a port of `:459-547`.
  - `class UsageLimitRow {String id; String label; int remainingPercent; DateTime? resetsAt; int? windowDurationMins; UsageTone tone;}` with `enum UsageTone {healthy, warning, danger}`. The tone is `danger` at ≤ 10, `warning` at ≤ 25, otherwise `healthy`. The label is translated: `5h` → `usageWindowFiveHours`, `Weekly` → `settingsUsageWeekly`, `Current` → `usageWindowCurrent`; anything else stays as it is.
  - `List<UsageLimitRow> deriveUsageLimitRows(List<ProviderRateLimit> rateLimits)`: a port of `deriveVisibleRateLimitRows` (`:329-378`) plus the tone and label.
  - `String usageResetCountdown(DateTime resetsAt, {required DateTime now})`: a port of `formatRateLimitResetCountdown` (`:392-415`).
- Produces (`usage_ring.dart`):
  - `class UsageReadPayload` with `factory UsageReadPayload.fromJson(Map<String, dynamic>)`. It has one nullable field per Task 1 source: `providerUsage`, `providerStatuses`, `cliAccounts`, `cliAccountUsage`, `cliAccountSettings`, `harnessAccounts`, `codingPlans`, `cloud`, `liveRateLimitActivities`. Unknown or malformed parts decode to null or empty, never throw.
  - `class UsageRingEntry {String key; String provider; String? accountId; String name; bool? inUse; String? planName; String status; bool cliSignedIn; List<UsageLimitRow> rows; List<({String label, String value, String? subtitle})> usageLines; String? credits; String? source;}`. `accountId` is null for a provider's main login and the account id for an extra account; this is the one addition to the desktop shape, used by the account actions.
  - `class UsageSignedOutRow {String key; String provider; String? accountId; String name;}`
  - `({List<UsageRingEntry> entries, List<UsageSignedOutRow> signedOut}) deriveUsageAccounts(UsageReadPayload payload, {required String mainLabel, required DateTime now})`
  - `const usageProviderOrder = ['codex', 'claudeAgent', 'cursor', 'gemini']` (`PROVIDER_USAGE_PROVIDERS`), and `providerDisplayName(String provider)` with the names from `packages/contracts/src/model.ts:1286-1306`, falling back to the raw id.
  - `String codingPlanName(String planId)`, using the names in `packages/contracts/src/codingPlans.ts:76-150`: Z.AI Coding Plan, Zhipu GLM Coding Plan, Kimi For Coding, MiniMax Coding Plan. Falls back to the raw id.

`entries` follows `usageRing.ts:162-242` exactly:
- DJL Cloud first, when signed in and not `session_expired`; 5h/Weekly from `usage.windows`, credits from `credits.display.total`.
- Then `usageProviderOrder` providers from `providerUsage`, with the extra accounts from `cliAccountSettings` and `cliAccountUsage` named `"<Provider> · <account name>"`. The main login is named `"<Provider> · <mainLabel>"` only when extras exist. `inUse` comes from `active`. Live limits apply only to the in-use account, and only when the snapshot is `ok`.
- Then signed-in agents from `providerStatuses` that report no usage. Skip `djlCloud`, `group` and the usage providers.
- Then (a phone addition, keyed `codingPlan:<planId>`) every connected coding plan as an `ok` entry with no rows, named `codingPlanName(planId)`, provider `codingPlan:<planId>`.

`signedOut` (a phone addition: "Signed-out accounts appear as a single row"):
- extra CLI accounts from `cliAccounts` with `status == 'signedOut'`;
- harness accounts with `installed && enabled && status == 'required'` whose provider has no entry yet;
- usage entries whose `status == 'needs-auth' && !cliSignedIn`, moved out of `entries` into a row.

- [ ] **Step 1: Write the failing tests.** Port these from `apps/web/src/lib/rateLimits.test.ts:30-95` and `usageRing.test.ts:74-307, 332-382`, keeping the desktop test names and values (fix `now` to `2099-04-08T18:00:00Z`):
  - `derives live limits from rate-limit activities across chats`: Codex 92% 5h, plus Claude `seven_day` utilisation 0.4 → Weekly 40, status `allowed`.
  - `returns an empty list with no activities`.
  - `uses whichever of the snapshot or the live turn limits is newer, per window`.
  - `ignores live limits for a provider whose snapshot is not ok`.
  - `folds DJL Cloud windows and credits in`.
  - `omits DJL Cloud when signed out or the session expired`.
  - `gives a window with a zero limit no row instead of a made-up percentage`.
  - `reports a fully used limit as zero left`.
  - `keeps errored providers listed`.
  - `lists signed-in agents without limit data and never gives them a number`.
  - `trusts the CLI's own sign-in over a usage fetch that could not read its token`.
  - `has nothing to show before any data arrives`.
  - `lists every account of a provider by name and marks the one in use`: keys and names `[['claudeAgent', 'Claude · Main account', false], ['claudeAgent:claude-work', 'Claude · Work', true]]`, with `accountId` null and `'claude-work'`.
  - `keeps the plain provider name when there are no extra accounts`.

  Phone-only tests:
  - `never merges same-named windows across accounts`: Claude main and Work both have Weekly; Codex has Weekly; there are 3 entries, each with exactly one `Weekly` row and its own percent.
  - `normalizes labels like the desktop`: `five_hour` → `5h`, `seven_day_opus` → `Opus`, and 10080 minutes → `Weekly`.
  - `counts down resets like the desktop`: +2d3h → `usageResetsInDaysHours(2, 3)`, and a past time → `usageResetsSoon`.
  - `lists signed-out accounts as single rows without duplicating a provider`: harness `cursor` `required` → a row; harness `codex` `required` while a codex entry exists → no row; extra CLI `signedOut` → a row with its `accountId`.
  - `connected coding plans show as signed-in entries`.
  - `derive tolerates null sources`: `UsageReadPayload.fromJson({'providerUsage': null, 'errors': {'cloud': 'x'}})` → empty entries, no throw.
- [ ] **Step 2: Run to verify they fail**: `cd apps/mobile && flutter test test/features/settings/rate_limits_test.dart test/features/settings/usage_ring_test.dart`. Expected: compile errors (files missing).
- [ ] **Step 3: Implement both files.** Leave the desktop's pace marker out: the spec's phone UI does not show pace.
- [ ] **Step 4: Run to verify they pass** (same command). Expected: PASS.
- [ ] **Step 5: `dart format` the four files.** Checkpoint: commit (only if the user has asked for commits in this session).

---

### Task 7: Controller: capability flag, accounts mode and account actions

**Files:**
- Modify: `apps/mobile/lib/features/settings/presentation/paired_usage_controller.dart`
- Modify: `apps/mobile/lib/features/desktop/presentation/desktop_controller.dart`:
  - `:196-202`, the `usage` constructor: add the accounts reader;
  - `:913-916`, the fields: add `supportsUsage`;
  - `:1564-1576`, the initialize capabilities: read `djlUsage`;
  - new methods near `continueOnDesktop`-style helpers.
- Test: `apps/mobile/test/features/settings/paired_usage_controller_test.dart` (extend), `apps/mobile/test/features/settings/usage_accounts_wiring_test.dart` (create, built like `paired_usage_wiring_test.dart` with `ReasoningTransport` / `reasoningDesktop` from `test/features/desktop_reasoning_controller_test.dart:28-112`, overriding `request` to answer `initialize` with `{'capabilities': {'djlUsage': true}}` and `djl/*` methods)

**Interfaces:**
- Consumes: `UsageReadPayload`, `deriveUsageAccounts` (Task 6).
- Produces:
  - `PairedUsageController(read, {Future<Map<String, dynamic>> Function(Map<String, dynamic>)? readAccounts})`;
  - `void setAccountsMode(bool on)`: switching it resets the read like `accountChanged()`;
  - `bool get accountsMode`;
  - `UsageReadPayload? get accounts`;
  - `List<UsageRingEntry> get entries` and `List<UsageSignedOutRow> get signedOut`, derived with `mainLabel: appStrings.usageMainAccount` and `now: DateTime.now()`;
  - `Future<void> refresh({bool force = false})`: in accounts mode it calls `readAccounts(force ? {'forceRefresh': true} : {})`;
  - `String? notice` (set by the actions below, cleared on the next refresh);
  - `void report(String message)`: sets `error` to `message` without clearing entries, then notifies;
  - `void noteSignInStarted()` (sets `notice = usageFinishSignIn` and a flag so `refreshAfterResume()` forces one read);
  - `Future<void> refreshAfterResume()`.
- Produces (`DesktopController`):
  - `bool supportsUsage = false`;
  - `Future<void> setActiveAiAccount(String provider, String accountId)`: calls `djl/accounts/setActive {provider, id}` and then `usage.refresh(force: true)`. On `RemoteRpcException` it calls `usage.report(appStrings.usageMakeActiveFailed)`, keeps the entries and still re-reads;
  - `Future<bool> openScreenOnComputer(String screen, {String? provider, String? accountId, String? workspaceRoot})`: calls `djl/desktop/openScreen` with only the non-null keys and returns `result['opened'] == true`. It returns false on any exception and never throws. This is the cross-plan helper; Part 4 calls it with `'multipostAccounts', workspaceRoot: …`.

- [ ] **Step 1: Write the failing tests**
  - `accounts mode reads djl/usage/read and derives one entry per account`: the controller's `entries.map((e) => e.key)` equals the expected keys from a payload fixture.
  - `pull to refresh forces a fresh read`: `refresh(force: true)` passes `{'forceRefresh': true}`.
  - `accounts mode clears entries when the paired computer changes`: bind to mac A, read, bind to mac B → `entries` is empty and `stale` is false.
  - `a desktop without djlUsage keeps the old rate-limit card`: `initialize` without the flag → `desktop.supportsUsage == false`, `usage.accountsMode == false`, and the only usage call is `account/rateLimits/read`.
  - `a desktop with djlUsage switches the card to accounts`: `supportsUsage == true`, `usage.accountsMode == true`, and the call is `djl/usage/read`.
  - `setActiveAiAccount sends provider and id, then re-reads`: the calls contain `{'method': 'djl/accounts/setActive', 'params': {'provider': 'codex', 'id': 'work'}}`, followed by `djl/usage/read` with `forceRefresh: true`.
  - `setActiveAiAccount surfaces failure and re-reads`: the transport throws `RemoteRpcException` → `usage.error == appStrings.usageMakeActiveFailed`, and the earlier entries are kept until the re-read answers.
  - `openScreenOnComputer passes only the given keys and reads opened`: `openScreenOnComputer('aiAccountSignIn', provider: 'gemini')` sends params `{'screen': 'aiAccountSignIn', 'provider': 'gemini'}` and returns true for `{'opened': true}`. It returns false for `{'opened': false}` and when the request throws.
- [ ] **Step 2: Run to verify they fail**: `cd apps/mobile && flutter test test/features/settings/paired_usage_controller_test.dart test/features/settings/usage_accounts_wiring_test.dart`. Expected: compile errors.
- [ ] **Step 3: Implement.** Keep the existing bind/lease/revision logic and use it for both modes. `applyUpdate` keeps touching only the legacy buckets. After initialize, call `usage.setAccountsMode(supportsUsage)` and set `supportsUsage = false` in the capability-less fallback branch.
- [ ] **Step 4: Run to verify they pass** (same command, plus the existing `test/features/settings/paired_usage_wiring_test.dart`). Expected: PASS.
- [ ] **Step 5: `dart format` the touched files.** Checkpoint: commit (only if the user has asked for commits in this session).

---

### Task 8: The rebuilt usage card

**Files:**
- Create: `apps/mobile/lib/features/settings/presentation/usage_accounts_card.dart`
- Modify: `apps/mobile/lib/features/settings/presentation/local_settings_page.dart`:
  - `:53`, the `CustomScrollView`: add a first sliver `CupertinoSliverRefreshControl(onRefresh: () => desktop.usage.refresh(force: true))`, with the indicator style from `desktop_overview.dart:1476-1490`;
  - `:124-128`: render `UsageAccountsCard(desktop: desktop)` when `desktop.usage.accountsMode`, else `PairedUsageCard(controller: desktop.usage)`.
- Test: `apps/mobile/test/features/settings/usage_accounts_card_test.dart` (create, `show()` harness as in `paired_usage_widget_test.dart:17-30`, light and dark `djlTheme`)

**Interfaces:**
- Consumes: `PairedUsageController` accounts API and `DesktopController.setActiveAiAccount` / `openScreenOnComputer` (Task 7), `DesktopProviderMark` (`desktop_model_panel.dart:754`), `SettingsGroup`, `DjlControlSurface.card`, `DjlGlassPanel`, `showDjlSheet` (`lib/core/presentation/djl_dialog.dart:119`), and the Task 5 strings.
- Produces: `class UsageAccountsCard extends StatefulWidget {const UsageAccountsCard({super.key, required this.desktop}); final DesktopController desktop;}`. On `AppLifecycleState.resumed` it calls `usage.refreshAfterResume()`, mirroring the observer in `paired_usage_card.dart:18-62`.

**Layout:**
- Card shell:
  - `SettingsGroup(title: settingsUsage, footer: usageAccountsFooter)`;
  - inside it, one `DjlControlSurface.card` per entry, 10 px apart.
- Header row of each card:
  - `DesktopProviderMark(provider, label: name, size: 18)`. For `codingPlan:*` it falls back to the monogram;
  - the name (`settingsTextStyle`, 15, w600, ellipsis);
  - an `usageInUse` badge when `inUse == true` (green dot pill);
  - right-aligned, the status pill. It follows `statusPill` from `ProviderUsageSettingsPanel.tsx:65-95`:
    - `needs-auth` shows `usageStatusSignedIn` when `cliSignedIn`, else `usageStatusNotSignedIn`;
    - `unsupported` shows `usageStatusUnsupported`;
    - `error` shows `usageStatusUnavailable`;
    - otherwise the pill is the `planName` when present.
- Each limit row:
  - the window label;
  - `settingsUsageLeft(remainingPercent)`;
  - a bar showing the remaining percent, coloured by tone: emerald, amber, red;
  - `usageResetCountdown` in small text.
- Under the limits:
  - the usage lines as `label … value`;
  - `usageCredits`;
  - `usageNoLimitData` when `status == 'ok'` and nothing else shows;
  - `usageSource(source)` at 11 px, muted.
- All text uses the normal UI font. No `codeFamily`/monospace anywhere in the card.
- Signed-out rows: a single compact tappable row inside one `DjlControlSurface.card`, as mark + name + `usageStatusNotSignedIn`.
- Message lines: when `usage.notice` or `usage.error` is set, a muted line above the cards.
- Actions sheet: tapping a card or row opens `showDjlSheet` with a `DjlGlassPanel` holding these choices:
  - `usageMakeActive` appears only when `provider` is `claudeAgent` or `codex`, the entry is signed in, and `inUse == false`. It calls `setActiveAiAccount(provider, accountId ?? 'default')`;
  - `usageSignInOnComputer` is always shown. It calls `openScreenOnComputer('aiAccountSignIn', provider: provider, accountId: accountId)`. On `true` it calls `usage.noteSignInStarted()`; on `false` it calls `usage.report(usageOpenOnComputerFailed)`.
- Empty and loading states reuse `settingsUsageLoading`, `settingsUsageConnect` and `settingsUsageLoadFailed`.

- [ ] **Step 1: Write the failing widget tests**
  - `one card per account, each with its own Weekly row`: a payload with Claude main + Work and Codex → three cards, `find.text('Claude · Main account')`, `find.text('Claude · Work')`, `find.text('Codex')`, and three Weekly labels.
  - `shows in use, plan, credits, token totals and source`: find `usageInUse`, `'Max'`, `usageCredits('1,200')`, a usage line `'24h'`/`'12K tokens'`, and `usageSource('oauth')`.
  - `signed-out accounts are a single row`: a harness `cursor` `required` → one row with `usageStatusNotSignedIn` and no bar under it.
  - `make active calls the desktop for a spare account only`: tap Work (not in use) → the sheet shows `usageMakeActive`; tapping it records `djl/accounts/setActive`. Tapping the in-use account → the sheet has no `usageMakeActive`.
  - `sign in on computer shows the finish notice`: `{'opened': true}` → `find.text(usageFinishSignIn)`.
  - `sign in on computer reports when the computer could not open it`: `{'opened': false}` → `find.text(usageOpenOnComputerFailed)`, and `usageFinishSignIn` is absent.
  - `uses the UI font, never monospace`: no `Text` in the card has `fontFamily == DjlAppearance.of(context).font.codeFamily`.
  - `renders in light and dark without overflow at 1.3x text`.
  - `pull to refresh forces a read`: drag the settings page down and assert the next call is `djl/usage/read` with `forceRefresh: true`.
  - `old desktops keep the old card`: `accountsMode == false` → `find.byType(PairedUsageCard)` and no `UsageAccountsCard`.
- [ ] **Step 2: Run to verify they fail**: `cd apps/mobile && flutter test test/features/settings/usage_accounts_card_test.dart`. Expected: compile error.
- [ ] **Step 3: Implement the card and the page change.**
- [ ] **Step 4: Run to verify they pass**: the same file, plus `test/features/settings/paired_usage_widget_test.dart test/features/settings/local_settings_root_test.dart test/features/settings/settings_widget_test.dart`. Expected: PASS. Then run the full suite (`flutter test`) and confirm the failures are still the known 31 (only `test/live/*` and `test/core/remote_transport_test.dart`).
- [ ] **Step 5: `dart format` the touched files.** Checkpoint: commit (only if the user has asked for commits in this session).

---

### Task 9: Simulator and paired-desktop verification

**Files:** none (verification only)

- [ ] **Step 1: Build the desktop pieces.** Run `cd apps/remote-gateway && node --test ./test/*.test.js`, `cd apps/desktop && bun run typecheck`, then `cd apps/web && bun run typecheck`. All three must exit 0. Start a dev desktop with the changed gateway, following the memory recipe "Second dev Electron from a worktree": `bun run build:desktop` first, then `bun run dev:desktop`.
- [ ] **Step 2: Build the phone.** From `apps/mobile/ios`, run `xcodebuild -workspace Runner.xcworkspace -scheme Runner -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- -derivedDataPath ../build/ios-sim build`. Expected: `** BUILD SUCCEEDED **`.
- [ ] **Step 3: Launch and pair.** Attach the iOS simulator tool first, then launch `apps/mobile/build/ios-sim/Build/Products/Debug-iphonesimulator/Runner.app`. Pair with the dev desktop.
- [ ] **Step 4: Check the usage card in light mode.** Open Settings → 用量. Check:
  - one glass card per signed-in subscription, with provider marks (Copilot and DJL Cloud marks render);
  - separate Weekly rows per account;
  - credits, token totals and "用量来源" in the normal font;
  - signed-out accounts as single rows.

  Pull down: the refresh control spins and the data re-reads. Take a screenshot.
- [ ] **Step 5: Check the actions.**
  - Tap a spare Claude/Codex account → Make active. The badge moves on the phone, and Settings → AI accounts on the desktop shows the same account In use.
  - Tap a signed-out harness (or the main Codex) → Sign in on computer. The desktop window comes forward on Settings → Accounts with that sign-in dialog open, and the phone shows "请在电脑上完成登录。".
  - Background the app and return. The card re-reads.
- [ ] **Step 6: Switch to dark mode** (`set_appearance dark`). Repeat the Step 4 screenshot and check contrast of the badges, pills and bars.
- [ ] **Step 7: Check the old-desktop fallback.** Temporarily remove `djlUsage: true` from the dev gateway, then restart it. The old card returns, with no crash. Restore the flag.
- [ ] **Step 8: Report evidence.** Report the screenshots taken and the commands with their observed results. Never claim a check you did not observe.

---

## Self-review notes

- **Spec coverage (Part 2):**

  | Spec item | Task |
  | --- | --- |
  | `djl/usage/read` with all eight sources | 1 |
  | `djl/accounts/setActive` | 2 |
  | Sign in on computer via `djl/desktop/openScreen`, covering CLI, harness and coding plans; `multipostAccounts` for Part 4 | 3, 4 |
  | "Finish signing in on your computer", refresh on foreground | 7, 8 |
  | Dart port of `deriveUsageRingEntries` with ported tests | 6 |
  | Per-account glass cards, marks, badges, limits, credits, token totals, source, UI font, actions sheet, pull to refresh | 8 |
  | `copilot.svg` + DJL mark | 5 |
  | `djlUsage` flag + fallback to today's card | 1, 7, 8 |
  | Guests refused | 1, 3 |
  | Simulator light/dark | 9 |

- **Decisions this plan makes where the spec leaves a choice:**
  - Live limits travel as raw activities (newest 50) and are parsed in Dart. This keeps the bridge thin.
  - Coding plans have no CLI login. Connected plans show as signed-in entries; "Sign in on computer" for a plan reveals the plans panel and starts nothing, because the key must be typed there.
  - The `multipostAccounts` screen needs a chat, because `/social/$threadId` is thread-scoped. The bridge resolves the newest chat in `workspaceRoot`.
  - The pace marker is not ported.
- **Type consistency:**
  - `openScreenOnComputer` / `djl/desktop/openScreen` names and params match the Global Constraints.
  - `UsageRingEntry.accountId`, `setActiveAiAccount(provider, accountId)` and `refresh({force})` are used the same way in Tasks 6-8.
