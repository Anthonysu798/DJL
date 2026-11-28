# Phone composer pickers (`$`, `@`, `/`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Typing `$`, `@` or `/` in the phone's paired-computer composer opens the desktop's grouped pop-up (skills, plugins, MCP, servers, files, subagents, commands), and every pick really reaches the agent.

**Architecture:** The bridge (`apps/remote-gateway`) gains one read method, `djl/composer/catalog`. It calls existing desktop WS methods and returns their data mostly unshaped, and it advertises `djlComposerCatalog`. Its `dispatchTurn` now forwards the phone's `skill`, `mention` and image input items as `message.skills`, `message.mentions` and `message.attachments`. The phone ports the desktop's trigger detection, ranking, skill grouping and menu building to pure Dart. A floating glass pop-up sits above the composer and the keyboard stays up. It replaces the old bottom-sheet context picker.

**Tech Stack:** Node CommonJS + `node:test` (bridge), TypeScript + vitest (Electron `apps/desktop`), Flutter 3.38.5 / Dart (`apps/mobile`), ARB l10n.

**Spec:** `docs/superpowers/specs/2026-11-27-phone-posting-pickers-usage-about-design.md`, Part 3 plus "Decisions" and "My calls".

## Global Constraints

- Flutter app is `apps/mobile` (Flutter 3.38.5). Run mobile tests from `apps/mobile`: `flutter test <path>`. The full mobile suite has a known baseline of 31 failures, all in `test/live/*` and `test/core/remote_transport_test.dart`. It must not get worse.
- Phone bridge is `apps/remote-gateway`. Run its tests from `apps/remote-gateway`: `node --test ./test/<file>.test.js`, or `bun run test` for the whole suite (`node --test ./test/*.test.js`). The desktop server is `apps/server`, contracts are `packages/contracts`, the desktop UI is `apps/web` and Electron is `apps/desktop` (tests: `cd apps/desktop && bunx vitest run <file>`).
- Never run root `bun fmt`. Format only the files you touched. Use `dart format <files>` from `apps/mobile`, and `bunx oxfmt <files>` from the repo root for JS/TS.
- Commit steps are written as "Checkpoint: commit (only if the user has asked for commits in this session)". The user commits only on request.
- Keep TextFields mounted across theme and glass toggles. Wrappers are always present; use null painters instead of conditional wrappers. The pop-up is an `OverlayPortal` that is always in the tree, so the composer `TextField` never moves.
- Light-theme glass helpers live in `apps/mobile/lib/core/presentation/djl_control_surface.dart` (`DjlControlSurface`, `DjlGlassPanel`, `djlMenuGlassSettings`). The pop-up uses `DjlGlassPanel(clear: true, radius: 22)`, the same as `DesktopMenuPanel`.
- New strings go in `apps/mobile/lib/l10n/app_{en,zh,zh_Hant,ja,ko,es,fr}.arb`, all seven. `app_en.arb` is the template. Regenerate with `flutter gen-l10n` from `apps/mobile`; the generated `app_localizations*.dart` files are checked in.
- Guests: `apps/remote-gateway/src/guest-scope.js` is default-deny. `djl/composer/catalog` gets a test proving guests (chat, viewer and agent roles) are refused.
- Capability flag: the Electron adapter's `initialize` (`electron-app-server-adapter.js:648-657`, next to `djlGroups`) adds `djlComposerCatalog: true`. The phone reads it next to `supportsGroups` (`desktop_controller.dart:1571`). Without it the pop-up shows one row: "Update DJL on your computer to use this". Picks would otherwise be silently dropped by older bridges.
- Cross-plan interface: Part 2 owns `djl/desktop/openScreen` and `DesktopController.openScreenOnComputer(...)`. Part 3 neither defines nor uses them. Reuse Part 2's l10n key `desktopFeatureNeedsUpdate` ("Update DJL on your computer to use this"); do not add another.
- Paired computer only. Cloud chats are untouched.
- Existing methods `skills/list`, `plugin/list` and `fuzzyFileSearch` keep their current replies for older phones. The only change is additive: `fuzzyFileSearch` adds `kind` and an opt-in `includeFolders`.
- The inserted text matches the desktop:
  - a skill is `/<name> `, or `/skill:<name> ` for Pi;
  - a plugin, MCP server or SSH server is `@name `, written `@"…"` when the name has whitespace;
  - a file or folder is `@path `;
  - a subagent is `@alias()` with the cursor inside the parentheses.

## Review Focus

- **One discovery source fails** (say `provider.readPlugin` throws for one plugin, or `servers.list` errors). The pop-up should still show every other group, and the bridge should report the failure in `errors[]` rather than reject the whole call. Pinned in Task 3: "one failing source is reported and the rest of the catalog still arrives".
- **An image-only phone message, or a malformed image item.** An image with no text must send, not fail with "A message is required." A non-`data:image/…;base64,` image must be refused with a clear error, never dropped. Pinned in Task 1.
- **Names with spaces or CJK.** An example is the MCP mention `mcp:DJL Work Tools (djl/multipost)`, or a folder named `My Docs`. It must be inserted quoted (`@"…"`), keep its context, and not be appended a second time at send. Pinned in Task 6: "quoted mention tokens are found in the text and not appended twice".
- **The chat, Mac or connection changes while the pop-up is open, or while a file search is in flight.** Late catalog or file results must not show or insert into the new chat. Pinned in Task 8: "reset drops late catalog and file results".
- **A non-collapsed selection, or a cursor in the middle of text.** No pop-up while text is selected. Picking replaces only the trigger range, and the text after the cursor is kept with a single space. Pinned in Task 8 ("a ranged selection shows no pop-up") and Task 4 (the ported replacement tests).

---

## File Structure

Bridge (`apps/remote-gateway`):
- Modify `src/electron-app-server-adapter.js`. It gains:
  - the `djlComposerCatalog` flag;
  - a `djl/composer/catalog` case;
  - `dispatchTurn` forwarding of skills, mentions and attachments;
  - `fuzzyFileSearch` folders;
  - a `composerBuiltIns` option.
- Create `src/electron-composer-catalog.js`, which reads and lightly shapes the catalog (it follows the `electron-groups.js` pattern).
- Modify `src/codex-transport.js` and `src/bridge.js` to pass `composerBuiltIns` through to the adapter.
- Test: `test/electron-composer-catalog.test.js` (new), plus `test/electron-app-server-adapter.test.js` and `test/guest-scope.test.js`.

Electron (`apps/desktop`):
- Create `src/remoteGatewayBuiltIns.ts`, which turns `BUILT_IN_PLUGINS` and `BUILT_IN_SKILLS` from `@djl/contracts` into plain JSON with no `instructions`. The bridge cannot import the TS contracts, so the Electron child hands them over.
- Modify `src/remoteGatewayChild.ts` to pass them to `startBridge`.
- Test: `src/remoteGatewayBuiltIns.test.ts`.

Phone, pure domain (`apps/mobile/lib/features/desktop/domain/`):
- `composer_trigger.dart`: port of `detectComposerTrigger`, `replaceTextRange`, the insertion spacing helpers, `formatComposerMentionToken` and `skillMentionPrefix`.
- `composer_discovery.dart`: port of `rankProviderDiscoveryItems` and `normalizeProviderDiscoveryText`.
- `skill_origin.dart`: port of `apps/web/src/lib/skillOrigin.ts`.
- `composer_catalog.dart`: the catalog JSON model, plus the desktop's catalog dedupe (ChatView `providerSkills` memo).
- `composer_menu.dart`: menu items, grouping and insertion, ported from `useComposerCommandMenuItems.ts`, `groupCommandItems` and `onSelectComposerItem`.
- Modify `desktop_composer.dart` for the skill prefix and quoted mention tokens.

Phone, data and presentation:
- Modify `data/desktop_composer_repository.dart`: add `catalog(...)` and folders in `files(...)`.
- Modify `presentation/desktop_controller.dart`: add `supportsComposerCatalog`.
- Create `presentation/desktop_composer_popup_controller.dart`, a ChangeNotifier that owns the trigger, the catalog and file results.
- Create `presentation/desktop_composer_popup.dart`, the glass pop-up widget.
- Modify `presentation/desktop_chat_page.dart` to wire the pop-up, make the + menu's "Add context" open it on `@`, and remove `_pickContext`.
- Delete `presentation/desktop_context_picker.dart` and `test/features/desktop_context_picker_test.dart`.
- Modify `integration_test/composer_test.dart`, which drives the old sheet.
- Tests (new): `test/features/composer_trigger_test.dart`, `composer_discovery_test.dart`, `skill_origin_test.dart`, `composer_catalog_test.dart`, `composer_menu_test.dart`, `desktop_composer_popup_controller_test.dart`, `desktop_composer_popup_test.dart`. The existing `desktop_composer_repository_test.dart` and `desktop_composer_domain_test.dart` are extended.

---

### Task 1: Bridge forwards skills, mentions and images on turn start

**Files:**
- Modify: `apps/remote-gateway/src/electron-app-server-adapter.js:807-838` (`dispatchTurn`). The helpers go near `extractInputText` (l.1453).
- Test: `apps/remote-gateway/test/electron-app-server-adapter.test.js`

**Interfaces:**
- Consumes: the phone input items built by `DesktopComposerDraft.input()` (`apps/mobile/lib/features/desktop/domain/desktop_composer.dart:131-195`):
  - `{type:'image', url|image_url: dataUrl}`;
  - `{type:'skill', id, name, path?}`;
  - `{type:'mention', name, path}`.
- Produces: the `thread.turn.start` message `{messageId, role:"user", text, attachments, skills?, mentions?}`, matching `ClientThreadTurnStartCommand` (`packages/contracts/src/orchestration.ts:1385-1396`). It also produces the pure helpers below.
  - `readInputSkills(input) -> Array<{name, path}>`
  - `readInputMentions(input) -> Array<{name, path}>`
  - `readInputImageAttachments(input) -> Array<{type:"image", name, mimeType, sizeBytes, dataUrl}>`
  - All three are exported next to `extractInputText`.

- [ ] **Step 1: Write the failing tests.** They use the existing `createStreamingBackend(snapshot)` and `flushMicrotasks` pattern from the test "Electron adapter asks for streaming delivery on phone-started turns" (l.1319).

```js
test("phone skill and mention items reach the turn as message skills and mentions", async () => {
  // input: text "/deploy @GitHub go",
  //   {type:"skill", id:"deploy", name:"deploy", path:"/s/deploy/SKILL.md"},
  //   {type:"skill", id:"nopath", name:"nopath"},                       // dropped: no path
  //   {type:"mention", name:"GitHub", path:"plugin://GitHub@codex"},
  //   {type:"mention", name:"GitHub", path:"plugin://GitHub@codex"}      // duplicate path
  const message = dispatched.payload.message;
  assert.equal(message.text, "/deploy @GitHub go");
  assert.deepEqual(message.skills, [{ name: "deploy", path: "/s/deploy/SKILL.md" }]);
  assert.deepEqual(message.mentions, [{ name: "GitHub", path: "plugin://GitHub@codex" }]);
  assert.deepEqual(message.attachments, []);
});

test("phone images become upload attachments instead of being dropped", async () => {
  // input: text "look", {type:"image", url:"data:image/png;base64,iVBORw0KGgo="},
  //        {type:"image", image_url:"data:image/jpeg;base64,/9j/"}
  assert.deepEqual(message.attachments, [
    { type: "image", name: "image-1.png", mimeType: "image/png", sizeBytes: 8,
      dataUrl: "data:image/png;base64,iVBORw0KGgo=" },
    { type: "image", name: "image-2.jpg", mimeType: "image/jpeg", sizeBytes: 2,
      dataUrl: "data:image/jpeg;base64,/9j/" },
  ]);
  assert.equal("skills" in message, false);
  assert.equal("mentions" in message, false);
});

test("an image-only phone message is sent", async () => {
  // input: only {type:"image", url:"data:image/png;base64,iVBORw0KGgo="}
  assert.equal(message.text, "");
  assert.equal(message.attachments.length, 1);
});

test("a malformed phone image is refused, not dropped", async () => {
  // input: text "x", {type:"image", url:"https://example.test/a.png"}
  // the response carries error.message "Invalid image attachment." and no dispatchCommand happened
});
```

- [ ] **Step 2: Run the tests and watch them fail.**
  - Run: `cd apps/remote-gateway && node --test ./test/electron-app-server-adapter.test.js`
  - Expected: 4 new failures. Today `attachments` is `[]`, there are no `skills`, and an image-only message throws "A message is required."
- [ ] **Step 3: Implement the three helpers and use them in `dispatchTurn`.**
  - `readInputSkills` keeps items whose `type === "skill"` and that have a non-empty trimmed `name` and `path`. It dedupes by `name|path`, in order.
  - `readInputMentions` keeps `type === "mention"` items with a non-empty `name` and `path`. It dedupes by `path`, and the last item with the same `name` wins, as in the desktop's `updateSelectedComposerMentions`.
  - `readInputImageAttachments` reads `url`, `image_url` or `imageUrl` from `type === "image"` items.
    - The source must match `/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]*)$/i`. Otherwise it throws `new Error("Invalid image attachment.")`.
    - `sizeBytes` is the decoded byte length: `Buffer.from(b64, "base64").length`.
    - The name is `image-<n>.<ext>`, where `ext` is the subtype with `jpeg`→`jpg` and `svg+xml`→`svg`.
  - In `dispatchTurn`, require `messageText || attachments.length > 0`; otherwise keep the existing "A message is required." The message gets `attachments`, plus `skills` and `mentions` only when they are non-empty.
- [ ] **Step 4: Run the tests and watch them pass.** Same command. Expected: PASS, including every earlier test in the file.
- [ ] **Step 5: Format.** `bunx oxfmt apps/remote-gateway/src/electron-app-server-adapter.js apps/remote-gateway/test/electron-app-server-adapter.test.js`
- [ ] **Step 6: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 2: Hand the desktop's built-in plugins and skills to the bridge

**Files:**
- Create: `apps/desktop/src/remoteGatewayBuiltIns.ts`
- Create: `apps/desktop/src/remoteGatewayBuiltIns.test.ts`
- Modify: `apps/desktop/src/remoteGatewayChild.ts:9-17` (the `GatewayModule.startBridge` option type) and `:113` (the `startBridge` call)
- Modify: `apps/remote-gateway/src/bridge.js:782-790` (the `startBridge` params) and `:1010-1018` (the `createCodexTransport` call)
- Modify: `apps/remote-gateway/src/codex-transport.js:13-30`
- Modify: `apps/remote-gateway/src/electron-app-server-adapter.js:75-85` (a new option, `composerBuiltIns = { plugins: [], skills: [] }`)

**Interfaces:**
- Produces: `remoteGatewayComposerBuiltIns(): RemoteGatewayComposerBuiltIns` with this shape:

```ts
interface RemoteGatewayComposerBuiltIns {
  plugins: Array<{
    plugin: ProviderPluginDescriptor;
    mention: ProviderMentionReference;
    mcpServers: string[];
  }>;
  skills: Array<Omit<ProviderSkillDescriptor, never>>; // BUILT_IN_SKILLS minus `instructions`
}
```

- Produces: the option `composerBuiltIns`, which flows `startBridge` → `createCodexTransport` → `createElectronAppServerTransport`. Task 3 reads it.
- The CLI path (`djl-remote up`) passes nothing, so the default is empty lists.

- [ ] **Step 1: Write the failing vitest test** `remoteGatewayBuiltIns.test.ts`:
  - "built-ins for the phone bridge are plain JSON without agent instructions";
  - `JSON.parse(JSON.stringify(x))` deep-equals `x`;
  - no skill has an `instructions` key;
  - `x.plugins.map(p => p.mention)` contains `MULTIPOST_PLUGIN_MENTION`;
  - the multipost entry's `mcpServers` equals `[MULTIPOST_MCP_NAME]`;
  - `x.skills.length === BUILT_IN_SKILLS.length`.
- [ ] **Step 2: Run the test and watch it fail.** `cd apps/desktop && bunx vitest run src/remoteGatewayBuiltIns.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement the module.** Map `BUILT_IN_PLUGINS` to `{plugin, mention, mcpServers: [...mcpServers]}` and `BUILT_IN_SKILLS` to the skills with `instructions` destructured away. In `remoteGatewayChild.ts`, pass `composerBuiltIns: remoteGatewayComposerBuiltIns()` to `gateway.startBridge`. Then thread the same named option through `bridge.js` and `codex-transport.js`, unchanged, into `createElectronAppServerTransport`.
- [ ] **Step 4: Run the tests and watch them pass.** Run the vitest test above, then `cd apps/remote-gateway && bun run test`. Expected: PASS. The bridge suite has no regressions.
- [ ] **Step 5: Format** the touched files with `bunx oxfmt <files>`.
- [ ] **Step 6: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 3: Bridge method `djl/composer/catalog`, capability flag, folders in file search

**Files:**
- Create: `apps/remote-gateway/src/electron-composer-catalog.js`
- Create: `apps/remote-gateway/test/electron-composer-catalog.test.js`
- Modify: `apps/remote-gateway/src/electron-app-server-adapter.js`:
  - `initialize` l.648-657;
  - the switch l.673-678;
  - `fuzzyFileSearch` l.848-882.
- Test: `apps/remote-gateway/test/electron-app-server-adapter.test.js`, `apps/remote-gateway/test/guest-scope.test.js`

**Interfaces:**
- Consumes: `composerBuiltIns` (Task 2), and these desktop WS tags, called with `rpc.request(tag, payload)`:
  - `provider.getComposerCapabilities {provider}`;
  - `provider.listSkills {provider, cwd, threadId?}`;
  - `provider.listSkillsCatalog {cwd?}`;
  - `server.getSettings {}` (reads `skills.disabled`);
  - `provider.listCommands {provider, cwd, threadId?}`;
  - `provider.listPlugins {provider, cwd?, threadId?}`;
  - `provider.readPlugin {provider, marketplacePath, pluginName, cwd?, threadId?}`;
  - `plugins.getSnapshot {}`;
  - `servers.list {}`;
  - `provider.listAgents {provider, cwd?}`.
- Produces `createComposerCatalog({ request, builtIns, diagnostics }) -> { read({ provider, cwd, threadId }) }` and the pure functions `mcpMention(name, pluginMention)` and `djlPluginSuggestions(snapshot, builtInPluginIds)`.
- Produces the bridge reply to `djl/composer/catalog {threadId} | {provider, cwd?}`. Task 6 decodes it:

```js
{
  provider: "claudeAgent", cwd: "/repo" | null,
  skillsSource: "provider" | "catalog",
  disabledSkillNames: ["…"],            // [] unless skillsSource === "catalog"
  skills: [{ name, path, enabled, scope?, plugin?, description?, displayName?, shortDescription? }],
                                        // composerBuiltIns.skills first, then the source's skills
  commands: [{ name, description? }],   // provider-native only
  plugins: [{ id, name, displayName?, shortDescription?, mcpOf?, mention: { name, path } }],
                                        // order: built-in plugins, DJL plugins, provider plugins,
                                        // built-in MCP servers, provider MCP servers
  servers: [{ id, name, host, port, username, tags, permissionTier, mention: { name, path: "ssh://<id>" } }],
  agents: [{ name, displayName, description? }],
  errors: [{ source: "skills"|"commands"|"plugins"|"mcp"|"djlPlugins"|"servers"|"agents"|"capabilities", message }]
}
```

- [ ] **Step 1: Write the failing catalog-module tests.** They use a fake `request(tag, payload)` that records calls.
  - "catalog lists a provider's own skills when it can discover them, built-ins first": capabilities `{supportsSkillDiscovery:true}`. `provider.listSkills` is called with `{provider:"cursor", cwd:"/repo"}`. `skills[0].path` is the first built-in's path. `skillsSource === "provider"`. `listSkillsCatalog` is never called.
  - "Pi always uses its own skill list": provider `pi` with capabilities `{}`. `provider.listSkills` is still called.
  - "catalog falls back to the cross-provider skills catalog and passes disabled names":
    - capabilities `{}`;
    - `listSkillsCatalog` gets `{cwd:"/repo"}`;
    - `server.getSettings` returns `{skills:{disabled:["Old"]}}`;
    - `disabledSkillNames` deep-equals `["Old"]`;
    - each skill keeps `scope`, `path`, `plugin` and `interface.displayName` (as `displayName`).
  - "catalog asks the thread's provider for plugins and reads each one's MCP servers":
    - capabilities `{supportsPluginDiscovery:true}`;
    - `listPlugins` gets `{provider:"claudeAgent", cwd:"/repo", threadId:"t1"}`;
    - an installed `Linear` plugin in marketplace `openai` (path `/m`) becomes `mention {name:"Linear", path:"plugin://Linear@openai"}`;
    - an uninstalled plugin is left out;
    - `readPlugin` returns `mcpServers:["linear-api"]`, which produces an entry with `mcpOf:"Linear"` and `mention: mcpMention("linear-api", {name:"Linear", path:"plugin://Linear@openai"})`.
  - "mcpMention matches the desktop's encoding": `mcpMention("DJL Work Tools", {name:"multipost", path:"plugin://djl/multipost"})` deep-equals `{name:"mcp:DJL Work Tools (djl/multipost)", path:"plugin://djl-mcp/plugin%3A%2F%2Fdjl%2Fmultipost/DJL%20Work%20Tools"}`.
  - "catalog offers ready DJL plugins and registered servers without their credentials":
    - `plugins.getSnapshot` has one `builtIn:true` plugin, one installed-and-enabled plugin with every app connected, and one with a disconnected app;
    - only the first two appear, with `mention.path` `plugin://djl-plugin/<id>`;
    - a plugin whose id is in `builtInPluginIds` is skipped;
    - a `servers.list` record with `auth` and `notes` comes back with exactly the keys `id, name, host, port, username, tags, permissionTier, mention`.
  - "one failing source is reported and the rest of the catalog still arrives": `servers.list` and one `readPlugin` reject. `read()` resolves, `servers` is `[]`, `errors` contains `{source:"servers"}` and `{source:"mcp"}`, and the skills and plugins are present.
  - "commands come only from providers that list them": `supportsNativeSlashCommandDiscovery:true` calls `provider.listCommands`; without it, `commands` is `[]` and the method is not called.
- [ ] **Step 2: Write the failing adapter and guest tests.** They use `createDiscoveryTransport` (l.1701).
  - "initialize advertises the composer catalog": `capabilities.djlComposerCatalog === true` and `djlGroups` is still `true`.
  - "djl/composer/catalog resolves provider and cwd from the thread": the fixture thread has provider `opencode` and project root `PROJECT_WORKSPACE_ROOT`. The `provider.getComposerCapabilities` payload is `{provider:"opencode"}`, and the reply's `cwd === PROJECT_WORKSPACE_ROOT`. With `worktreePath` set, the cwd is the worktree.
  - "djl/composer/catalog without a thread needs a provider": params `{}` give the error "Choose a model before using the picker." Params `{provider:"codex", cwd:"/a"}` succeed.
  - "fuzzy file search includes folders when the phone asks": `{includeFolders:true}` sends a `projects.searchEntries` payload with no `kind`, and the results carry `kind`. Without the flag the payload keeps `kind:"file"`, as the existing test at l.1653 expects.
  - In `test/guest-scope.test.js`, add `"djl/composer/catalog"` to the deny list in "only the guest's own group and thread can be read or written" (l.61-97). Add one assertion that `guestAdapterRequest(viewer, "djl/composer/catalog", {})` and the agent-role scope both return `{kind:"deny"}`.
- [ ] **Step 3: Run the tests and watch them fail.**
  - Run: `cd apps/remote-gateway && node --test ./test/electron-composer-catalog.test.js ./test/electron-app-server-adapter.test.js ./test/guest-scope.test.js`
  - Expected: the new tests fail. The guest assertions already pass (default-deny); keep them as the regression guard.
- [ ] **Step 4: Implement.**
  - In `electron-composer-catalog.js`:
    - Run the sources with `Promise.allSettled`.
    - Use `provider === "pi" || caps.supportsSkillDiscovery` to pick `listSkills` (which needs a cwd; without one, skip it). Otherwise use `listSkillsCatalog`.
    - A plugin is installed when `installed || enabled || installPolicy === "INSTALLED_BY_DEFAULT"`.
    - Cap `readPlugin` at the first 16 installed plugins.
    - Port `djlPluginSuggestions` from `apps/web/src/lib/composerPluginSuggestions.ts`.
    - Built-in MCP entries come from `builtIns.plugins[].mcpServers` through `mcpMention`.
  - In the adapter:
    - add `case "djl/composer/catalog": return readComposerCatalog(params);`;
    - `readComposerCatalog` takes provider and cwd from the thread when `threadId` is given: `thread.modelSelection.provider`, then `thread.worktreePath || project.workspaceRoot`. This is the same cwd rule as `appServerThread` (l.1170).
  - Add `djlComposerCatalog: true` to `initialize`. `fuzzyFileSearch` omits `kind` when `params.includeFolders === true` and always copies `entry.kind` into each file.
  - Not a mutation: leave `MUTATION_METHODS` unchanged.
- [ ] **Step 5: Run the tests and watch them pass.** Same command, then `bun run test`. Expected: PASS, with no regressions.
- [ ] **Step 6: Format.** `bunx oxfmt` on the touched bridge files.
- [ ] **Step 7: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 4: Dart port of trigger detection and replacement

**Files:**
- Create: `apps/mobile/lib/features/desktop/domain/composer_trigger.dart`
- Test: `apps/mobile/test/features/composer_trigger_test.dart`

**Interfaces:**
- Produces:

```dart
enum ComposerTriggerKind { mention, slashCommand, slashModel, skill }
class ComposerTrigger { // const, value equality
  const ComposerTrigger({required this.kind, required this.query, required this.rangeStart, required this.rangeEnd});
}
ComposerTrigger? detectComposerTrigger(String text, int cursor);
({String text, int cursor}) replaceTextRange(String text, int rangeStart, int rangeEnd, String replacement);
({String text, int cursor}) applyComposerTriggerReplacement(String text, ComposerTrigger trigger, String base, {int cursorOffset = 0});
String formatComposerMentionToken(String path); // strips a leading "@"; quotes when it contains whitespace
String skillMentionPrefix(String provider);     // "pi" -> "/skill:", else "/"
```

- `applyComposerTriggerReplacement` ports `ensureLeadingSpaceForReplacement` and `extendReplacementRangeForTrailingSpace` (`apps/web/src/composerTriggerInsertion.ts`). The returned cursor is `start + replacement.length + cursorOffset`.
- Whitespace is space, `\n`, `\t` and `\r`. The phone has no terminal placeholder.

- [ ] **Step 1: Write the failing tests.** Port, one for one, every `detectComposerTrigger` case in `apps/web/src/composer-logic.test.ts:15-247` (22 tests) with the same names, inputs and expected `ComposerTrigger` values. Also port the `replaceTextRange` cases at l.249-257 and l.351-369. Add:
  - "applyComposerTriggerReplacement adds a leading space after a non-space and eats one trailing space": text `@foo@ba rest`, the trigger from `detectComposerTrigger(text, 7)` and base `@bar ` give `@foo @bar rest` with the cursor at 10.
  - "agent insertion puts the cursor inside the parentheses": `@re` with base `@review()` and `cursorOffset: -1` gives cursor 8.
  - "formatComposerMentionToken quotes whitespace": `My Docs/a.md` gives `@"My Docs/a.md"`, and `@src/a.dart` gives `@src/a.dart`.
  - "Pi skills use /skill:": `skillMentionPrefix('pi') == '/skill:'` and `skillMentionPrefix('codex') == '/'`.
- [ ] **Step 2: Run the tests and watch them fail.** `cd apps/mobile && flutter test test/features/composer_trigger_test.dart`. Expected: FAIL (library missing).
- [ ] **Step 3: Implement** the port, line for line with `composer-logic.ts:33-72` and `:301-397`.
- [ ] **Step 4: Run the tests and watch them pass.** Same command, expected PASS.
- [ ] **Step 5: Format.** `dart format` the two files.
- [ ] **Step 6: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 5: Dart ports of discovery ranking and skill origin

**Files:**
- Create: `apps/mobile/lib/features/desktop/domain/composer_discovery.dart`
- Create: `apps/mobile/lib/features/desktop/domain/skill_origin.dart`
- Test: `apps/mobile/test/features/composer_discovery_test.dart`, `apps/mobile/test/features/skill_origin_test.dart`

**Interfaces:**
- Produces:

```dart
typedef DiscoveryField = ({String? value, int weight});
String normalizeDiscoveryText(String? value);
List<T> rankDiscoveryItems<T>(List<T> items, String query, List<DiscoveryField> Function(T) fields);

enum SkillOriginKind { builtin, claude, codex, shared, djl, other }
class SkillOrigin { const SkillOrigin({required this.kind, this.provider, this.plugin, this.project = false}); }
enum SkillGroupKey { suggested, builtin, claude, codex, shared, other } // declaration order == display order
SkillOrigin resolveSkillOrigin({String? scope, required String path, String? plugin});
bool isSkillNativeTo(SkillOrigin origin, String provider);
SkillGroupKey skillGroupKey(SkillOrigin origin, String provider);
List<T> orderSkillsByGroup<T>(List<T> items, SkillGroupKey Function(T) groupOf); // stable
```

- The ranking is an exact port of `apps/web/src/lib/providerDiscovery.ts:27-196`:
  - scores 0 / 10 / 20+i / 30+i / 40+i / 80+coverage / 120+subsequence;
  - fuzzy matching only on weight-0 fields;
  - secondary weight 200, tertiary weight 400.
- `SCOPE_PROVIDER` and `isSkillNativeTo` copy `skillOrigin.ts:31-87` exactly, including doubao/deepseek → Claude and muse → shared.

- [ ] **Step 1: Write the failing tests.**
  - Port `apps/web/src/lib/providerDiscovery.test.ts`: "prioritizes skill name and display-name matches over weaker field matches" (expected order `check-code, swiftui-liquid-glass, stripe-integration, name-prospector`) and "matches compact queries across normalized separators" (`checkcode` → `[check-code]`). Inside the test, use a fields lambda equal to `buildSkillSearchFields`: name 0, displayName 0, shortDescription 200, description 200, path 400.
  - Port the two tests under `describe("$ skill groups")` from `apps/web/src/components/chat/ComposerCommandMenu.test.ts:174-220`. Expect the groups `[suggested: [superpowers:brainstorming, frontend]], [builtin: [social-publish]], [codex: [check-code]], [shared: [share]]` for provider `claudeAgent`. A project `.claude` skill resolves to `claude` with `project: true`; it is `suggested` for `doubao` and `claude` for `codex`.
  - Add "unknown scopes map to their provider": scope `cursor` gives kind `other` with provider `cursor`, which is native to `cursor` and not to `codex`.
- [ ] **Step 2: Run the tests and watch them fail.** `flutter test test/features/composer_discovery_test.dart test/features/skill_origin_test.dart`. Expected: FAIL.
- [ ] **Step 3: Implement both ports.**
- [ ] **Step 4: Run the tests and watch them pass.** Expected: PASS.
- [ ] **Step 5: Format.** `dart format`.
- [ ] **Step 6: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 6: Catalog model, repository, capability flag, context tokens

**Files:**
- Create: `apps/mobile/lib/features/desktop/domain/composer_catalog.dart`
- Modify: `apps/mobile/lib/features/desktop/data/desktop_composer_repository.dart` (add `catalog`; `files` at l.164-196)
- Modify: `apps/mobile/lib/features/desktop/domain/desktop_composer.dart:33-63` (`DesktopComposerContext`) and the missing-token check at l.149-170
- Modify: `apps/mobile/lib/features/desktop/presentation/desktop_controller.dart`: a field near l.913-916, set near l.1571-1576
- Test: `apps/mobile/test/features/composer_catalog_test.dart` (new), `test/features/desktop_composer_repository_test.dart`, `test/features/desktop_composer_domain_test.dart`

**Interfaces:**
- Consumes: the Task 3 reply shape, plus `skill_origin.dart` (Task 5) and `formatComposerMentionToken` and `skillMentionPrefix` (Task 4).
- Produces:

```dart
class ComposerMention { final String name, path; }
class ComposerSkill { final String name, path; final bool enabled; final String? scope, plugin, description, displayName, shortDescription; }
class ComposerPlugin { final String id, name; final String? displayName, shortDescription, mcpOf; final ComposerMention mention; bool get isMcp => mention.path.startsWith('plugin://djl-mcp/'); }
class ComposerServer { final String id, name, host, username, permissionTier; final int port; final List<String> tags; final ComposerMention mention; }
class ComposerAgent { final String name, displayName; final String? description; }
class ComposerNativeCommand { final String name; final String? description; }
class ComposerCatalog {
  final String provider; final String? cwd; final String skillsSource;
  final List<ComposerSkill> skills; final List<String> disabledSkillNames;
  final List<ComposerNativeCommand> commands; final List<ComposerPlugin> plugins;
  final List<ComposerServer> servers; final List<ComposerAgent> agents;
  final List<({String source, String message})> errors;
  factory ComposerCatalog.fromJson(RemoteJson json); // skips malformed rows, never throws on one bad row
  /// The desktop's ChatView `providerSkills` memo: for a "catalog" source, drop disabled names
  /// and keep one skill per lower-cased name, preferring the copy native to [provider].
  List<ComposerSkill> visibleSkills();
}
// DesktopComposerRepository
Future<ComposerCatalog> catalog({String? threadId, String? provider});  // sends {threadId} or {provider, cwd}
Future<List<RemoteJson>> files(String query, {String? cancellationToken, bool includeFolders = false}); // items keep `kind`
// DesktopComposerContext: new optional field `skillPrefix` ('/' default, '/skill:' for Pi), persisted in toJson/fromJson
// DesktopController
bool supportsComposerCatalog = false; // from initialize capabilities.djlComposerCatalog == true
```

- Token rules:
  - skill → `'${skillPrefix ?? '/'}$name'`;
  - plugin → `formatComposerMentionToken(name)`;
  - file → `formatComposerMentionToken(path!)`.
- The missing-token check treats a skill as present when the text contains `/name`, `/skill:name` or the legacy `$name`, so old drafts still work.

- [ ] **Step 1: Write the failing tests.**
  - `composer_catalog_test.dart`:
    - "catalog decodes every group and skips malformed rows": a skill without `path` and a server without `id` are dropped, and the rest decode.
    - "visible skills drop disabled names and prefer the provider's own copy": two `deploy` skills, scope `codex` and scope `claude`, with `provider: 'claudeAgent'`. Only the `claude` one remains. `disabledSkillNames: ['Old']` removes `old`.
    - "provider-sourced skills are not deduped": `skillsSource: 'provider'` keeps both.
  - `desktop_composer_repository_test.dart`:
    - "catalog sends the thread id, or provider and cwd": using the existing `ComposerTransport`, `calls.last` has method `djl/composer/catalog` with `{threadId: 't1'}`, and on the second call `{provider: 'codex', cwd: '/repo'}`.
    - "file search can include folders": params contain `'includeFolders': true`, and a returned `{'path': '/repo/lib', 'kind': 'directory'}` comes back as `{'path': 'lib', 'kind': 'directory'}`.
  - `desktop_composer_domain_test.dart`:
    - "skill tokens use the provider prefix and survive a JSON round trip": a skill context with `skillPrefix: '/skill:'` has token `/skill:deploy`, and fromJson(toJson()) is equal.
    - "quoted mention tokens are found in the text and not appended twice": a plugin context named `mcp:DJL Work Tools (djl/multipost)` with text `run @"mcp:DJL Work Tools (djl/multipost)" now` gives an `input()` text item equal to the trimmed text, with nothing appended.
    - "legacy $ skill tokens still count as present": text `$deploy go` with a `/`-prefixed context appends nothing.
  - A controller flag test belongs in the same domain test file as a widget-free check. If that is impractical, put it in `test/features/desktop_composer_fidelity_test.dart` style:
    - "initialize reads djlComposerCatalog": a `DraftTransport` subclass whose `initialize` returns `{'capabilities': {'djlComposerCatalog': true}}` gives `desktop.supportsComposerCatalog == true` after connect;
    - with `{}` it is false.
    - Use the helpers `DraftTransport` and `draftDesktop` from `test/features/desktop_new_chat_draft_test.dart`.
- [ ] **Step 2: Run the tests and watch them fail.** `flutter test test/features/composer_catalog_test.dart test/features/desktop_composer_repository_test.dart test/features/desktop_composer_domain_test.dart`. Expected: the new tests fail.
- [ ] **Step 3: Implement** the model, the repository methods, the context fields and tokens, and the flag. The flag is parsed in the same block as `supportsGroups`. Reset it to `false` on the legacy-initialize fallback branch (l.1578-1597).
- [ ] **Step 4: Run the tests and watch them pass.** Same command, plus `flutter test test/features/desktop_composer_send_test.dart test/features/desktop_composer_widget_test.dart`. Expected: PASS. Existing send tests are unchanged, except where they asserted a `$name` token. Update those to `/name` and note each in the task report.
- [ ] **Step 5: Format.** `dart format` the touched files.
- [ ] **Step 6: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 7: Menu items, grouping and insertion (pure Dart)

**Files:**
- Create: `apps/mobile/lib/features/desktop/domain/composer_menu.dart`
- Test: `apps/mobile/test/features/composer_menu_test.dart`

**Interfaces:**
- Consumes: Tasks 4–6.
- Produces:

```dart
enum PhoneSlashCommand { clear, model, plan, defaultMode, fast, fork } // slash text: clear, model, plan, default, fast, fork
class ComposerMenuEnvironment {
  final String provider;          // selected model's djlProvider (else the thread's modelProvider)
  final String? lockedProvider;   // the thread's provider once the chat has messages, else null
  final List<RemoteJson> models;  // DesktopController.models (id, model, displayName, djlProvider, providerDisplayName)
  final bool supportsPlan, supportsFastMode, canFork, idle; // idle == no running turn
}
sealed class ComposerMenuItem { String get id; String get label; String? get description; }
// subclasses: ComposerSkillItem(skill, group), ComposerPluginItem(plugin), ComposerServerItem(server),
// ComposerPathItem(path, isFolder, parent), ComposerHandoffItem(modelId, provider, providerLabel, modelName),
// ComposerAgentItem(alias, displayName, description), ComposerCommandItem(PhoneSlashCommand),
// ComposerNativeCommandItem(name, description), ComposerModelItem(modelId, name, providerLabel)
List<ComposerMenuItem> composerMenuItems({required ComposerTrigger trigger, required ComposerCatalog? catalog,
  required List<RemoteJson> files, required ComposerMenuEnvironment env});
enum ComposerGroupId { agents, plugins, mcp, servers, files, subagents, commands, models,
  suggested, builtin, claude, codex, shared, otherSkills }
class ComposerMenuGroup { final ComposerGroupId id; final bool showHeader; final List<ComposerMenuItem> items; }
List<ComposerMenuGroup> groupComposerMenuItems(List<ComposerMenuItem> items, ComposerTriggerKind kind);
typedef ComposerInsertion = ({String base, int cursorOffset, DesktopComposerContext? context, String? modelId, PhoneSlashCommand? command});
ComposerInsertion composerInsertion(ComposerMenuItem item, {required String provider});
```

Ported behaviour:
- **Item ids follow the desktop:**
  - `skill:<path>`;
  - `plugin:<id>`;
  - `server:<id>`;
  - `path:<kind>:<path>`;
  - `handoff-model:<provider>:<slug>`;
  - `agent:<provider>:<name>`;
  - `slash:<command>`;
  - `provider-command:<provider>:<name>`;
  - `model:<provider>:<slug>`.
- **`@` (mention).** Item order is handoffs, plugins (MCP included), servers, files, subagents (`useComposerCommandMenuItems.ts:126-245`).
  - Handoffs come from `env.models`. With an empty query there is the first model per provider; otherwise the ranked models. Each row is `@<providerDisplayName>` with the model name as its description.
  - The phone cannot create a cross-provider handoff through the bridge. Rows whose `djlProvider != env.lockedProvider` are hidden whenever `lockedProvider != null`.
  - Plugins are ranked with plugin fields (name 0, displayName 0, shortDescription 200).
  - Servers are ranked by name 0, host 200 and tags 300.
  - Subagents come from `catalog.agents`. They are ranked by name and displayName and labelled `@name`.
  - Groups: agents, plugins, mcp (`isMcp`), servers, files, subagents. This ports `groupCommandItems` l.338-386, with "local" renamed "files".
- **`$` (skill).** Rank `catalog.visibleSkills()` where `enabled` is true, then `orderSkillsByGroup`. Groups are consecutive runs per `SkillGroupKey`. A single group has `showHeader: false` (`groupSkillItems` l.299-327).
- **`/` (slashCommand).**
  - First come the `PhoneSlashCommand`s that the env allows, filtered by the query (prefix or ranked on the slash text):
    - `plan` and `defaultMode` need `supportsPlan && idle`;
    - `fast` needs `supportsFastMode && idle`;
    - `fork` needs `canFork`;
    - `clear` and `model` are always offered.
  - Then the ranked `catalog.commands`. Hide `automation`, and for Codex `review`. `export` stays as a provider-native command because the phone has no `/export`.
  - Then all ranked skills (not filtered on `enabled`), grouped like `$`.
  - Groups: `commands` (DJL + native), then the skill groups.
- **`/model` (slashModel).** Ranked `env.models` (displayName 0, model 0, providerDisplayName 200) as `ComposerModelItem`s, in one `models` group.
- **Insertion** (`ChatView.tsx:10486-10626`):

| Item | `base` | Other fields |
|---|---|---|
| path | `'${formatComposerMentionToken(path)} '` | context kind `file`, `id = path`, `name` = basename |
| skill | `'${skillMentionPrefix(provider)}${name} '` | context kind `skill`, `id = name`, `path`, `skillPrefix` |
| plugin, MCP or server | `'${formatComposerMentionToken(mention.name)} '` | context kind `plugin`, `id = mention.path`, `name = mention.name`, `path = mention.path` |
| native command | `'/$name '` | — |
| `PhoneSlashCommand.model` | `'/model '` | — |
| other phone commands | `''` | `command` set |
| handoff or model | `''` | `modelId` set |
| agent | `'@$alias()'` | `cursorOffset: -1` |

- [ ] **Step 1: Write the failing tests.**
  - "groups mention suggestions as agents, plugins, mcp, servers, files, then subagents". This ports `ComposerCommandMenu.test.ts:8-105`. With one item of each kind, the group ids are in that order.
  - "groups MCP references separately from plugins" (port of l.222-245).
  - "slash menu lists phone commands, then provider commands, then skills": with `supportsPlan: false`, `plan` and `default` are absent. `automation` is hidden. Codex `review` is hidden for provider `codex` and shown for `claudeAgent`.
  - "handoff rows to another provider are hidden once the chat has started": `lockedProvider: 'codex'` leaves only codex handoffs. `lockedProvider: null` gives one row per provider.
  - "a single skill group has no header".
  - "insertion matches the desktop": one assertion per row of the insertion table above, including Pi `/skill:deploy ` with `skillPrefix: '/skill:'` and the server context path `ssh://srv-1`.
- [ ] **Step 2: Run the tests and watch them fail.** `flutter test test/features/composer_menu_test.dart`. Expected: FAIL.
- [ ] **Step 3: Implement** `composer_menu.dart`.
- [ ] **Step 4: Run the tests and watch them pass.** Expected: PASS.
- [ ] **Step 5: Format.** `dart format`.
- [ ] **Step 6: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 8: Pop-up controller, glass pop-up widget and strings

**Files:**
- Create: `apps/mobile/lib/features/desktop/presentation/desktop_composer_popup_controller.dart`
- Create: `apps/mobile/lib/features/desktop/presentation/desktop_composer_popup.dart`
- Modify: `apps/mobile/lib/l10n/app_{en,zh,zh_Hant,ja,ko,es,fr}.arb`, then the generated `app_localizations*.dart`
- Test: `apps/mobile/test/features/desktop_composer_popup_controller_test.dart`, `apps/mobile/test/features/desktop_composer_popup_test.dart`

**Interfaces:**
- Consumes: Tasks 4–7.
- Produces:

```dart
class DesktopComposerPopupController extends ChangeNotifier {
  DesktopComposerPopupController({
    required Future<ComposerCatalog> Function() loadCatalog,
    required Future<List<RemoteJson>> Function(String query, String cancellationToken) searchFiles,
    Duration fileDebounce = const Duration(milliseconds: 180),
  });
  void update(TextEditingValue value, {required ComposerMenuEnvironment env, required bool supported});
  ComposerTrigger? get trigger; bool get visible; bool get unsupported; bool get loading; String? get error;
  List<ComposerMenuGroup> get groups;
  void dismiss();         // hidden until the trigger's (kind, rangeStart) changes or the trigger goes away
  void retry();           // reload the catalog after an error
  void reset();           // scope change: bump generation, drop catalog/files, hide
}
class DesktopComposerPopup extends StatelessWidget {
  const DesktopComposerPopup({super.key, required this.controller, required this.onSelected});
  final DesktopComposerPopupController controller;
  final ValueChanged<ComposerMenuItem> onSelected;
}
```

- **Controller rules.**
  - There is no trigger unless the selection is collapsed.
  - The catalog loads once per `reset()` generation, on the first trigger that needs it (`$`, `/`, `@`). Results from an older generation are ignored.
  - File search runs only for a mention trigger with a non-empty query and the catalog's cwd. It is debounced by `fileDebounce`, uses the cancellation token `mobile-composer-<generation>-<n>` and `includeFolders: true` (Task 6), and drops stale responses.
  - `supported == false` gives `visible` with `unsupported == true` and no requests.
- **Widget.**
  - `DjlGlassPanel(clear: true, radius: 22)` with `Key('composer_popup')`.
  - It is wrapped in `TextFieldTapRegion(onTapOutside: (_) => controller.dismiss())`, so tapping a row keeps the composer focused and the keyboard up.
  - A scrollable list with `maxHeight = 0.45 * MediaQuery.sizeOf(context).height`.
  - Section headers use the strings below.
  - Each row (`Key('composer_popup_row:${item.id}')`) shows an icon, then the name, then a one-line description, then a right-aligned source label.
  - Icons:
    - skill: `DesktopProviderMark` for the origin's provider, else `DjlIcons.book`;
    - plugin: `DjlIcons.tool`;
    - MCP: `DjlIcons.chip`;
    - server: `DjlIcons.terminal`;
    - file and folder: `DjlIcons.file` / `DjlIcons.folder`;
    - subagent: `DjlIcons.group`;
    - handoff and model: `DesktopProviderMark`;
    - command: `DjlIcons.code`.
  - Source labels port `commandMenuTrailingMeta` and `skillOriginLabel` (`ComposerCommandMenu.tsx:111-168`):
    - skill: Built-in, `Claude · <plugin|Project>`, `Codex · …`, Shared/Project, DJL, or the scope (default Personal);
    - plugin: Plugin or MCP;
    - server: the tier label;
    - path: the parent path;
    - command: `/cmd`;
    - subagent: the delegate string;
    - model: Models.
  - Loading, empty, error (tap to retry) and unsupported each render as a single row.
- **Strings** (key: en / zh / zh_Hant). Translate the other four locales (ja, ko, es, fr) with the same meaning.
  - `composerPopupGroupSuggested` (`{provider}`): For {provider} / 适用于 {provider} / 適用於 {provider}
  - `composerPopupGroupBuiltIn`: Built-in / 内置 / 內建
  - `composerPopupGroupClaude`: Claude / Claude / Claude
  - `composerPopupGroupCodex`: Codex / Codex / Codex
  - `composerPopupGroupShared`: Shared / 共享 / 共用
  - `composerPopupGroupOtherSkills`: Other skills / 其他技能 / 其他技能
  - `composerPopupGroupAgents`: Agents / 智能体 / 智能體
  - `composerPopupGroupPlugins`: Plugins / 插件 / 外掛
  - `composerPopupGroupMcp`: MCP / MCP / MCP
  - `composerPopupGroupServers`: Servers / 服务器 / 伺服器
  - `composerPopupGroupSubagents`: Subagents / 子代理 / 子代理
  - `composerPopupGroupFiles`: Files / 文件 / 檔案
  - `composerPopupGroupCommands`: Commands / 命令 / 命令
  - `composerPopupGroupModels`: Models / 模型 / 模型
  - `composerPopupSourcePlugin`: Plugin / 插件 / 外掛
  - `composerPopupSourceProject`: Project / 项目 / 專案
  - `composerPopupSourcePersonal`: Personal / 个人 / 個人
  - `composerPopupSourceSubagent`: Delegate to subagent / 委派给子代理 / 委派給子代理
  - `composerPopupTierApproveEach`: Approve each / 逐条批准 / 逐條批准
  - `composerPopupTierFull`: Full / 完全 / 完全
  - `composerPopupTierReadOnly`: Read-only / 只读 / 唯讀
  - `composerPopupMcpServerOf` (`{plugin}`): {plugin} MCP server / {plugin} MCP 服务器 / {plugin} MCP 伺服器
  - `composerPopupCommandClear`: Start a fresh chat / 开始新对话 / 開始新對話
  - `composerPopupCommandModel`: Switch the model for this chat / 切换此对话的模型 / 切換此對話的模型
  - `composerPopupCommandPlan`: Switch this chat into plan mode / 将此对话切换到计划模式 / 將此對話切換到計劃模式
  - `composerPopupCommandDefault`: Switch back to normal chat mode / 切换回普通对话模式 / 切換回一般對話模式
  - `composerPopupCommandFast`: Turn fast mode on or off / 开启或关闭快速模式 / 開啟或關閉快速模式
  - `composerPopupCommandFork`: Continue in a new chat / 在新对话中继续 / 在新對話中繼續
  - `composerPopupLoading`: Loading… / 正在加载… / 正在載入…
  - `composerPopupEmpty`: No matches / 没有匹配项 / 沒有符合項目
  - `composerPopupError`: Couldn't load from your computer. Tap to retry. / 无法从电脑加载，轻点重试。/ 無法從電腦載入，輕點重試。
  - `composerPopupSearchFiles`: Type to search files / 输入以搜索文件 / 輸入以搜尋檔案
  - (none for the update notice: reuse Part 2's `desktopFeatureNeedsUpdate`)

- [ ] **Step 1: Write the failing controller tests.** Use fake closures and `fakeAsync` for the debounce.
  - "typing $ loads the catalog once and shows skill groups"
  - "a ranged selection shows no pop-up": `TextEditingValue(text: '@sr', selection: TextSelection(baseOffset: 0, extentOffset: 3))` leaves `visible` false.
  - "file search waits for the debounce and ignores stale answers": queries `a` then `ab` within 180ms run one search, for `ab`. A late answer for an older token is dropped.
  - "reset drops late catalog and file results": complete the catalog completer after `reset()`. `groups` stays empty and `visible` is false.
  - "dismiss hides until the trigger changes": after `dismiss()`, the same `@sr` stays hidden, and `@sr @x` (a new rangeStart) shows again.
  - "an older desktop shows the update notice and makes no requests": with `supported: false`, `unsupported` is true and the loaders are never called.
  - "a catalog error offers retry": the first load throws, `error` is non-null, `retry()` loads again.
- [ ] **Step 2: Write the failing widget tests.** Pump a `MaterialApp` with a focused `TextField` and the pop-up above it, in light and dark themes.
  - "tapping a row keeps the keyboard up and reports the item": after tapping `composer_popup_row:skill:/s/deploy`, `onSelected` received the item, the field still has focus, and `tester.testTextInput.isVisible` is true.
  - "tapping outside closes the pop-up": `dismiss` was called.
  - "the list scrolls within 45% of the screen": with 40 rows on an 800-high view, the rendered `composer_popup` height is ≤ 360.
  - "rows show name, description and right-aligned source": the texts `deploy`, its description and `Claude · superpowers` are present.
  - "headers are localized": under `Locale('zh')` the header `适用于 Claude` is present.
- [ ] **Step 3: Run the tests and watch them fail.** `flutter test test/features/desktop_composer_popup_controller_test.dart test/features/desktop_composer_popup_test.dart`. Expected: FAIL.
- [ ] **Step 4: Add the strings to all seven arb files, run `flutter gen-l10n`, and implement the controller and widget.**
- [ ] **Step 5: Run the tests and watch them pass.** Same command, plus `flutter test test/l10n`. Expected: PASS.
- [ ] **Step 6: Format.** `dart format` the touched Dart files.
- [ ] **Step 7: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 9: Wire the pop-up into the chat page and remove the old picker

**Files:**
- Modify: `apps/mobile/lib/features/desktop/presentation/desktop_chat_page.dart`:
  - the field near l.135;
  - the listeners near l.237 and l.263;
  - the `case 'context'` at l.1350-1351;
  - `_pickContext` at l.1398-1425 (removed);
  - the composer at l.3107-3140;
  - the import at l.55.
- Delete: `apps/mobile/lib/features/desktop/presentation/desktop_context_picker.dart`, `apps/mobile/test/features/desktop_context_picker_test.dart`
- Modify: the arb files, removing the `chatUiContext*` keys that only the deleted sheet used. Before deleting each key, check with `grep -rn "<key>" lib --include=*.dart` excluding `lib/l10n/`. Re-run `flutter gen-l10n`.
- Modify: `apps/mobile/integration_test/composer_test.dart:107-129`. The `context(...)` helper drives the pop-up: tap "Add desktop context", type the query, tap the row.
- Test: `apps/mobile/test/features/desktop_composer_popup_page_test.dart` (new)

**Interfaces:**
- Consumes: `DesktopComposerPopupController`, `DesktopComposerPopup`, `composerInsertion`, `applyComposerTriggerReplacement`, `DesktopComposerRepository.catalog/files`, `DesktopController.supportsComposerCatalog`, `setModel`, `setPlan`, `setServiceTier`, and the page's `_fork()` and `_newMenuChat({cwd})`.
- Produces: no new public API.

Wiring rules:
- **The pop-up controller.**
  - The page owns one `DesktopComposerPopupController`. Its `loadCatalog` calls `DesktopComposerRepository(desktop.transport, cwd: _scope.cwd).catalog(...)`:
    - with `threadId: desktop.thread?['id']` for a real chat;
    - otherwise with `provider: desktop.selectedModel?['djlProvider']` and the draft cwd.
  - `searchFiles` calls `files(..., includeFolders: true)`.
  - `reset()` runs wherever `_bindingEpoch` changes and when the connection drops.
- **Updates.** A `_text` listener calls `update(_text.value, env: …, supported: desktop.supportsComposerCatalog)`. The env is:
  - `provider` from the selected model's `djlProvider` (else `thread['modelProvider']`);
  - `lockedProvider` is `thread['modelProvider']` when `desktop.timeline.isNotEmpty`, else null;
  - `models: desktop.models`;
  - `supportsPlan`;
  - `supportsFastMode`;
  - `canFork: desktop.thread != null`;
  - `idle: desktop.turnId == null`.
- **Placement.** `OverlayPortal` plus `CompositedTransformTarget` on the composer viewport (`Key('desktop_composer_viewport')`) and a `CompositedTransformFollower` (target `topCenter`, follower `bottomCenter`, 8pt gap). The portal widget is always in the tree, and only `show()`/`hide()` follow `controller.visible`.
- **Keyboard.** Wrap the composer in `CallbackShortcuts` with `SingleActivator(LogicalKeyboardKey.escape)` → `dismiss()`.
- **Selecting a row.**
  1. `composerInsertion(item, provider: env.provider)`.
  2. `applyComposerTriggerReplacement(_text.text, trigger, base, cursorOffset: …)`.
  3. Set `_text.value` with a collapsed selection at the returned cursor.
  4. If there is a context, `_composer.addContext(context)`.
  5. If there is a `modelId`, `desktop.setModel(modelId)`.
  6. A `command` maps to these actions; anything not allowed was already hidden by Task 7:

| Command | Action |
|---|---|
| plan | `desktop.setPlan(true)` |
| defaultMode | `desktop.setPlan(false)` |
| fast | toggle `setServiceTier` as in the + menu |
| fork | `_fork()` |
| clear | `_newMenuChat(cwd: desktop.thread?['cwd'] as String?)` |

  - Focus never leaves the composer.
- **"Add context" in the + menu** (`case 'context'`) inserts `@` at the cursor, with a leading space when the previous character is not whitespace. Then it requests composer focus through a new `Object? _popupFocusRequest`, passed as `focusRequest: _popupFocusRequest ?? <existing expression>`. The text listener opens the pop-up.

- [ ] **Step 1: Write the failing page tests.** Use `DraftTransport` and `draftDesktop` from `test/features/desktop_new_chat_draft_test.dart`, with a transport that answers `initialize` with `djlComposerCatalog: true` and `djl/composer/catalog` with one skill (`deploy`, scope `claude`) and one server (`hk-edge`).
  - "typing $ then tapping a skill inserts /deploy and keeps it for sending": the composer text is `/deploy `, `_composer.contexts.single.kind == DesktopContextKind.skill`, and the composer still has focus.
  - "Add context opens the pop-up on @": after the + menu's "Add desktop context" the text ends with `@` and `composer_popup` is visible.
  - "picking a server sends a mention item": after picking `hk-edge` and sending, the recorded `turn/start` `input` contains `{'type': 'mention', 'name': 'hk-edge', 'path': 'ssh://srv-1'}`.
  - "/plan runs on the phone and leaves no text": `desktop.plan == true` and the text is empty.
  - "without the capability the pop-up shows the update notice": with `initialize` returning `{}`, typing `@` shows `Update DJL on your computer to use this`, and no `djl/composer/catalog` call was made.
  - "the composer TextField survives the pop-up opening and closing": the `EditableTextState` of `Key('desktop_composer')` is identical before and after.
- [ ] **Step 2: Run the tests and watch them fail.** `flutter test test/features/desktop_composer_popup_page_test.dart`. Expected: FAIL.
- [ ] **Step 3: Implement the wiring.** Delete the old picker and its test, remove the now-unused keys, run `flutter gen-l10n`, and update `integration_test/composer_test.dart`.
- [ ] **Step 4: Run the tests and watch them pass.** Run the page tests, then `flutter test test/features/desktop_composer_fidelity_test.dart test/features/desktop_composer_widget_test.dart test/features/desktop_composer_send_test.dart test/features/desktop_new_chat_draft_test.dart`. Expected: PASS.
- [ ] **Step 5: Analyze and format.** `flutter analyze` (expect no new issues in touched files), then `dart format` the touched files.
- [ ] **Step 6: Checkpoint: commit** (only if the user has asked for commits in this session).

### Task 10: Full verification and simulator check

**Files:** none changed, unless a check fails; then go back to the owning task.

- [ ] **Step 1: Bridge suite.** `cd apps/remote-gateway && bun run test`. Expected: all pass.
- [ ] **Step 2: Desktop test.** `cd apps/desktop && bunx vitest run src/remoteGatewayBuiltIns.test.ts`. Expected: PASS.
- [ ] **Step 3: Mobile suite.** `cd apps/mobile && flutter test`. Expected: exactly the 31 baseline failures, all in `test/live/*` and `test/core/remote_transport_test.dart`, and none elsewhere. Record the count you observed.
- [ ] **Step 4: Build for the simulator.** From `apps/mobile/ios`:

```
xcodebuild -workspace Runner.xcworkspace -scheme Runner -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=YES CODE_SIGN_IDENTITY=- -derivedDataPath ../build/ios-sim build
```

Expected: `** BUILD SUCCEEDED **`.
- [ ] **Step 5: Launch and drive it.**
  - Attach the iOS simulator panel, then launch `apps/mobile/build/ios-sim/Build/Products/Debug-iphonesimulator/Runner.app` with the iOS simulator tool.
  - Pair it with a dev desktop running this branch's bridge.
  - In a paired chat, type each trigger and confirm:
    - `$`: grouped skills, with "适用于 <provider>" first when the app is in Chinese;
    - `@`: agents, plugins, MCP, servers, files, subagents;
    - `/`: commands, then skills.
  - Confirm the keyboard stays up, tapping a row inserts the desktop's text, and a tap outside closes the pop-up.
  - Send a message with a picked skill and a photo. On the desktop, confirm the user message shows the skill chip and the image. This is the evidence that picks reach the agent.
  - Repeat the pop-up check in dark mode (`set_appearance dark`) and take a screenshot in each appearance.
- [ ] **Step 6: Report** what you observed: the test counts you read and the screenshots taken. Do not report expectations.

---

## Self-review notes

- **Spec coverage.** Every Part 3 item has a task:
  - the catalog sources (Task 3);
  - the `dispatchTurn` fix for skills, mentions and attachments (Task 1);
  - trigger detection and its tests (Task 4);
  - `skillOrigin` grouping (Task 5);
  - the floating glass pop-up with groups, rows, filtering, the 45% height limit, keyboard up and tap-outside/Esc (Tasks 7–9);
  - the insertion rules (Task 7);
  - handoffs (Task 7, hidden when the phone cannot perform them);
  - phone-performable `/` commands only (Task 7 and 9);
  - the old sheet replaced, with "Add context" opening on `@` (Task 9);
  - the capability flag with the update notice (Tasks 3, 6, 8, 9);
  - guest refusal (Task 3).
- **Deviations from the spec text.** These follow from the code.
  - The catalog does not return "models". The phone already holds them from `model/list` (`desktop.models`, with `djlProvider`), so returning them again would duplicate that data.
  - The catalog does not return "DJL built-in commands". The desktop list lives in `apps/web` (TypeScript) and most of it is not performable on the phone. Task 7 defines the phone's performable subset instead.
  - Built-in plugins and skills come from the Electron child (Task 2), because `apps/remote-gateway` is plain CommonJS and cannot import `@djl/contracts`.

