# Smaller desktop download

Date: 2026-12-01. Worktree: Synara `20a6`, branched from `synara/optimize-djl-desktop-app`.

## Why

The user wants the DJL download to be smaller. They believed the OpenCode runtime was the main
cost, but it is not: no OpenCode binary has shipped since PR #19 (September 2026). Measured on
the installed 0.5.12 app and the 0.5.16 release (444 MB arm64 DMG), the largest items are:

| Item | Size (arm64 app) | Used for |
|---|---|---|
| `@anthropic-ai/claude-agent-sdk-darwin-arm64` (the SDK's own `claude` binary) | 241 MB | Only the Claude subscription probe (`ProviderHealth.ts` `probeClaudeSubscription`), which does not pass `pathToClaudeCodeExecutable`. Chats already run the user's installed Claude Code (`ClaudeAdapter.ts:3656`, `harnesses/native/claude.ts:273`). |
| `onnxruntime-node` | 129 MB | The AI-text detector (`aiDetector/modelRuntime.ts`, via `@huggingface/transformers`). Ships binaries for every platform and architecture (Linux x64, macOS x64 in an arm64 app). |
| `onnxruntime-web` | 134 MB | Pulled in by `@huggingface/transformers`; whether the Node detector loads it at runtime is not yet confirmed. |

## Goals

- Drop the bundled `claude` binary from every desktop build, with no change in behaviour.
- Drop ONNX Runtime files the target platform never loads.
- Prove the result on every push, not only at release time.

## Non-goals

- Replacing the AI-text detector or its model.
- Changing which Claude Code the user runs; DJL keeps using the user's installed `claude`.

## Design

1. **Claude probe.** `probeClaudeSubscription` passes the same executable the Claude adapter
   uses (the provider's `binaryPath` setting, or `claude` on PATH). If no `claude` is installed,
   the probe reports no subscription, as it does today on a timeout.
2. **Prune after the staged install.** In `scripts/build-desktop-artifact.ts`, after the staged
   `bun install`, remove:
   - every `@anthropic-ai/claude-agent-sdk-<platform>-<arch>` package;
   - `onnxruntime-node/bin/napi-v*/<platform>/<arch>` directories other than the build's own;
   - `onnxruntime-web` only if the detector is shown to work without it (see Verification). If it
     is needed, keep it and record why.
   The prune is a small, pure function (paths in, paths to delete out) with unit tests.
3. **Guard in CI.** The package-smoke job (which already builds the app) asserts the pruned
   packages are absent and runs the existing desktop smoke test, so a missing file fails CI
   rather than a release.
4. **Measure.** Report the DMG/zip size before and after for arm64 (built locally) in the PR.

## Verification

- Unit tests for the prune function and for the probe's executable choice.
- Built app: start a Claude chat, check the subscription badge, run the AI-text detector once.
- CI package-smoke passes with the new assertion.

## Approaches considered

- **Prune after install (chosen):** precise, keeps the locked dependency graph, easy to test.
- **Install with `--omit=optional`:** would also drop optional native packages the app needs
  (for example `@img/sharp-*`, `@napi-rs/canvas-*`).
- **electron-builder `files` exclusions:** works for files, but hides the rule in builder config
  and is harder to unit test.

## Left to the builder

- Exact smoke assertion wiring in `.github/workflows/desktop-ci.yml`.
- Whether `onnxruntime-web` can go (decided by the verification above).
