# Local Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A DJL-native "Local" provider that streams chat from the user's own Ollama or LM Studio, with DJL's runtime installers and its local-model routing into Claude Code, Codex and OpenCode removed.

**Architecture:** A new native driver (`localChat`) beside DJL Cloud's, registered through the same native adapter, so threads, history, picker and streaming UI come for free. `LocalModelManager` keeps detection, model downloads and the catalog, and loses everything that installs or starts DJL's own runtimes. Routing code in the agent harnesses and the OpenCode overlay that existed only for local models is deleted.

**Tech Stack:** TypeScript, Effect, Vitest, React, i18next (7 locales).

**Spec:** `docs/superpowers/specs/2026-12-01-local-chat-design.md`

## Global Constraints

- Branch `synara/local-chat` from `origin/main`.
- Provider id `localChat`; display name "Local". Model slugs `ollama/<name>` and `lmstudio/<id>`.
- Ollama: `POST {base}/api/chat`, `stream: true`, `options.num_ctx` = min(model's trained context from `/api/show`, 65536; 32768 when total RAM < 16 GiB). LM Studio: `POST {base}/v1/chat/completions`, `stream: true`. Bases: `http://127.0.0.1:11434`, `http://127.0.0.1:1234`.
- No tools, no attachments in this cut. Never send a Local thread's text to a remote model (titles = trimmed first message; suggestions and recaps off).
- Never delete user data without an explicit click; never start a runtime at app launch.
- Tests must not load models larger than ~0.5B (`local-model-size-limit` memory); unload after.
- New copy in all 7 locales (`en`, `es-419`, `fr`, `ja`, `ko`, `zh-Hans`, `zh-Hant`); `apps/web/src/i18n/catalogEquality.test.ts` enforces key parity.

## Review Focus

1. Ollama stops mid-reply: the turn fails with a plain message and the partial reply stays in history.
2. Interrupt during the first token: the turn ends `interrupted` and the next turn still works.
3. A thread started under Codex/Claude Code/OpenCode with an `ollama/` model: clear message, never a silent remote model.
4. DJL's old Ollama still running on port 11434: not used by Local chat; the card shows it running and Remove stops it.
5. A Local session must not be labelled Codex in the UI (`store.ts` `toLegacyProvider`).

---

### Task 1: Contracts for `localChat`

**Files:** `packages/contracts/src/orchestration.ts` (ProviderKind, `LocalChatModelSelection` in the `ModelSelection` union, `NewTaskModelSelection` filter, start options), `model.ts` (options schema, `MODEL_OPTIONS_BY_PROVIDER: []`, exclude from `DEFAULT_MODEL_BY_PROVIDER` like `pi`, aliases `{}`, `PROVIDER_DISPLAY_NAMES: "Local"`), `providerDiscovery.ts`, `settings.ts` (`providers.localChat: { enabled: true }`; delete `LocalModelsServerSettings.harnesses` and its patch key), `localModels.ts` (drop `installationKind`, `installerUrl`, `estimatedDownloadBytes`, `runtimeInstallJobs`, `installing_runtime`; add `legacyRuntime: { present: boolean; running: boolean; bytes: number } | null` to the snapshot), `packages/shared/src/model.ts` (slug sets, `resolveModelSlug` like `pi`).
**Test:** `packages/contracts/src/localModels.test.ts`, a new case in the orchestration/settings tests.

- [ ] Write failing tests: a `{ provider: "localChat", model: "ollama/qwen3:1.7b" }` selection decodes; settings JSON containing the old `localModels.harnesses` key still decodes; a snapshot with `legacyRuntime` round-trips.
- [ ] Run `bun run --cwd packages/contracts test`; expect FAIL.
- [ ] Implement; run until PASS; `bunx tsc --noEmit` in contracts. Server/web typecheck errors are expected until later tasks; list them in the ledger.
- [ ] Commit "Add the Local chat provider to the contracts".

### Task 2: The `localChat` driver

**Files:** create `apps/server/src/harnesses/native/localChat.ts`, test `localChat.test.ts`.
**Interfaces:** Produces `createLocalChatDriverFactory(deps: { fetchImpl?: typeof fetch; totalMemoryBytes?: number; ollamaBaseUrl?: string; lmStudioBaseUrl?: string }): NativeDriverFactory` and `listLocalChatModels(deps): Promise<ProviderListModelsResult>`.

- [ ] Write failing tests against a local `node:http` fake server: Ollama NDJSON reply emits `content.delta` events with one `itemId` and keeps both turns in history (second request body carries 4 messages incl. system); `num_ctx` sent is `min(trained, 65536)` and 32768 under 16 GiB; LM Studio SSE reply streams; interrupt mid-stream emits `turn.completed` `interrupted` and keeps the partial reply; runtime unreachable throws "Ollama isn't running. Start it, then try again."; 404 model throws "Download <name> in Settings › Local Models." (Ollama) / "Load <id> in LM Studio." (LM Studio); `models()` lists both runtimes' models with `processingLocality: "local"`, `supportsToolCalls: false`, `supportsAttachments: false`, and lists nothing (no throw) when neither answers.
- [ ] Run `cd apps/server && npx vitest run src/harnesses/native/localChat.test.ts`; expect FAIL.
- [ ] Implement following `djlCloud.ts` (history array with a short system prompt, `AbortController`, read loop). Ollama lines are `{message:{content}, done, prompt_eval_count, eval_count}`; emit `thread.token-usage.updated` when counts arrive.
- [ ] PASS; commit "Stream Local chat from the user's Ollama or LM Studio".

### Task 3: Register Local in the server

**Files:** `harnesses/native/types.ts` (`NativeProvider`, `NATIVE_PROVIDERS`, `isLocalHarness` excludes `localChat`), `harnesses/native/layer.ts` (adapter class + `NativeHarnessesLive` entry; exclude from `PLUGIN_PROVIDERS` and work tools), `ProviderAdapterRegistry.ts`, `harnesses/native/profile.ts`, `harnesses/native/attachments.ts` (`TEXT_ONLY_PROVIDERS`, refusal message), `harnesses/native/adapter.ts` (no project folder required, like `djlCloud`), `ProviderHealth.ts` (status: ready when Ollama or LM Studio answers and is not DJL's old copy; otherwise "Install Ollama from ollama.com"), `providerStatusCache.ts`, `persistence/modelSelectionCompatibility.ts`, `orchestration/Layers/ProviderCommandReactor.ts` (prior-transcript bootstrap includes `localChat`; title/suggestion/recap generation skips remote fallback for `localChat` threads), `agentMentions.ts` and group/Work entry points (exclude `localChat`).
**Tests:** extend `ProviderHealth.test.ts`, `ProviderCommandReactor` tests, `adapter.test.ts`.

- [ ] Failing tests: health is `ready` with a fake Ollama answering and `warning` with none; a second `localChat` session after restart receives the prior transcript; a `localChat` thread's title is its trimmed first message and no text-generation call is made; `localChat` is not offered as a group member.
- [ ] Implement; PASS; full server typecheck clean; commit "Register Local chat across the server".

### Task 4: User-installed runtimes only, and removal of DJL's old copy

**Files:** delete `localModels/OllamaInstaller.ts`, `LmStudioInstaller.ts` (+tests); `LocalModelManager.ts` (delete `managedOllamaBaseEnvironment`, `installRuntime`, managed branches of `#runRuntimeStart`, `#resolveManaged*Command`, `#installationKindForCommand`, install options, the setup step that installs a runtime; keep `managedOllamaContextLength`'s values as the driver's cap), `LocalModelsLive.ts` (no `startInstalledRuntimes` at launch), RPC `installRuntime` removed (`rpc.ts`, `wsRpc.ts`, `wsNativeApi.ts`); new `getLegacyRuntime()` / `removeLegacyRuntime()` on the manager and RPC.
**Interfaces:** Produces `LocalModelManager.removeLegacyRuntime(): Promise<LocalModelsSnapshot>`; `findLegacyRuntimeProcesses(root: string): Promise<number[]>` (pids whose executable path is under `root`: `ps -axo pid=,comm=` on macOS/Linux, PowerShell `Get-Process | Select Id,Path` on Windows); detection treats the listener on 11434/1234 as not user-installed when its pid is in that list.
- [ ] Failing tests: snapshot reports `legacyRuntime.bytes` for a fake `<stateDir>/local-models/runtimes` + `ollama/models` tree; `removeLegacyRuntime` kills listed pids (injected killer) then deletes both folders and leaves `setup-state.json`; setup with no runtime ends in a "needs runtime" state with the install link instead of installing; detection ignores a listener whose pid is legacy.
- [ ] Implement; PASS; commit "Stop installing runtimes; offer removal of DJL's old Ollama".

### Task 5: Take local models out of Claude Code, Codex and OpenCode

**Files:** `codingPlans/backend.ts` (Ollama backend, `ollamaPickerModels`), `harnesses/native/layer.ts` (Ollama resolver, `listLocal`, `ensureOllama`), `harnesses/native/claude.ts`, `harnesses/native/codex.ts` (`modelProvider: "ollama"`), `harnesses/native/adapter.ts` (`modelBackend`, local extras; keep a clear error for saved `ollama` backends: "This chat used a local model. Continue in a new Local chat."), `provider/runtimeLayer.ts`, `OpenCodeAdapter.ts` (local inventory, `reconcileOpenCodeLocalModels`, `ensureLocalRuntime`, `djl-local` agent use, ollama/lmstudio work-policy branches), `openCodeInstalledEnvironment.ts` (generated local providers and `djl-local` agent), delete `localModels/openCodeConfig.ts` and `#synchronizeOpenCodeConfig`, `apps/server/scripts/check-installed-opencode.ts` (drop ollama/lmstudio probes).
- [ ] Failing tests (update existing): Claude/Codex model lists contain no `ollama/` entries; starting Codex/Claude with `ollama/x` fails with the message above; OpenCode's model list is not filtered by local runtime state.
- [ ] Implement; delete obsolete tests (`LocalModelManager` OpenCode sync, local cases in `OpenCodeAdapter.test.ts`, `openCodeInstalledEnvironment.test.ts` local cases); PASS; full server suite to a log file, read the tail; commit "Take local models out of Claude Code, Codex and OpenCode".

### Task 6: Web

**Files:** `session-logic.ts` `PROVIDER_OPTIONS`, `providerOrdering.ts`, `store.ts` `toLegacyProvider`, `composerDraftStore.ts`, `providerModelOptions.ts`, `appSettings.ts`, `ChatView.tsx` (discovery flag + models query for `localChat`), `hooks/useProviderModelCatalog.ts`, `ProviderIcon.tsx`, `chat/composerProviderRegistry.tsx`, `lib/composerSend.ts`, `routes/_chat.settings.tsx`, favourites (`lib/modelFavorites.ts`, `lib/useModelFavorites.ts`, `ProviderModelOptionGroupList.tsx`, `ProviderModelPicker.tsx`), `lib/zeroConfigModelSelection.ts` (Local candidates only when no remote provider is ready), `lib/remoteOpenScreen.ts`; `localModelSetupCoordinator.tsx` and `localModelSetupContinuationStore.ts` retargeted to `localChat`; "Set up local AI" under the Local tab in `ProviderModelPicker.tsx` and `ComposerModelPanel.tsx`; delete `LocalModelHarnessToggles.tsx`; `LocalModelsSettingsPanel.tsx` / `LocalModelHero.tsx`: install links + re-check instead of install buttons, the legacy-runtime card with size and Remove; no silent fallback from a local model to a remote one in `composerDraftStore.ts`; i18n keys in all 7 locales; landing copy in `apps/landing/app/content.ts`.
- [ ] Update/write failing tests: `zeroConfigModelSelection.test.ts` (Local only when no remote ready), `localModelSetupCoordinator.test.ts` and `localModelSetupContinuationStore.test.ts` (target `localChat`), a `store.ts` test that a `localChat` session maps to `localChat`, `ProviderModelPicker.browser.tsx` (Local tab shows "Set up local AI"), `LocalModelsSettingsPanel` browser test for the legacy card.
- [ ] Implement; `bun run --cwd apps/web test` and the browser tests touched; i18n parity test; commit "Add Local chat to the app and retire runtime installers in Settings".

### Task 7: End-to-end check and PR

- [ ] With the user's Ollama and a ≤0.5B model (`ollama pull qwen2.5:0.5b` only if absent), run the app (dev or built), pick Local › the model, send a message: reply streams; interrupt works; restart the app and continue the thread (history kept). Screenshot as proof. `ollama stop` the model afterwards.
- [ ] Typecheck, lint, format for all touched workspaces; full server, web, contracts suites; `gitleaks git --log-opts="origin/main..HEAD"`.
- [ ] Final whole-branch review (fresh reviewer), fix pass, push, open the PR.
