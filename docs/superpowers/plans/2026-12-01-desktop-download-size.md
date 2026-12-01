# Smaller Desktop Download Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Leave the Claude Agent SDK's bundled `claude` binary and unused ONNX Runtime files out of every desktop build.

**Architecture:** The Claude subscription probe runs the user's own `claude`, so nothing needs the SDK's binary. After the staged production install, a pure function lists what the target never loads; the artifact build deletes it, and both the stage verifier and the macOS bundle verifier fail if any of it comes back.

**Tech Stack:** TypeScript (Effect), Vitest, Bun, bash.

**Spec:** `docs/superpowers/specs/2026-12-01-desktop-download-size-design.md`

## Global Constraints

- Branch `synara/smaller-desktop-download`, from `origin/main`.
- Remove only: `node_modules/@anthropic-ai/claude-agent-sdk-<os>-<arch>` (every one present), `node_modules/onnxruntime-web`, and `node_modules/onnxruntime-node/bin/napi-v6/<os>/<arch>` directories for any OS/arch other than the build's own (universal macOS keeps `darwin/arm64` and `darwin/x64`).
- `onnxruntime-web` may go because the Node build of `@huggingface/transformers` 4.2.0 (`dist/transformers.node.mjs`, selected by its `node` export condition) imports only `onnxruntime-node` and `onnxruntime-common`.
- Never use `file` without `-b` in shell checks (CLAUDE.md rule 6).

## Review Focus

1. No `claude` installed: the probe must report no subscription, not throw or hang.
2. A custom Claude path in Settings (`providers.claudeAgent.binaryPath`) must be the one probed.
3. Universal macOS builds must keep both `darwin` ONNX slices.
4. A staged app where a pruned package reappears (dependency change) must fail the build, not ship.
5. Windows and Linux targets keep their own ONNX slice (`win32/x64`, `linux/x64`).

---

### Task 1: Claude subscription probe runs the user's `claude`

**Files:**
- Modify: `apps/server/src/provider/Layers/ProviderHealth.ts` (`probeClaudeSubscription`, ~line 569; `claudeSubscriptionCache`, ~line 2243)
- Test: `apps/server/src/provider/Layers/ProviderHealth.claudeProbe.test.ts` (new; its own file because it mocks the SDK module)

**Interfaces:**
- Produces: `export const probeClaudeSubscription: (command: string) => Effect.Effect<{ readonly subscriptionType?: string } | undefined>`

- [ ] **Step 1: Write the failing tests.** `vi.mock("@anthropic-ai/claude-agent-sdk", ...)` with a `query` spy whose result's `initializationResult()` resolves `{ account: { subscriptionType: "max" } }`.
  - `"runs the user's claude executable"`: create an executable temp file (mode `0o755`), run `probeClaudeSubscription(tempPath)`; expect the spy's `options.pathToClaudeCodeExecutable` to equal `realpathSync(tempPath)` and the result to equal `{ subscriptionType: "max" }`.
  - `"reports no subscription when claude is not installed"`: `probeClaudeSubscription("/nonexistent/claude")` resolves `undefined` and the spy is not called.
- [ ] **Step 2: Run** `cd apps/server && npx vitest run src/provider/Layers/ProviderHealth.claudeProbe.test.ts`. Expected: FAIL (not exported / option missing).
- [ ] **Step 3: Implement.** Export `probeClaudeSubscription(command)`; resolve with `resolveClaudeExecutable(command)` (already imported); on rejection return `undefined` without calling `query`; pass `pathToClaudeCodeExecutable: executable` in `options`. The cache `lookup` reads `serverSettings.getSettings` and calls `probeClaudeSubscription(settings.providers.claudeAgent.binaryPath.trim() || "claude")`.
- [ ] **Step 4: Run** the new test file and `src/provider/Layers/ProviderHealth.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** "Probe the Claude subscription with the user's own claude".

### Task 2: Prune what the target never loads, and fail if it comes back

**Files:**
- Modify: `scripts/lib/desktop-stage-native-dependencies.ts`
- Modify: `scripts/build-desktop-artifact.ts` (after `ensureDesktopStageExecutableHelpers`, ~line 985, before `verifyDesktopStageNativeDependencies`)
- Test: `scripts/desktop-stage-native-dependencies.test.ts`

**Interfaces:**
- Produces: `export function listDesktopStageUnusedPaths(input: DesktopStageTarget & { readonly stageAppDir: string }): ReadonlyArray<string>` (absolute paths that exist and must go) and `export function pruneDesktopStageUnusedPaths(input: DesktopStageTarget & { readonly stageAppDir: string }): { readonly removedBytes: number }`.

- [ ] **Step 1: Write the failing tests** in the existing file, reusing `writePackage`/`writeRequiredPackages`/`writeMachO`:
  - `"lists the bundled claude binary, onnxruntime-web and foreign ONNX slices for an arm64 Mac"`: stage has `@anthropic-ai/claude-agent-sdk-darwin-arm64`, `onnxruntime-web`, and ONNX dirs `darwin/arm64`, `darwin/x64`, `linux/x64`, `win32/x64`; expect exactly the SDK package, `onnxruntime-web`, `darwin/x64`, `linux/x64`, `win32/x64`.
  - `"keeps both darwin ONNX slices for a universal Mac"`.
  - `"keeps win32/x64 for Windows x64"`.
  - `"prune removes the listed paths and reports their size"`.
  - `"verification rejects a stage that still carries a pruned package"`: `verifyDesktopStageNativeDependencies` throws with a message naming `@anthropic-ai/claude-agent-sdk-darwin-arm64`.
  - Update `writeRequiredPackages` and the existing tests so the claude SDK package is no longer required.
- [ ] **Step 2: Run** `bun run --cwd scripts test -- desktop-stage-native-dependencies.test.ts`. Expected: new tests FAIL.
- [ ] **Step 3: Implement.** Remove `@anthropic-ai/claude-agent-sdk-${os}-${arch}` from `resolveRequiredVariantPackages`; add the list/prune functions (`rmSync(path, { recursive: true, force: true })`, size from a recursive `statSync` walk); in `verifyDesktopStageNativeDependencies`, add an issue for every path `listDesktopStageUnusedPaths` still returns. In `build-desktop-artifact.ts`, call the prune inside `Effect.try` and log `[desktop-artifact] Removed N MB the target never loads.`
- [ ] **Step 4: Run** the test file. Expected: PASS.
- [ ] **Step 5: Commit** "Leave the bundled claude binary and unused ONNX files out of the app".

### Task 3: macOS bundle check

**Files:**
- Modify: `scripts/verify-macos-app-bundle.sh` (after the `onnxruntime-node` version check)

- [ ] **Step 1: Add checks** that fail with a clear message if the bundle contains a `claude-agent-sdk-darwin-*` directory, an `onnxruntime-web` directory, or any `onnxruntime-node/bin/napi-v6/` directory other than `darwin/<arch>` (`arm64` or `x64` from the script's argument).
- [ ] **Step 2: Commit** with Task 4's verification evidence.

### Task 4: Verify on a real build and measure

- [ ] **Step 1:** `DJL_DESKTOP_KEEP_STAGE=1 bun run dist:desktop:artifact -- --platform mac --target dmg --arch arm64` (unsigned). Expected: the "Removed N MB" log line and a DMG.
- [ ] **Step 2:** In the kept stage directory, `node -e` that `require("onnxruntime-node")` loads and `await import("@huggingface/transformers")` resolves. Expected: both succeed.
- [ ] **Step 3:** Mount the DMG and run `scripts/verify-macos-app-bundle.sh <mount>/DJL.app arm64`. Expected: "Verified arm64 bundle".
- [ ] **Step 4:** Launch the packaged app against a throwaway profile (smoke environment from `apps/desktop/scripts/smoke-test-process.mjs`), wait for the window, confirm Claude's provider status shows in the backend log. Expected: starts, no missing-module errors.
- [ ] **Step 5:** Record DMG size against the v0.5.16 arm64 DMG (444 MB) in the PR. Run server and scripts typecheck, lint and format on changed files; commit Task 3; push; open the PR.
