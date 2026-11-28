# Phone Social Posting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the owner of a paired phone post to their MultiPost social accounts. They can use a composer opened from the chat composer's + menu, or press Post on an agent's `djl_multipost_post` draft shown in the chat timeline.

**Architecture:** The desktop server learns a third MultiPost actor, `remote-owner`. The loopback `/api/multipost/*` handler reads it from a header. The service then treats it as the user for ten named commands and refuses everything else. The phone bridge (`apps/remote-gateway`) adds named `djl/multipost/*` methods. Each one builds exactly one allowed command and sends it over loopback with that header. The bridge also takes uploads in 384 KiB chunks and trims the state so it fits the relay frame. The phone gets a MultiPost feature folder with these parts:
- models and logic ported from the desktop's `apps/web/src/components/multipost/*`;
- a repository over the bridge;
- a full-screen composer sheet;
- a post card placed at the end of the chat timeline.

**Tech Stack:** TypeScript + Effect + vitest (`apps/server`, `packages/contracts`); CommonJS + `node:test` (`apps/remote-gateway`); Flutter 3.38.5 / Dart (`apps/mobile`), `image_picker`, `flutter_svg`, `url_launcher`.

**Spec:** `docs/superpowers/specs/2026-11-27-phone-posting-pickers-usage-about-design.md`, Part 4 ("Social posting"). Also the "Decisions" section ("What the phone may do in MultiPost", "Which accounts the composer offers") and "My calls" ("The phone's MultiPost identity", "Opening things on the computer", "Older desktops", "Guests get none of the new methods", "Locales").

## Global Constraints

- The Flutter app is `apps/mobile` (Flutter 3.38.5). Mobile tests run from `apps/mobile` with `flutter test <path>`. The full mobile suite (`flutter test`) has a known baseline of **31 failures**, all in `test/live/*` and `test/core/remote_transport_test.dart`. It must not get worse.
- The phone bridge is `apps/remote-gateway`. Its tests run from `apps/remote-gateway` with `node --test ./test/<file>.test.js`, and the whole suite with `bun run test`, which is `node --test ./test/*.test.js`.
- The desktop server is `apps/server`. Its tests run from `apps/server` with `bunx vitest run <path>`, and its types are checked with `bun run typecheck`. Contracts live in `packages/contracts` and are checked with `bun run typecheck` there. The desktop UI is `apps/web`, and Electron is `apps/desktop`. This plan changes neither.
- Never run root `bun fmt`. Format only the files you touched: `bunx oxfmt <files>` for TS/JS and `dart format <files>` for Dart.
- Commit steps read "Checkpoint: commit (only if the user has asked for commits in this session)". The user commits only on request.
- Keep TextFields mounted across theme and glass toggles. Wrappers are always present, and glass painters become `null` instead of being added or removed conditionally.
- The light-theme glass helpers live in `apps/mobile/lib/core/presentation/djl_control_surface.dart` (`DjlControlSurface`, `DjlGlassPanel`, `djlMenuGlassSettings`). Reuse them for every new surface. Sheets use `showDjlSheet` (`lib/core/presentation/djl_dialog.dart:119`), switches use `DjlSwitch`, and progress uses `DjlProgressBar`.
- New strings go in all seven arb files in `apps/mobile/lib/l10n/`: `app_en.arb` (the template, the only one with `@` placeholder metadata), `app_zh.arb` (zh-Hans), `app_zh_Hant.arb`, `app_ja.arb`, `app_ko.arb`, `app_es.arb` (es-419) and `app_fr.arb`. Regenerate with `flutter gen-l10n` from `apps/mobile`; the generated `app_localizations*.dart` are checked in. Every Part 4 string is a short feature string, so all seven locales get a translation.
- Guests: `apps/remote-gateway/src/guest-scope.js` is default-deny. Every new bridge method gets a test proving guests are refused.
- Capability flag: the bridge's `initialize` response (`apps/remote-gateway/src/electron-app-server-adapter.js:648-657`, beside `djlGroups`) gains `djlMultiPost: true`. The phone gates every Part 4 surface on it. Connected without it, the phone shows "Update DJL on your computer to use this". Reuse Part 2's arb key `desktopFeatureNeedsUpdate`; do not add another.
- Cross-plan interface, owned by Part 2 and consumed here without redefinition:
  - the bridge method `djl/desktop/openScreen {screen: 'aiAccountSignIn' | 'multipostAccounts', provider?, accountId?, workspaceRoot?} → {opened: boolean}`;
  - the Dart helper `DesktopController.openScreenOnComputer(String screen, {String? provider, String? accountId, String? workspaceRoot})`.

  This plan calls it only with `'multipostAccounts'` and `workspaceRoot`. It assumes a `Future<bool>` return (true when `opened`). If Part 2 landed a different return type, adapt only the one call site in `DesktopMultiPostLink`.
- Parts 2 and 3 are assumed landed: `openScreen` exists and `dispatchTurn` forwards attachments.
- Paired computer only. Nothing in this plan is offered in DJL Cloud mode.
- The two-gate rule:
  - the bridge sends only the ten commands `state`, `quick-post`, `approve-draft`, `submit-draft`, `verify-job`, `cancel-job`, `retry-job`, `set-autopilot`, `connect-account` and `open-job`, plus the media upload, the media read and the workspaces list;
  - the server refuses every other command for `remote-owner`.
- The media cap is 100 MB per file (`100 * 1024 * 1024`), checked before the first chunk is accepted. The phone sends 384 KiB (`384 * 1024`) chunks. The relay frame cap is 1 MiB.
- Autopilot is never turned on without the phone's confirmation sheet, which shows "Up to 5 posts a day" (the server default `dailyLimit` 5) and "Turns itself off after 30 days". Turning it off needs no confirmation.
- Anti-goal: never show "posted" for a job the server has not reported `published` or `delivered`.
- No real public post during verification without the user's explicit yes in chat. End-to-end checks use a local webhook destination.

## Review Focus

1. **A state larger than one relay frame.** A workspace with months of jobs, each carrying a full draft snapshot, must still load on the phone. The bridge trims and caps the state. Task 3's test "state is trimmed for the phone and stays under the relay's frame size" pins it.
2. **The sheet is closed or the phone loses the computer mid-upload.** The bridge must not keep up to 100 MB per abandoned upload. Cancel on dispose, plus a 10-minute idle expiry. Pinned by Task 4's "a cancelled upload is dropped and cannot be finished" and Task 9's "closing the composer mid-upload cancels it on the computer".
3. **A draft edited or posted on the computer after the phone showed it.** Post must not send a stale revision or post twice. The server refuses a stale revision; the phone shows the reason and refreshes. Pinned by Task 11's "a draft changed on the computer since it was shown is refreshed, not posted".
4. **A schedule time in the past, or a phone in a different timezone.** The phone sends UTC with `Z`, so the server never rejects it for a missing offset. It refuses a past time before calling. Pinned by Task 9's "a scheduled post sends a UTC time and refuses a time in the past".
5. **Autopilot on an account that is not signed in.** The switch is offered only on `connected` accounts. A server refusal is shown in words and the switch snaps back. Pinned by Task 10's "Autopilot is offered only on signed-in accounts, and a refusal snaps the switch back".

---

## File Structure

**Server and contracts**
- `packages/contracts/src/multipost.ts`: widen `MultiPostActor`; add `MultiPostWorkspace`.
- `apps/server/src/multipost/service.ts`: the `REMOTE_OWNER_COMMANDS` gate; a shared `ready` account rule; `readyAccountCounts()`.
- `apps/server/src/multipost/handler.ts`: the actor header, the `import-campaign` refusal, redaction for `remote-owner`, and the `/workspaces` branch.
- `apps/server/src/multipost/redact.ts` (new): `redactMultiPost`, shared with `mcp.ts`.
- `apps/server/src/multipost/workspaces.ts` (new): `listMultiPostWorkspaces`.
- Tests (new): `remoteOwner.test.ts`, `handler.test.ts`, `redact.test.ts` and `workspaces.test.ts` in `apps/server/src/multipost/`.

**Bridge**
- `apps/remote-gateway/src/electron-multipost.js` (new): the `djl/multipost/*` methods, the upload, the media preview and `phoneMultiPostState`.
- `apps/remote-gateway/src/electron-app-server-adapter.js`: create, wire and stop the module; the capability flag.
- `apps/remote-gateway/src/electron-event-projection.js:322-333`: an MCP item keeps Claude's `toolName`.
- Tests: `test/electron-multipost.test.js` (new); additions to `test/guest-scope.test.js`, `test/guest-gateway.test.js` and `test/electron-event-projection.test.js`.

**Phone** (`apps/mobile`)
- `lib/features/multipost/domain/multipost_models.dart`: typed views of the bridge's JSON.
- `lib/features/multipost/domain/multipost_logic.dart`: ports of `chatResult.ts`, `postLook.ts`, `problems.ts`, `shared.ts` and the `tone()` of `MultiPostChatCard.tsx`.
- `lib/features/multipost/data/multipost_link.dart`: `MultiPostLink` and `DesktopMultiPostLink`.
- `lib/features/multipost/data/multipost_repository.dart`: typed bridge calls, chunked upload and preview download.
- `lib/features/multipost/data/multipost_media.dart`: `MultiPostMediaPicker` and `multiPostMediaFromPick`.
- `lib/features/multipost/presentation/multipost_platform_mark.dart`: platform icons.
- `lib/features/multipost/presentation/multipost_composer_controller.dart`: the composer's state.
- `lib/features/multipost/presentation/multipost_composer_sheet.dart`: the full-screen composer.
- `lib/features/multipost/presentation/multipost_autopilot_sheet.dart`: the confirmation sheet.
- `lib/features/multipost/presentation/multipost_thread_watcher.dart` and `multipost_thread_card.dart`: the post card in the timeline.
- `assets/platforms/*.svg` plus `assets/platforms/LICENSE`. Register them in `pubspec.yaml`.
- Modified:
  - `lib/features/desktop/presentation/desktop_controller.dart` (`supportsMultiPost`);
  - `desktop_chat_page.dart` (the + menu entry and the card after the last timeline entry);
  - `desktop_composer_options_menu.dart` (an icon);
  - `lib/core/design/djl_icons.dart`;
  - the seven arb files plus the generated l10n.
- Tests: `test/features/multipost/*` (new), with `fake_multipost_link.dart` following `test/features/groups/fake_groups_link.dart`.

---

### Task 1: The `remote-owner` actor on the server

**Files:**
- Modify: `packages/contracts/src/multipost.ts:222`
- Modify: `apps/server/src/multipost/service.ts:281-291`
- Modify: `apps/server/src/multipost/handler.ts:30-136`
- Modify: `apps/server/src/multipost/mcp.ts:291-311` (use the shared redaction)
- Create: `apps/server/src/multipost/redact.ts`
- Test: `apps/server/src/multipost/remoteOwner.test.ts`, `apps/server/src/multipost/handler.test.ts`, `apps/server/src/multipost/redact.test.ts`

**Interfaces:**
- Produces:
  - `type MultiPostActor = "ui" | "agent" | "remote-owner"`;
  - `export const REMOTE_OWNER_COMMANDS: ReadonlySet<MultiPostCommand["action"]>` (service.ts);
  - `export const MULTIPOST_ACTOR_HEADER = "x-djl-multipost-actor"` and `export function multiPostRequestActor(value: string | undefined): "ui" | "remote-owner"` (handler.ts);
  - `export const MULTIPOST_PRIVATE_KEYS: readonly string[]` and `export function redactMultiPost<T>(value: T): T` (redact.ts).
- The header value the bridge sends is exactly `remote-owner`.

- [ ] **Step 1: Write the failing service tests** in `remoteOwner.test.ts`. Build the fixture the way `autopilot.test.ts` builds its `setup()` (lines 46-157): in-memory `layerMemory()`, a fake runtime that counts `connect` and `open` calls, and capabilities `DYNAMIC_X`/`x`. Use one signed-in `x` account.

```ts
it("lets the phone post as the user: quick-post goes straight out", async () => {
  const result = await c.service.command(scope, { action: "quick-post", post: { text: "Hi" } }, "remote-owner");
  expect(result).toMatchObject({ posted: true, needsApproval: false });
});
it("lets the phone approve and post an agent's waiting draft", async () => {
  const saved = (await c.service.command(scope, { action: "quick-post", post: { text: "Hi" } }, "agent")) as MultiPostQuickPostResult;
  expect(saved.needsApproval).toBe(true);
  const d = saved.drafts[0]!;
  await c.service.command(scope, { action: "approve-draft", draftId: d.id, revision: d.revision }, "remote-owner");
  const jobs = await c.service.command(scope, { action: "submit-draft", draftId: d.id, revision: d.revision }, "remote-owner");
  expect(jobs).toHaveLength(1);
});
it("lets the phone switch Autopilot on and off", ...);   // autopilot.dailyLimit === 5, then null
it("lets the phone read state, check a job, and open sign-in or a job window on the computer", ...);
  // connect-account → runtime.connect called once; open-job → { opened: true }; verify-job → returns the job; cancel-job during the undo window → job cancelled; retry-job on a failed job → queued again
it("refuses every other command from the phone", async () => {
  for (const command of [ /* one of each: create-account, verify-account, disconnect-account,
    remove-account, check-accounts, reschedule-job, save-draft, review-draft,
    close-job, save-workflow, create-grant, revoke-grant, request-authorization, inspect-media,
    import-media */ ])
    await expect(c.service.command(scope, command, "remote-owner")).rejects.toThrow(/on your computer/);
  expect((await c.state()).accounts[0]!.status).toBe("connected"); // nothing changed
});
```

- [ ] **Step 2: Write the failing handler and redaction unit tests.**
  - `handler.test.ts`, test "only the bridge's remote-owner header changes who is asking":
    - `multiPostRequestActor(undefined)` and `multiPostRequestActor("")` are `"ui"`;
    - `"remote-owner"` gives `"remote-owner"`;
    - `"ui"`, `"agent"` and `"REMOTE-OWNER"` throw `/Unknown MultiPost caller/`.
  - `redact.test.ts`, test "removes private paths and destinations at any depth": given `{accounts:[{label:"A",homeUrl:"https://hook"}], jobs:[{authorizedRoot:"/x",mediaRoot:"/m",target:{extraConfig:{urls:["u"]}}}]}`, the result has no `homeUrl`, `authorizedRoot`, `mediaRoot` or `urls` key and keeps `label`.

- [ ] **Step 3: Run them to verify they fail**

Run: `cd apps/server && bunx vitest run src/multipost/remoteOwner.test.ts src/multipost/handler.test.ts src/multipost/redact.test.ts`
Expected: FAIL. There is a type error for `"remote-owner"`, and `multiPostRequestActor`/`redactMultiPost` are not exported.

- [ ] **Step 4: Implement.**
  - **contracts:** widen `MultiPostActor`.
  - **service.ts:** add `REMOTE_OWNER_COMMANDS` = the ten actions. In `command()`, right after the two existing asserts, handle `actor === "remote-owner"`:
    - assert `REMOTE_OWNER_COMMANDS.has(command.action)` with the message `"This can only be done in DJL on your computer"`;
    - then continue with a local `actor` of `"ui"`, so `quick-post`'s inner `save-draft`/`approve-draft` calls run as the user.
  - **redact.ts:** move the key list from `mcp.ts:296-306` (`homeUrl, urls, customInjectUrls, authorizedRoot, mediaRoot, attachmentsRoot, cookie, token, password, secret, authorization`) into `MULTIPOST_PRIVATE_KEYS`. Use `redactMultiPost` there (a JSON round trip with a replacer, as `mcp.ts` does today), and make `mcp.ts` call it.
  - **handler.ts:**
    - read `const actor = multiPostRequestActor(request.headers[MULTIPOST_ACTOR_HEADER])` first inside `try`;
    - make `import-campaign` throw the same "on your computer" message for `remote-owner`;
    - pass `actor` instead of the literal `"ui"` at line 121;
    - wrap the JSON result in `redactMultiPost` when `actor === "remote-owner"`.

    Do **not** add the header to `Access-Control-Allow-Headers` in `http.ts:1561/1599`. Browsers must not be able to send it.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `cd apps/server && bunx vitest run src/multipost/` then `bun run typecheck` in `apps/server` and in `packages/contracts`
Expected: PASS. The existing `service.test.ts`, `autopilot.test.ts`, `mcp.test.ts` and `legacy.test.ts` stay green.

- [ ] **Step 6: Format** `bunx oxfmt` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 2: List the workspaces that have accounts ready to post

**Files:**
- Modify: `packages/contracts/src/multipost.ts` (next to `MultiPostScope`, lines 215-221)
- Modify: `apps/server/src/multipost/service.ts:916-933` (extract the quick-post account rule)
- Create: `apps/server/src/multipost/workspaces.ts`
- Modify: `apps/server/src/multipost/handler.ts` (a branch before the `threadId` check at line 44)
- Test: `apps/server/src/multipost/workspaces.test.ts`

**Interfaces:**
- Consumes: `multiPostScope(root, threadId)` from `live.ts`; `MultiPostService`.
- Produces:
  - `interface MultiPostWorkspace { workspaceId: string; root: string; title: string; threadId: string; readyAccounts: number; current: boolean }`;
  - `MultiPostService.readyAccountCounts(): Promise<Map<string, number>>`, keyed by workspaceId;
  - `listMultiPostWorkspaces(sql: SqlClient, service: Pick<MultiPostService, "readyAccountCounts">, currentThreadId?: string): Promise<MultiPostWorkspace[]>`;
  - `GET /api/multipost/workspaces?threadId=<optional>` returns `{ workspaces: MultiPostWorkspace[] }`.

- [ ] **Step 1: Write the failing tests.** Create the `projection_projects` and `projection_threads` tables by hand in the in-memory DB, with only the columns the query reads:
  - projects: `project_id`, `kind`, `title`, `workspace_root`, `deleted_at`;
  - threads: `thread_id`, `project_id`, `worktree_path`, `updated_at`, `deleted_at`, `archived_at`, `parent_thread_id`.

  Point them at real `mkdtemp` folders, so `realpath` works. Make accounts through `service.command(scope, create-account/verify-account, "ui")` with a scope from `multiPostScope(folder, threadId)`.

```ts
it("lists each workspace with ready accounts once, newest chat first, with its latest chat", ...);
  // two chats in folder A (updated 10:00, 11:00) → one entry, threadId of the 11:00 chat, readyAccounts 1
it("uses the current chat for its own workspace and puts it first", ...);
  // currentThreadId = older chat in A, B is newer → [A(current: true, threadId: older), B]
it("leaves out workspaces without ready accounts, deleted or archived chats, subagent chats and folders that no longer exist", ...);
it("counts an account on a platform without sign-in checks as ready, like quick-post does", ...);
  // capability identitySupported:false, account status "needs-login" → readyAccounts 1
it("names a worktree chat's workspace after its project and folder", ...); // title "Proj · feature-x"
```

- [ ] **Step 2: Run to verify failure**

Run: `cd apps/server && bunx vitest run src/multipost/workspaces.test.ts`
Expected: FAIL, because the module does not exist.

- [ ] **Step 3: Implement.**
  - In `service.ts`, extract the filter at lines 925-932 into `private ready(account: MultiPostAccount): boolean` and use it in `quickPost`. Add `readyAccountCounts()`, which runs one `SELECT workspace_id, body FROM multipost_records WHERE kind='account'` and counts with `ready`.
  - In `workspaces.ts`:
    - query `SELECT t.thread_id, COALESCE(t.worktree_path,p.workspace_root) AS root, p.workspace_root, p.title FROM projection_threads t JOIN projection_projects p ON p.project_id=t.project_id WHERE t.deleted_at IS NULL AND t.archived_at IS NULL AND t.parent_thread_id IS NULL AND p.deleted_at IS NULL ORDER BY t.updated_at DESC`;
    - keep the first row per `root`; resolve each with `multiPostScope` and skip a root whose `realpath` throws;
    - substitute `currentThreadId` for the current chat's root and mark it `current`;
    - keep entries with `readyAccounts > 0`, current first, then by recency;
    - title: `p.title`, plus `` ` · ${basename(root)}` `` when `root !== workspace_root`.
  - In `handler.ts`, before the `threadId` check, handle `url.pathname.endsWith("/workspaces")` (GET only, any actor): `const { service } = await getMultiPost(sql)`, then respond `{ workspaces: await listMultiPostWorkspaces(sql, service, url.searchParams.get("threadId") ?? undefined) }` with `Cache-Control: no-store`.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd apps/server && bunx vitest run src/multipost/` and `bun run typecheck`
Expected: PASS, including the existing `autopilot.test.ts` "posts to every signed-in account when none are named".

- [ ] **Step 5: Format and checkpoint.** Run `bunx oxfmt` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 3: The bridge's `djl/multipost/*` methods and the capability flag

**Files:**
- Create: `apps/remote-gateway/src/electron-multipost.js`
- Modify: `apps/remote-gateway/src/electron-app-server-adapter.js`:
  - after the `createElectronGroups` call (lines 94-106), add `createElectronMultiPost({ endpoint, fetchImpl })`, passing the same trimmed `endpoint` the groups call gets;
  - `initialize` (648-657): add `djlMultiPost: true`;
  - `default` (704-709): `groups.handleRequest(...) ?? multipost.handleRequest(method, params)` before the throw;
  - `stop` (near 1091): `multipost.stop()`.
- Test: `apps/remote-gateway/test/electron-multipost.test.js`

**Interfaces:**
- Consumes: Task 1's header, plus the server routes `POST /api/multipost/command` (body `{threadId, command}`) and Task 2's `GET /api/multipost/workspaces`.
- Produces: `createElectronMultiPost({ endpoint, fetchImpl }) → { handleRequest(method, params): Promise | undefined, stop(): void }` and `phoneMultiPostState(state, threadId)`. Each phone method below maps to one backend action:

| Phone method | Params (validated) | Backend |
|---|---|---|
| `djl/multipost/workspaces` | `{threadId?}` | `GET /workspaces` |
| `djl/multipost/state` | `{threadId}` | `state`, returned through `phoneMultiPostState` |
| `djl/multipost/quickPost` | `{threadId, text, title?, media?: [{name,url,type,size}], accountIds?: string[], scheduledAt?: string\|null}` | `quick-post` |
| `djl/multipost/approveDraft` / `submitDraft` | `{threadId, draftId, revision}` | `approve-draft` / `submit-draft` (never a `grantId`) |
| `djl/multipost/verifyJob` / `openJob` | `{threadId, jobId}` | `verify-job` / `open-job` |
| `djl/multipost/cancelJob` / `retryJob` | `{threadId, jobId}` | `cancel-job` / `retry-job` |
| `djl/multipost/setAutopilot` | `{threadId, accountId, enabled}` | `set-autopilot` (no `dailyLimit`, so the server default of 5 applies) |
| `djl/multipost/connectAccount` | `{threadId, accountId}` | `connect-account` |

- `phoneMultiPostState` returns, for the given thread:

```text
{ accounts: [{id, platformKey, label, status, username, autopilot}],
  capabilities: [{platformKey, kind, displayName, identitySupported}],
  drafts: [{id, revision, approvedRevision, kind, title, text, media, accountIds, scheduledAt}],
  jobs: [{id, draftId, revision, accountId, state, dueAt, createdAt, submittedAt, autopilot,
          retriedAt, error, scheduledPublishTime, text, evidence: {postUrl, requiresManual, message}}],
  runtimeAvailable, currentTime, localTimezone }
```

  - `capabilities` are de-duplicated by platformKey and kind.
  - `drafts` are the thread's drafts, newest 20.
  - `jobs` are the thread's jobs, newest 50 by `createdAt`.

- [ ] **Step 1: Write the failing tests.** Reuse the harness shape of `test/electron-groups.test.js:58-120`, with `fakeFetch` (lines 422-429) and `TOKEN_ENDPOINT = "ws://127.0.0.1:4100/ws?token=secret-token"`.

```js
test("initialize advertises MultiPost support", ...);  // result.capabilities.djlMultiPost === true
test("each phone method sends exactly one allowed command as the remote owner", ...);
  // table-driven over the ten command methods: url.pathname "/api/multipost/command",
  // url.searchParams token "secret-token", init.method "POST",
  // init.headers["X-DJL-MultiPost-Actor"] === "remote-owner",
  // JSON.parse(init.body) deepEqual { threadId: "t-1", command: { action: "<mapped>", ...exact fields } }
test("phone-supplied actions and extra fields never reach the desktop", ...);
  // quickPost with action:"remove-account", grantId:"g", media url "../secret" → refused
  // "Upload the photo or video first"; approveDraft with action:"create-grant" → body action "approve-draft", no grantId
test("workspaces asks the desktop once and passes the current chat", ...);
  // GET /api/multipost/workspaces?threadId=t-1&token=secret-token, result passed through
test("state is trimmed for the phone and stays under the relay's frame size", ...);
  // 2,000 jobs with 20 KB snapshots → JSON byte length < 512 * 1024; jobs.length === 50, newest first;
  // other threads' drafts/jobs absent; no "snapshot", "target", "homeUrl" keys
test("a desktop refusal reaches the phone as its own words", ...);
  // fetch → new Response("Sign in to this account before switching on Autopilot", {status: 400})
  // → error.message contains that sentence
test("MultiPost methods need the desktop app's endpoint", ...);  // endpoint null → "Posting needs the DJL desktop app."
test("unknown djl/multipost methods are refused like any other", ...);
  // djl/multipost/removeAccount → "DJL Electron does not support remote method: djl/multipost/removeAccount"
```

- [ ] **Step 2: Run to verify failure**

Run: `cd apps/remote-gateway && node --test ./test/electron-multipost.test.js`
Expected: FAIL, because the module is missing and `djlMultiPost` is undefined.

- [ ] **Step 3: Implement `electron-multipost.js`.**
  - **HTTP helper.** It derives the http URL from `endpoint` the way `electron-groups.js:397-414` `backendHttp` does: it keeps the token query, never logs the URL, and maps a network error to "Could not reach the DJL desktop app.". It always sends `X-DJL-MultiPost-Actor: remote-owner`.
  - **Building commands.** Each method builds its command from named, type-checked fields: strings up to 200 characters for ids; `Number.isSafeInteger` for `revision`; `media[].url` must match `/^Media\/[a-f0-9-]{36}$/`. It never spreads phone params.
  - **Errors.** A non-OK response throws `new Error(text.trim().slice(0, 300) || \`MultiPost request failed (${status}).\`)`.
  - **Not ours.** `handleRequest` returns `undefined` for a method that is not a MultiPost method.

  Then wire the adapter as listed under Files.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd apps/remote-gateway && node --test ./test/electron-multipost.test.js ./test/electron-groups.test.js ./test/electron-app-server-adapter.test.js`
Expected: PASS

- [ ] **Step 5: Format and checkpoint.** Run `bunx oxfmt` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 4: Chunked media upload and preview download through the bridge

**Files:**
- Modify: `apps/remote-gateway/src/electron-multipost.js`
- Test: `apps/remote-gateway/test/electron-multipost.test.js`

**Interfaces:**
- Produces:
  - **`djl/multipost/upload {threadId, uploadId, name, sizeBytes, offset, data(base64), final}`.** A non-final chunk returns `{received}`; the final chunk returns `{file: {name, type, size, url}}`. `{uploadId, cancel: true}` returns `{cancelled: true}`.
  - **`djl/multipost/media {threadId, url, offset}`.** Returns `{data, offset, sizeBytes, mimeType, done}`.
- Constants:
  - `MAX_FILE_BYTES = 100 * 1024 * 1024`; `UPLOAD_CHUNK_MAX_BYTES = 512 * 1024` (the phone sends 384 KiB); `DOWNLOAD_CHUNK_BYTES = 384 * 1024`;
  - `UPLOAD_IDLE_MS = 10 * 60 * 1000`; `UPLOAD_BUFFER_MAX_BYTES = 200 * 1024 * 1024` across all open uploads; `PREVIEW_MAX_BYTES = 20 * 1024 * 1024`;
  - the upload id pattern is `/^[A-Za-z0-9_-]{1,64}$/`;
  - the photo and video extensions are `jpg jpeg png webp avif gif mp4 mov webm`. They are the photo and video subset of `handler.ts:13-29`, with the same MIME types.

- [ ] **Step 1: Write the failing tests** (`CHUNK = 384 * 1024`):

```js
test("upload assembles 384 KiB chunks and hands the file to MultiPost as the remote owner", ...);
  // first chunk → { received: CHUNK }, no fetch yet; final → one POST to
  // /api/multipost/media?threadId=t-1&token=secret-token with headers
  // { "Content-Type": "video/quicktime", "X-DJL-Filename": encodeURIComponent("Clip 1.mov"),
  //   "X-DJL-MultiPost-Actor": "remote-owner" } and the exact assembled bytes; result.file.url "Media/<uuid>"
test("upload refuses a file over 100 MB before taking any of it", ...);
  // offset 0, sizeBytes 100*1024*1024 + 1 → "Photos and videos can be up to 100 MB."; a following chunk → "Upload out of order"
test("upload refuses out-of-order, oversize, wrong-type and incomplete uploads", ...);
  // "Upload out of order", "Upload is larger than its declared size.", "Choose a photo or video." (name "a.pdf" / "a.heic"),
  // "Upload is incomplete."
test("a cancelled upload is dropped and cannot be finished", ...);
test("an upload idle for ten minutes is dropped", ...);  // t.mock.timers or Date.now mock, as electron-groups.test.js:537
test("media pages an image preview from one download, and refuses paths outside MultiPost", ...);
  // "Media/<uuid>" → GET /api/multipost/media/<uuid>?threadId=…; "photos/a.jpg" → GET /api/multipost/media/source?path=photos%2Fa.jpg;
  // two pages share one fetch; "../x", "/etc/x", "https://x" → "Invalid media."; > 20 MB → "Too large to preview on the phone."
```

- [ ] **Step 2: Run to verify failure**

Run: `cd apps/remote-gateway && node --test ./test/electron-multipost.test.js`
Expected: FAIL on the new tests.

- [ ] **Step 3: Implement** both methods in `electron-multipost.js`.
  - **Upload.** Mirror `electron-groups.js:282-327` (the in-order `Map` of chunks, the idle sweep) and `decodeChunk` (lines 505-513). Validate the size and extension at `offset === 0`, before storing anything. Refuse a new upload when the buffered total would pass `UPLOAD_BUFFER_MAX_BYTES`.
  - **Preview.** Mirror `electron-groups.js:330-389`: a cached download with 5-minute expiry and 384 KiB pages. `stop()` clears both maps.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd apps/remote-gateway && node --test ./test/electron-multipost.test.js`
Expected: PASS

- [ ] **Step 5: Format and checkpoint.** Run `bunx oxfmt` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 5: Guests are refused; Claude's MCP calls keep their tool name

**Files:**
- Test: `apps/remote-gateway/test/guest-scope.test.js`, `apps/remote-gateway/test/guest-gateway.test.js:210-231`
- Modify: `apps/remote-gateway/src/electron-event-projection.js:322-333`
- Test: `apps/remote-gateway/test/electron-event-projection.test.js`

**Interfaces:**
- Produces: on the phone, an `mcpToolCall` item's `tool` is `data.tool` or else `data.toolName`. Claude reports `toolName` (`apps/server/src/provider/Layers/ClaudeAdapter.ts:829-838`), for example `mcp__djl_multipost_<hash>__djl_multipost_post`. Task 11 uses it to notice a MultiPost call.

- [ ] **Step 1: Write the tests.**
  - `guest-scope.test.js`, test "no MultiPost method is open to guests, whatever their role". Loop over the 11 method names from Tasks 3-4 × the `scope` (chat), `viewer` and agent-role scopes, and assert `{ kind: "deny" }` for each.
  - `guest-gateway.test.js`: extend "everything that is the owner's is refused, and the chat list is empty" with the same 11 methods. Each `fake.call(method, {threadId: "group-thread"})` returns `error.message === GUEST_DENIED_MESSAGE`.
  - `electron-event-projection.test.js`, test "a Claude MCP call keeps its tool name". Pass `data = { toolName: "mcp__djl_multipost_ab__djl_multipost_post", input: {} }` with `itemType: "mcp_tool_call"`. Then `item.tool === "mcp__djl_multipost_ab__djl_multipost_post"`.

- [ ] **Step 2: Run**

Run: `cd apps/remote-gateway && node --test ./test/guest-scope.test.js ./test/guest-gateway.test.js ./test/electron-event-projection.test.js`
Expected: the guest tests PASS already, because guest scope is default-deny; keep them as the proof. The projection test FAILS.

- [ ] **Step 3: Implement** `tool: stringValue(data.tool) || stringValue(data.toolName)` at line 328.

- [ ] **Step 4: Run the whole bridge suite**

Run: `cd apps/remote-gateway && bun run test`
Expected: PASS

- [ ] **Step 5: Format and checkpoint.** Run `bunx oxfmt` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 6: Phone MultiPost models and logic

**Files:**
- Create: `apps/mobile/lib/features/multipost/domain/multipost_models.dart`, `.../domain/multipost_logic.dart`
- Test: `apps/mobile/test/features/multipost/multipost_logic_test.dart`

**Interfaces:**
- Consumes: Task 3's `phoneMultiPostState` shape, Task 2's `MultiPostWorkspace`, and the server's `MultiPostQuickPostResult` (`packages/contracts/src/multipost.ts:197-208`). `RemoteJson` comes from `features/pairing/data/pairing_repository.dart`.
- Produces: each class below has `factory X.fromJson(RemoteJson)` and tolerates missing fields.
  - **Models.**
    - `MultiPostAccount { id, platformKey, label, status, String? username, MultiPostAutopilot? autopilot }` and `MultiPostAutopilot { int dailyLimit; DateTime expiresAt }`;
    - `MultiPostCapability { platformKey, kind, displayName, bool identitySupported }`;
    - `MultiPostFile { name, url, String? type, int? size }` with `toJson()`;
    - `MultiPostDraft { id, int revision, int? approvedRevision, kind, title, text, List<MultiPostFile> media, List<String> accountIds, DateTime? scheduledAt }`;
    - `MultiPostJob { id, draftId, int revision, accountId, state, DateTime dueAt, DateTime createdAt, DateTime? submittedAt, bool autopilot, DateTime? retriedAt, String? error, DateTime? scheduledPublishTime, String text, String? postUrl, bool requiresManual }`;
    - `MultiPostState { accounts, capabilities, drafts, jobs, bool runtimeAvailable }`;
    - `MultiPostWorkspace { workspaceId, root, title, threadId, int readyAccounts, bool current }`;
    - `MultiPostQuickPostResult { bool posted, bool needsApproval, List<MultiPostJob> jobs, List<MultiPostSkipped> skipped, String message }` and `MultiPostSkipped { accountId, label, reason }`.
  - **Logic.**
    - `enum MultiPostTone { good, busy, idle, bad, warn, undo, retry }` and `MultiPostTone multiPostTone(MultiPostJob job, DateTime now)`, an exact port of `tone()` in `MultiPostChatCard.tsx:11-24`;
    - `bool multiPostTonePending(MultiPostTone t)`, true for `busy`, `undo` and `retry`;
    - `({List<MultiPostJob> latest, int earlier}) multiPostLatest(Iterable<MultiPostJob> jobs)`, a port of `latestPost`;
    - `String? multiPostViewUrl(MultiPostJob job, MultiPostAccount? account)`, a port of `postViewUrl` with the `profiles` map. There is no `homeUrl` fallback, because the server redacts it for the phone;
    - `typedef MultiPostCaptionWarning = ({String platformKey, String kind, int value})` and `List<MultiPostCaptionWarning> multiPostCaptionWarnings(String text, Iterable<String> platformKeys)`. This ports `postLook.ts` `looks`/`captionWarnings`: length is `text.trim().runes.length`, and tags match `RegExp(r'#[\p{L}\p{N}_]+', unicode: true)`;
    - `bool multiPostAccountReady(MultiPostAccount a, List<MultiPostCapability> caps)` and `bool multiPostAutopilotOn(MultiPostAccount a, DateTime now)`, ports of `shared.ts:52-65`;
    - `String multiPostPlatformName(MultiPostCapability c)`, which maps tiktok to "TikTok" and rednote to "RedNote";
    - `List<MultiPostDraft> multiPostWaitingDrafts(MultiPostState s)`: drafts with no job at the same `(draftId, revision)`;
    - `enum MultiPostProblem { limit, account, permission, connection, closed, media, unknown }` and `MultiPostProblem? multiPostProblem(MultiPostJob job)`, an exact port of the regex order in `problems.ts:9-60`.

- [ ] **Step 1: Write the failing tests.** Port the cases and values from `apps/web/src/components/multipost/postLook.test.ts`, `chatResult.test.ts` ("where 'View it' goes", "what the chat shows") and `problems.test.ts`, keeping the same names. For example:

```dart
test('warns before posting when a platform would cut the caption or refuse the hashtags', () {
  expect(multiPostCaptionWarnings('a' * 322, ['x', 'instagram', 'x']),
      [(platformKey: 'x', kind: 'too-long', value: 42)]);
});
test('counts an emoji as one character, like people do', () {
  expect(multiPostCaptionWarnings('👋' * 280, ['x']), isEmpty);
});
test('explains a failed post in words a person can act on', () {
  expect(why('fetch failed'), MultiPostProblem.connection);
  expect(why('Autopilot reached its daily limit for this account'), MultiPostProblem.limit);
  // … every line of problems.test.ts
});
test('a queued job is never good, and only published or delivered is', ...);
  // every MultiPostJob state × tone: good only for published/delivered (anti-goal guard)
test('an Autopilot post waiting its ten seconds counts down, a retried one says so', ...);
test('reads the bridge\'s state, skipping fields it does not know', ...);  // fromJson round trip of a Task 3 fixture
```

- [ ] **Step 2: Run to verify failure**

Run: `cd apps/mobile && flutter test test/features/multipost/multipost_logic_test.dart`
Expected: FAIL, because nothing is defined yet.

- [ ] **Step 3: Implement** the two files with the signatures above.

- [ ] **Step 4: Run to verify pass**

Run: `cd apps/mobile && flutter test test/features/multipost/multipost_logic_test.dart`
Expected: PASS

- [ ] **Step 5: Format and checkpoint.** Run `dart format` on the new files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 7: Phone link, repository, chunked upload and the capability flag

**Files:**
- Create: `apps/mobile/lib/features/multipost/data/multipost_link.dart`, `.../data/multipost_repository.dart`, `.../data/multipost_media.dart`
- Modify: `apps/mobile/lib/features/desktop/presentation/desktop_controller.dart:913-916` (a field next to `supportsGroups`) and `:1571-1576` (set it from `initialize`)
- Create (test support): `apps/mobile/test/features/multipost/fake_multipost_link.dart`
- Test: `apps/mobile/test/features/multipost/multipost_repository_test.dart`

**Interfaces:**
- Consumes: Task 3/4 bridge methods; Task 6 models; Part 2's `DesktopController.openScreenOnComputer`.
- Produces:
  - **`abstract interface class MultiPostLink implements Listenable`** with:
    - `bool get online`, meaning the computer is connected;
    - `bool get supported`, meaning `djlMultiPost` was seen;
    - `Future<RemoteJson> request(String method, RemoteJson params, {Duration timeout})`;
    - `Future<bool> openAccountsOnComputer(String? workspaceRoot)`.
  - **`class DesktopMultiPostLink implements MultiPostLink`** over `DesktopController`. Its `online` is `desktop.connected`, its `supported` is `desktop.supportsMultiPost`, and its `openAccountsOnComputer` calls `desktop.openScreenOnComputer('multipostAccounts', workspaceRoot: root)`.
  - **`DesktopController.supportsMultiPost`**, a `bool` defaulting to `false`. It is set from `capabilities['djlMultiPost'] == true`, in the same block as `supportsGroups`.
  - **`class MultiPostRepository`**, constructed as `MultiPostRepository(MultiPostLink link)`:
    - `Future<List<MultiPostWorkspace>> workspaces({String? currentThreadId})`;
    - `Future<MultiPostState> state(String threadId)`;
    - `Future<MultiPostQuickPostResult> quickPost(String threadId, {required String text, List<MultiPostFile> media = const [], List<String> accountIds = const [], DateTime? scheduledAt})`, which sends `scheduledAt.toUtc().toIso8601String()` and no timezone, so the desktop's own zone applies;
    - `Future<List<MultiPostJob>> post(String threadId, MultiPostDraft draft)`, which calls `approveDraft` and then `submitDraft` with `draft.revision`;
    - `Future<MultiPostAccount> setAutopilot(String threadId, String accountId, bool enabled)`;
    - `Future<void> connectAccount(String threadId, String accountId)`;
    - `Future<void> openJob(String threadId, String jobId)`;
    - `Future<MultiPostJob> verifyJob(String threadId, String jobId)`;
    - `Future<void> cancelJob(String threadId, String jobId)`; `Future<void> retryJob(String threadId, String jobId)`;
    - `Future<MultiPostFile> upload(String threadId, MultiPostMedia media, {required void Function(int sentBytes) onProgress, required MultiPostUploadCancel cancel})`, which sends 384 KiB chunks and gives the final chunk a 120 s timeout;
    - `Future<Uint8List> previewBytes(String threadId, String url)`, which pages `djl/multipost/media`.
  - **`class MultiPostUploadCancel { bool get cancelled; void cancel(); }`.** Once cancelled, `upload` stops before the next chunk, sends `{uploadId, cancel: true}` and throws `MultiPostUploadCancelled`.
  - **`class MultiPostMedia { XFile file; String name; String mimeType; int sizeBytes; bool get video; }`** and **`Future<MultiPostMedia> multiPostMediaFromPick(XFile file)`**. The latter lowercases the extension and takes the MIME type from the extension (the Task 4 list). It throws `MultiPostMediaException(MultiPostMediaIssue.tooLarge | unsupported | heic)` for a file over 100 MB, any other type, or a `.heic`/`.heif` that reached Dart.
  - **`class MultiPostMediaPicker`**, constructed as `MultiPostMediaPicker({ImagePicker? picker})`:
    - `Future<List<XFile>> pickPhotosAndVideos()` calls `pickMultipleMedia(requestFullMetadata: false)` with no `maxWidth`, `maxHeight` or `imageQuality`, so originals come back;
    - `Future<XFile?> pickVideo()` calls `pickVideo(source: ImageSource.gallery)`.
  - HEIC to JPEG on iOS is done by `image_picker_ios` 0.8.13+7 (`FLTImagePickerPhotoAssetUtil.m:37-58`). It saves unrecognised image data, including HEIC, as a full-resolution `.jpg`. The Dart `heic` issue only guards Android.
  - **`FakeMultiPostLink`** (test support) records `requests` and `openedAccounts`, scripts `responses`/`failures`, and stores uploaded bytes by `uploadId`.

- [ ] **Step 1: Write the failing tests:**

```dart
test('uploads in 384 KiB pieces in order and returns the stored file', ...);
  // 900 KiB XFile.fromData → offsets [0, 393216, 786432], final only on the last, base64 sizes ≤ 393216,
  // onProgress reaches 921600, result.url "Media/…"
test('refuses a file over 100 MB before sending anything', ...);  // multiPostMediaFromPick → tooLarge; requests empty
test('a cancelled upload sends no more pieces and tells the computer', ...);
test('Post approves then submits the revision it was given', ...);  // requests: approveDraft{revision: 3}, submitDraft{revision: 3}
test('a schedule goes out in UTC with a Z', ...);  // scheduledAt "2026-11-28T15:00:00.000Z"
test('only photos and videos are taken; HEIC that reached Dart is refused with its own reason', ...);
test('the flag comes from the computer\'s initialize answer', ...);
  // drive DesktopController connect with an initialize response carrying djlMultiPost: true → supportsMultiPost true;
  // follow the existing supportsGroups test that covers this flag
```

- [ ] **Step 2: Run to verify failure**

Run: `cd apps/mobile && flutter test test/features/multipost/multipost_repository_test.dart`
Expected: FAIL

- [ ] **Step 3: Implement** the three data files and the controller flag. Mirror `GroupsController._upload` (`lib/features/groups/presentation/groups_controller.dart:473-507`) for the chunk loop, but read each piece with `file.openRead(offset, end)` instead of holding the whole file. Use `uploadId` = `mp_<microseconds>_<index>`.

- [ ] **Step 4: Run to verify pass**

Run: `cd apps/mobile && flutter test test/features/multipost/`
Expected: PASS

- [ ] **Step 5: Format and checkpoint.** Run `dart format` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 8: Strings, icons and platform marks

**Files:**
- Modify: all seven `apps/mobile/lib/l10n/app_*.arb`, then regenerate
- Create: `apps/mobile/assets/platforms/<key>.svg` and `apps/mobile/assets/platforms/LICENSE`
- Modify: `apps/mobile/pubspec.yaml` (add `- assets/platforms/` under `flutter: assets:`)
- Modify: `apps/mobile/lib/core/design/djl_icons.dart`. Near line 108, add `socialPost = PhosphorIconsLight.megaphone`, `video = PhosphorIconsLight.filmStrip` and `calendar = PhosphorIconsLight.calendarBlank`.
- Create: `apps/mobile/lib/features/multipost/presentation/multipost_platform_mark.dart`
- Test: `apps/mobile/test/features/multipost/multipost_platform_mark_test.dart`

**Interfaces:**
- Produces:
  - `MultiPostPlatformMark({required String platformKey, required String name, double size = 18})`. It draws the SVG tinted with `DjlColors.of(context).ink`. An unknown key gets a circle with the first letter of `name`.
  - `const multiPostPlatformAssets = <String, String>{...}`.
  - The arb keys below.
- Platform SVGs come from Tabler (MIT): `<main checkout>/node_modules/.bun/@tabler+icons@3.44.0/node_modules/@tabler/icons/icons/outline/brand-*.svg`, plus `webhook.svg`. Copy Tabler's `LICENSE` beside them. The key-to-icon map is `PlatformMark.tsx:24-44`:
  - `douyin` and `tiktok` → `brand-tiktok`;
  - `weixin` and `weixinchannel` → `brand-wechat`;
  - every other key → `brand-<key>`.

  Skip any of those files that is not there; the monogram covers it.
- Arb keys (English shown; zh-Hans in brackets). Take the wording and the ja/ko/es/fr/zh-Hant translations from `apps/web/src/i18n/locales/<locale>.json` under `chat.multipost.*` where the desktop has the same sentence; the matching desktop key is in parentheses. Placeholders: `{name}` String, `{count}` int, `{time}` String, `{percent}` int.
  - **Composer:**
    - `multipostMenuItem`: "Post to social media" [发布到社交平台];
    - `multipostTitle`: same as `multipostMenuItem`;
    - `multipostTextHint`: "What do you want to post?";
    - `multipostAddMedia`: "Add photos or a video" (`addMedia`);
    - `multipostAddVideo`: "Choose a video";
    - `multipostAccountsFrom`: "Accounts from";
    - `multipostPostTo`: "Post to" (`postTo`);
    - `multipostPostNow`: "Post now" (`postNow`);
    - `multipostSchedule`: "Schedule" (`scheduled`);
    - `multipostScheduledFor(time)`: "Goes out at {time}. Keep DJL open on your computer then.";
    - `multipostScheduleInPast`: "Choose a time in the future.";
    - `multipostUploading(percent)`: "Uploading {percent}%";
    - `multipostCancelUpload`: "Cancel upload".
  - **Blocked states:**
    - `multipostConnectOnComputer`: "Connect accounts on your computer";
    - `multipostConnectOnComputerBody`: "Sign in to your social accounts in DJL on your computer. They show up here.";
    - `multipostOpenAccounts`: "Open on computer";
    - `multipostFinishOnComputer`: "Finish on your computer";
    - `multipostOffline`: "Your computer is offline. Posting needs it on.";
    - `multipostDesktopClosed`: "Open DJL on your computer to post.".
  - **Media problems:**
    - `multipostTooLarge`: "This file is over 100 MB. Choose a smaller one.";
    - `multipostUnsupportedFile`: "Choose a photo or video.";
    - `multipostHeicUnsupported`: "This photo format can't be posted from this phone. Choose a JPEG or PNG.".
  - **Caption warnings:**
    - `multipostWarnTooLong(name, count)` (`warnTooLong`);
    - `multipostWarnTooManyTags(name, count)` (`warnTooManyTags`).
  - **Skipped accounts:** `multipostSkippedNeedsVideo(name)`, `multipostSkippedNeedsMedia(name)` and `multipostSkippedUnsupported(name)` (`skipped*`).
  - **Results:**
    - `multipostQueued(name)`: "Waiting to post to {name}…";
    - `multipostPosting(name)` (`chatPosting`);
    - `multipostPosted(name)` (`chatPosted`);
    - `multipostScheduledLine(name, time)` (`chatScheduled`);
    - `multipostNeedsYou(name)` (`chatNeedsYou`);
    - `multipostFailed(name)` (`chatFailed`);
    - `multipostUndo(name, count)` (`chatUndo`);
    - `multipostRetrying(name, count)` (`chatRetrying`);
    - `multipostViewIt` (`chatView`);
    - `multipostCheckAgain`: "Check again".
  - **Problems:**
    - `multipostWhyLimit`, `multipostWhyAccount`, `multipostWhyConnection`, `multipostWhyClosed`, `multipostWhyMedia` and `multipostWhyUnknown` (`why*`);
    - `multipostWhyPermission`: "This post no longer has your OK. Press Try again." (same as the desktop, since the phone can retry).
  - **Autopilot:**
    - `multipostAutopilot`: "Autopilot";
    - `multipostAutopilotTitle(name)`: "Turn on Autopilot for {name}?";
    - `multipostAutopilotBody`: "Your agents can post to this account without asking you each time.";
    - `multipostAutopilotDaily(count)`: "Up to {count} posts a day";
    - `multipostAutopilotExpiry`: "Turns itself off after 30 days";
    - `multipostAutopilotTurnOn`: "Turn on Autopilot" (`turnOnAutopilot`);
    - `multipostAutopilotOnBadge`: "Autopilot on".
  - **Post card:**
    - `multipostCardTitle`: "Ready to post";
    - `multipostCardPost`: "Post";
    - `multipostCardWaiting`: "Nothing goes out until you press Post.";
    - `multipostDraftChanged`: "This post changed on your computer. Here is the latest version.".
  - **Outdated desktop:** the "Update DJL on your computer to use this" key (see Global Constraints).

- [ ] **Step 1: Write the failing test**: "every platform asset the map names is bundled, and an unknown platform gets a letter".
  - Load each value of `multiPostPlatformAssets` with `rootBundle.loadString` and expect it to contain `<svg`.
  - Pump `MultiPostPlatformMark(platformKey: 'x', name: 'X')` and expect `find.byType(SvgPicture)`.
  - Pump `MultiPostPlatformMark(platformKey: 'somewhere-new', name: 'Kaidiwang')` and expect `find.text('K')`.
- [ ] **Step 2: Run to verify failure:** `cd apps/mobile && flutter test test/features/multipost/multipost_platform_mark_test.dart`. It FAILS because nothing is defined.
- [ ] **Step 3: Implement.** Add the assets, the widget, the icons and the arb keys in all seven files, then run `cd apps/mobile && flutter gen-l10n`.
- [ ] **Step 4: Run** `flutter test test/features/multipost/multipost_platform_mark_test.dart test/l10n/`. Expected: PASS, and `gen-l10n` reports no untranslated messages for the new keys.
- [ ] **Step 5: Format and checkpoint.** Run `dart format` on the touched Dart files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 9: Composer controller

**Files:**
- Create: `apps/mobile/lib/features/multipost/presentation/multipost_composer_controller.dart`
- Test: `apps/mobile/test/features/multipost/multipost_composer_controller_test.dart`

**Interfaces:**
- Consumes: Task 6 logic, Task 7 `MultiPostRepository` / `MultiPostLink` / `MultiPostMediaPicker` / `multiPostMediaFromPick`.
- Produces: `class MultiPostComposerController extends ChangeNotifier`.
  - **Constructor:** `MultiPostComposerController({required MultiPostRepository repository, required MultiPostLink link, String? chatThreadId, String? chatWorkspaceRoot, MultiPostMediaPicker? picker, DateTime Function()? now, Duration poll = const Duration(seconds: 3)})`.
  - **State:**
    - `List<MultiPostWorkspace> workspaces`; `MultiPostWorkspace? workspace`; `MultiPostState? state`;
    - `bool loading`; `String? error`; `String text`;
    - `List<MultiPostMediaSlot> media`, where a slot is `{MultiPostMedia media; MultiPostFile? uploaded}`;
    - `Set<String> selected`; `DateTime? scheduleAt`;
    - `MultiPostComposerPhase phase`, one of `idle`, `uploading`, `posting` and `done`;
    - `double progress`; `MultiPostQuickPostResult? result`; `List<MultiPostJob> results`.
  - **Getters:**
    - `List<MultiPostAccount> accounts`: the workspace's accounts for which `multiPostAccountReady` is true;
    - `List<MultiPostCaptionWarning> warnings`;
    - `MultiPostBlock? block`, one of `offline`, `outdated`, `desktopClosed` and `noAccounts`, or null;
    - `bool canPost`.
  - **Methods:**
    - `Future<void> load()`; `Future<void> chooseWorkspace(MultiPostWorkspace w)`; `void setText(String v)`;
    - `Future<void> addPhotosAndVideos()`; `Future<void> addVideo()`; `void removeMedia(MultiPostMediaSlot s)`;
    - `void toggleAccount(String accountId)`; `void setSchedule(DateTime? at)`;
    - `Future<void> post()`; `void cancelUpload()`;
    - `Future<void> setAutopilot(MultiPostAccount a, bool enabled)`. The caller confirms first.
    - `Future<void> connectOnComputer()`: `link.openAccountsOnComputer(workspace?.root ?? chatWorkspaceRoot)`;
    - `Future<void> openJob(MultiPostJob j)`; `Future<void> checkJob(MultiPostJob j)`; `Future<void> cancelJob(MultiPostJob j)`; `Future<void> retryJob(MultiPostJob j)`.
  - **Rules:**
    - The default workspace is the `current` entry, else the first. The default selection is every ready account, as quick-post does when no ids are named.
    - `block` is checked in this order: `!link.online` → offline; `!link.supported` → outdated; `state.runtimeAvailable == false` → desktopClosed; no ready accounts → noAccounts.
    - `post()` uploads unsent slots one by one, with `progress` = bytes sent / total bytes. It then calls `quickPost` with `selected` and `scheduleAt`, and polls `state(workspace.threadId)` every `poll` while any of the result's jobs has a pending tone. It stops after 10 minutes, on `dispose`, or when the link goes offline.
    - `dispose()` during an upload cancels it.

- [ ] **Step 1: Write the failing tests** (with `FakeMultiPostLink` and a fake picker returning `XFile.fromData`):

```dart
test('defaults to the chat\'s workspace when it has accounts, else the first', ...);
test('selects every ready account, and toggling leaves one out', ...);  // quickPost accountIds exclude the toggled one
test('uploads each file in pieces with progress, then posts once with the stored files', ...);
test('refuses a file over 100 MB when it is added, before uploading anything', ...);  // error == multipostTooLarge text
test('cancelling an upload stops sending pieces and keeps the draft', ...);  // text and media kept, phase idle
test('closing the composer mid-upload cancels it on the computer', ...);  // dispose → {uploadId, cancel: true}
test('a scheduled post sends a UTC time and refuses a time in the past', ...);
test('shows each account\'s result and follows it until it settles', ...);
  // quickPost → jobs [queued]; state polls → submitting → published; results reflect each; polling stops after published;
  // skipped [{reason: 'needs-video'}] kept for the sheet
test('never reports posted before the computer does', ...);  // queued/submitting/uncertain → tone != good
test('is blocked with the reason when the computer is offline, outdated, or DJL is closed', ...);
test('with no accounts it offers to connect on the computer, which opens the accounts screen there', ...);
  // block == noAccounts; connectOnComputer → openedAccounts == [chatWorkspaceRoot]
test('switching Autopilot calls the computer and updates the account', ...);
```

- [ ] **Step 2: Run to verify failure:** `cd apps/mobile && flutter test test/features/multipost/multipost_composer_controller_test.dart`. Expected: FAIL.
- [ ] **Step 3: Implement** the controller with the signatures and rules above.
- [ ] **Step 4: Run to verify pass**, with the same command. Expected: PASS.
- [ ] **Step 5: Format and checkpoint.** Run `dart format` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 10: Composer sheet, Autopilot confirmation and the + menu entry

**Files:**
- Create: `apps/mobile/lib/features/multipost/presentation/multipost_composer_sheet.dart`, `.../multipost_autopilot_sheet.dart`
- Modify: `apps/mobile/lib/features/desktop/presentation/desktop_chat_page.dart:1321-1393`. Add a `PopupMenuItem(value: 'post', enabled: desktop.connected, child: Text(l10n.multipostMenuItem))` after `'context'`. The `case 'post'` opens `showMultiPostComposer(context, desktop: desktop, threadId: _scope.thread, workspaceRoot: _scope.cwd)`, guarded by the same owner checks as the other cases.
- Modify: `apps/mobile/lib/features/desktop/presentation/desktop_composer_options_menu.dart:78-84`, adding `'post': DjlIcons.socialPost`.
- Test: `apps/mobile/test/features/multipost/multipost_composer_sheet_test.dart`; `apps/mobile/test/features/multipost/multipost_menu_entry_test.dart`

**Interfaces:**
- Consumes: Task 9's controller, Task 8's strings, icons and `MultiPostPlatformMark`.
- Produces:
  - `Future<void> showMultiPostComposer(BuildContext context, {required DesktopController desktop, String? threadId, String? workspaceRoot, MultiPostMediaPicker? picker})`, a full-height `showDjlSheet(isScrollControlled: true, useSafeArea: true)`;
  - `class MultiPostComposerSheet extends StatefulWidget`, built as `MultiPostComposerSheet({required MultiPostComposerController controller})` for tests;
  - `Future<bool> confirmMultiPostAutopilot(BuildContext context, MultiPostAccount account, {int dailyLimit = 5})`.
- Layout, top to bottom (keys in brackets):
  - a header with close, title and the Post button [`multipost.post`];
  - the workspace pill, shown only when there is more than one workspace [`multipost.workspace`]. It opens a `DesktopMenuPanel` list and lives on a `DjlControlSurface`;
  - account chips [`multipost.account.<id>`]. Each has a platform mark, a label and a check, and toggles selection;
  - the text field [`multipost.text`]. It is always mounted, on `DjlControlSurface.card` (the way `desktop_composer_panel.dart:211` wraps the chat composer), and its `TextEditingController` lives in the sheet's State;
  - the media grid [`multipost.media`], with image thumbnails from the file, a video tile showing the name and size, a remove button, and an add tile with two choices (`multipostAddMedia` and `multipostAddVideo`);
  - caption warnings;
  - a "When" row with Now / Schedule, using `showDatePicker` + `showTimePicker`;
  - an Autopilot section: one row per account with a `DjlSwitch` [`multipost.autopilot.<id>`], enabled only when `status == 'connected'`. Turning one on calls `confirmMultiPostAutopilot` first. Turning one off calls straight through.
  - While uploading, a `DjlProgressBar` with `multipostUploading` and a Cancel button [`multipost.cancelUpload`].
  - Results: one row per account, with a mark and the text for its tone. Actions: View it (url_launcher, `multiPostViewUrl`); on `warn`, Open on computer (`openJob`) and Check again (`checkJob`); on `undo`, a Don't post button (`cancelJob`, string `multipostDontPost`: "Don't post" / 不发布 / 不發布); on `bad`, the `multipostWhy*` text and a Try again button (`retryJob`, string `multipostTryAgain`: "Try again" / 重试 / 重試). Skipped accounts are listed with `multipostSkipped*`.
  - A `block` replaces the form with a message panel. `noAccounts` also has the `multipostOpenAccounts` button, which then shows `multipostFinishOnComputer`.
- The confirmation sheet is a `showDjlSheet` with the title, the body, `multipostAutopilotDaily(dailyLimit)`, `multipostAutopilotExpiry`, a primary "Turn on Autopilot" button and a Cancel button.

- [ ] **Step 1: Write the failing widget tests:**

```dart
testWidgets('the + menu offers posting and opens the composer', ...);
  // multipost_menu_entry_test.dart: DraftTransport + draftDesktop (test/features/desktop_new_chat_draft_test.dart:44-120)
  // with supportsMultiPost true and a subclass answering djl/multipost/workspaces + state;
  // tap tooltip 'Composer options' → 'Post to social media' visible → tap → find.byKey(Key('multipost.text'))
testWidgets('an outdated computer shows Update DJL on your computer to use this', ...);
testWidgets('turning Autopilot on asks first and shows the limits; turning it off does not', ...);
  // 'Up to 5 posts a day', 'Turns itself off after 30 days'; Cancel → no setAutopilot request, switch off;
  // Turn on → request {enabled: true}; switch off → request {enabled: false} with no sheet
testWidgets('Autopilot is offered only on signed-in accounts, and a refusal snaps the switch back', ...);
testWidgets('with no accounts it shows Connect accounts on your computer and opens it there', ...);
testWidgets('an offline computer disables posting and says why', ...);
testWidgets('the text stays when the theme or Liquid Glass is toggled', ...);
  // enterText, rebuild with dark theme and glass off → same EditableTextState (tester.state same()), same text
testWidgets('fits a small phone with large text in light and dark', ...);
  // 375x667, textScaler 1.3, both brightness → no overflow exceptions
```

- [ ] **Step 2: Run to verify failure:** `cd apps/mobile && flutter test test/features/multipost/multipost_composer_sheet_test.dart test/features/multipost/multipost_menu_entry_test.dart`. Expected: FAIL.
- [ ] **Step 3: Implement** the sheet, the confirmation sheet and the menu wiring.
- [ ] **Step 4: Run to verify pass.**
  - Run the command above, plus `flutter test test/features/desktop_composer_fidelity_test.dart`. That test walks the options menu; the menu now has one more row, and that test must stay green.
  - Expected: PASS.
- [ ] **Step 5: Format and checkpoint.** Run `dart format` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 11: The agent post card in the chat timeline

**How MultiPost reaches the phone timeline.** The desktop does not render a post card from the tool result. `MultiPostChatCard` (`apps/web/src/components/multipost/MultiPostChatCard.tsx:27-187`) polls the MultiPost state for the thread and shows the drafts that are not yet submitted, plus the newest jobs. It renders after the transcript (`MarketingChatCards.tsx:85`). The phone does the same.
- **Where the card goes.** It sits under the last timeline entry.
- **When it loads.** It loads when the chat is bound. It reloads in two cases:
  - a new tool row arrives whose `DesktopActivity.fromRow(row)?.name` contains `djl_multipost_`. Codex sends the tool name; Claude sends it after Task 5.
  - the chat's turn ends (`desktop.turnId` becomes null). This catches providers that never name the tool.

**Files:**
- Create: `apps/mobile/lib/features/multipost/presentation/multipost_thread_watcher.dart`, `.../multipost_thread_card.dart`
- Modify: `apps/mobile/lib/features/desktop/presentation/desktop_chat_page.dart`. Create, bind and dispose the watcher in the page State, and listen to the controller. In the `DesktopFocusTimeline.itemBuilder` (lines 2229-2595), when `renderIndex == timeline.items.length - 1`, return `Column(crossAxisAlignment: stretch, children: [<the row or group it returns today>, MultiPostThreadCard(...)])`.
- Test: `apps/mobile/test/features/multipost/multipost_thread_watcher_test.dart`, `.../multipost_thread_card_test.dart`, `.../multipost_timeline_card_test.dart`

**Interfaces:**
- Consumes: Task 6 logic, Task 7 repository and link, Task 8 marks and strings.
- Produces:
  - **`class MultiPostThreadWatcher extends ChangeNotifier`.**
    - Constructor: `MultiPostThreadWatcher({required MultiPostRepository repository, required MultiPostLink link, Duration poll = const Duration(seconds: 3), DateTime Function()? now})`.
    - Methods: `void bind(String? threadId)`; `void nudge()`; `Future<void> post(MultiPostDraft d)`; `Future<void> openJob(MultiPostJob j)`; `Future<void> checkJob(MultiPostJob j)`; `Future<void> cancelJob(MultiPostJob j)`; `Future<void> retryJob(MultiPostJob j)`.
    - Getters: `MultiPostState? state`; `List<MultiPostDraft> waiting`; `({List<MultiPostJob> latest, int earlier}) shown`; `String? error`; `bool busy`; `bool get visible`, which is `link.supported && (waiting.isNotEmpty || shown.latest.isNotEmpty)`.
    - It polls only while a draft is waiting or a shown job's tone is pending, and stops when the link is offline or nothing is bound.
  - **`MultiPostThreadCard({required MultiPostThreadWatcher watcher, required MultiPostRepository repository, required String threadId})`.** For each waiting draft it shows:
    - `multipostCardTitle`;
    - the text, folded at 6 lines with "more";
    - media: images up to 8 MB through `repository.previewBytes`; anything else as a named tile;
    - the target accounts with platform marks and `multipostAutopilotOnBadge` where `multiPostAutopilotOn`;
    - `multipostCardWaiting`;
    - a Post button [`multipost.card.post.<draftId>`].

    Then it shows the status lines for `shown.latest`, with the same texts and actions as the composer results. It sits on `DjlControlSurface.card`.

- [ ] **Step 1: Write the failing tests:**

```dart
test('fetches the chat\'s posts when bound and when nudged', ...);
test('polls every 3 seconds only while something is waiting or posting', ...);  // fake timers via fakeAsync
test('Post approves then submits the draft revision shown', ...);
test('a draft changed on the computer since it was shown is refreshed, not posted', ...);
  // approveDraft fails "Draft revision changed" → no submitDraft, state refetched, error == multipostDraftChanged
test('stops when the computer goes offline and resumes when it is back', ...);
testWidgets('shows the waiting post with its text, media, accounts and Autopilot state', ...);
testWidgets('after posting it shows each account\'s live status, and View it only once posted', ...);
testWidgets('shows nothing when the chat has no posts or the computer is outdated', ...);
testWidgets('a chat with a waiting post shows the card at the end of the timeline', ...);
  // multipost_timeline_card_test.dart: DraftTransport subclass answering djl/multipost/state with one waiting draft,
  // desktop.supportsMultiPost = true, a thread with two timeline rows → card is below the last row's rect
```

- [ ] **Step 2: Run to verify failure:** `cd apps/mobile && flutter test test/features/multipost/`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement** the watcher, the card and the chat-page wiring.
- [ ] **Step 4: Run to verify pass.**
  - `flutter test test/features/multipost/ test/features/desktop_timeline_group_page_test.dart test/features/desktop_live_text_test.dart`: PASS.
  - Then the full suite, `cd apps/mobile && flutter test`: exactly the 31 baseline failures, all in `test/live/*` and `test/core/remote_transport_test.dart`.
- [ ] **Step 5: Format and checkpoint.** Run `dart format` on the touched files. **Checkpoint: commit (only if the user has asked for commits in this session).**

---

### Task 12: Simulator verification against a real paired desktop

**Files:** none changed (fix-forward in the owning task if something fails).

**Setup:**
- The desktop must run this worktree's server and bridge. Follow the "second dev Electron from a worktree" recipe:
  - `bun install` and `bun run build:desktop`;
  - copy Electron's `dist/` and `path.txt` from the main checkout;
  - run `DJL_PORT_OFFSET=100 DJL_DESKTOP_USER_DATA_DIR=<abs worktree>/.djl/electron-userdata bun run dev:desktop --home-dir ./.djl/electron-dev`.
- In that desktop's MultiPost Accounts, add a **Webhook** destination pointing at a local receiver, for example `bun -e 'Bun.serve({port: 8999, fetch: async r => (console.log(await r.text()), new Response("ok"))})'`. This lets posting be verified without a public post. Ask the user in chat before using any real social account.

- [ ] **Step 1: Build for the simulator.** From `apps/mobile/ios` run `xcodebuild -workspace Runner.xcworkspace -scheme Runner -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- -derivedDataPath ../build/ios-sim build`. Expected: `** BUILD SUCCEEDED **`.
- [ ] **Step 2: Launch** `apps/mobile/build/ios-sim/Build/Products/Debug-iphonesimulator/Runner.app`. First call the iOS simulator tool with `attach`, then `launch` with that `app_path`. Pair it with the dev desktop.
- [ ] **Step 3: Light theme.** Check each item with screenshots:
  - Open a chat → + → "Post to social media". The workspace defaults to the chat's project, the webhook account chip shows, and the text field keeps text while you scroll.
  - Add a photo from the library. For HEIC, drag a `.heic` into the simulator Photos first. It uploads as `.jpg`: check the webhook receiver's log or the desktop Activity.
  - Add a video with "Choose a video". The progress bar moves, and Cancel stops it.
  - Post now. Each account's result goes from waiting or posting to posted or delivered only after the desktop reports it.
  - Schedule 2 minutes ahead: the desktop's MultiPost queue shows the scheduled job.
  - Autopilot on: the confirmation shows "Up to 5 posts a day" and "Turns itself off after 30 days". Cancel leaves it off; confirming turns it on, as the desktop's Accounts confirms. Off needs no sheet.
  - Ask the chat's agent to "post 'hello from the phone' with djl_multipost_post". The post card appears under the timeline with Post; pressing Post delivers to the webhook.
  - On a workspace with no accounts, "Connect accounts on your computer" opens the desktop's MultiPost Accounts screen.
- [ ] **Step 4: Dark theme.** Switch the simulator with `set_appearance` dark and repeat the composer, Autopilot sheet and post card screenshots. Glass and contrast must match the rest of the app, and no TextField may lose its text on the toggle.
- [ ] **Step 5: Older desktop.** Connect to a desktop without the flag, for example the main checkout's QA gateway (`cd apps/mobile && bun integration_test/support/start_desktop.ts` from the main checkout). + → "Post to social media" must show "Update DJL on your computer to use this", and no post card may appear.
- [ ] **Step 6: Report evidence.** List each check with the screenshot it rests on and any failure. Name every check you could not perform; never infer one. Stop the dev desktop and the webhook receiver. Reset the simulator appearance.

---

## Self-review notes

- **Spec coverage, Part 4:**
  - remote-owner actor and the header: Task 1;
  - the ten-command allowlist on both gates: Tasks 1 and 3;
  - `djl/multipost/workspaces`: Tasks 2 and 3;
  - chunked upload (384 KiB, 100 MB checked up front): Tasks 4 and 7;
  - `djlMultiPost`: Tasks 3 and 7;
  - the thread rule: Task 2 gives each workspace a thread — the chat's own or its newest;
  - the composer: Tasks 9 and 10;
  - Autopilot with confirmation: Tasks 9 and 10;
  - Connect on computer via `openScreen`: Tasks 7, 9 and 10;
  - offline: Task 9;
  - the post card: Task 11;
  - guests: Task 5;
  - the simulator in light and dark: Task 12.
- **Names used across tasks:**
  - `X-DJL-MultiPost-Actor: remote-owner`;
  - `djl/multipost/{workspaces,state,quickPost,approveDraft,submitDraft,verifyJob,cancelJob,retryJob,setAutopilot,connectAccount,openJob,upload,media}`;
  - `MultiPostRepository.post` (approve then submit);
  - `MultiPostLink.openAccountsOnComputer`;
  - `DesktopController.supportsMultiPost`;
  - `multiPostTone` and `multiPostTonePending`.
