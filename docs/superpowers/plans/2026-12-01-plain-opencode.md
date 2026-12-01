# Plain OpenCode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** DJL drives the user's own `opencode serve` and nothing else: no injected config, no bundled-era leftovers, no OpenCode-specific CI.

**Architecture:** Deletion-heavy. The spawn/connect/pool/orphan-guard path in `provider/opencodeRuntime.ts` and the cheap `assertOpenCodeServerCompatibility` check stay; everything the design lists under "What goes" is removed with its tests, RPCs, contracts, UI and CI.

**Tech Stack:** TypeScript, Effect, Vitest, React, GitHub Actions YAML.

**Spec:** `docs/superpowers/specs/2026-12-01-plain-opencode-design.md`

## Global Constraints

- A branch built on the Local chat PR (#83) and the startup PR (#81).
- OpenCode stays available in Work mode with whatever tools the user's OpenCode allows; the Work-mode prompt text stays.
- Never delete user data: `<DJL_HOME>/userdata/opencode` is left on disk, unread.
- Kilo keeps working (it shares only spawn/connect).
- The `desktop-ci` gate job must still exist and report; only its `needs` list shrinks.
- Never write the retired brand name in committed files.

## Review Focus

1. A user with OpenCode installed and nothing else: chat starts, replies, stops; no DJL overlay files are written.
2. A user without OpenCode: Tools shows it as not installed with the install button; no throwaway `opencode serve` is started by Tools or Accounts.
3. App launch with OpenCode installed: no `opencode serve` starts until OpenCode is selected or the picker/mention menu opens.
4. Old settings/snapshots and RPC callers (phone app, gateway) that referenced removed RPCs or fields still decode or fail clearly.
5. CI workflows still parse and the gate job's `needs` lists only existing jobs.

---

### Task 1: Server — remove the overlay and the bundled-era leftovers

**Files:** delete `provider/openCodeInstalledEnvironment.ts`, `provider/opencodeCompatibility.ts`, `packages/shared/src/openCodeCompatibility.ts` (and DeepSeek repair used only by it), `provider/customModelProviders.ts`, `provider/openCodeInstalledMigration.ts`, `harnesses/openCodeCredentialTransfer.ts` (+ tests); edit `opencodeRuntime.ts` (no overlay, no `managedConfigRevision` in the pool key), `Layers/OpenCodeAdapter.ts` (no session policies, `djl-local`, local tool probe, legacy migration), `openCodeInstalledProtocol.ts` (keep only `assertOpenCodeServerCompatibility`; delete the throwaway-server probe and its orphan-guard call), `harnesses/tools.ts`, `harnesses/accounts.ts`, `harnesses/login.ts` (no protocol probe, no `incompatible`), `config.ts` and `packages/shared/src/djlStoragePaths.ts` (no `managedOpenCodeRootDir`), `djlStorageMigration.ts` (no OpenCode part), `wsRpc.ts` and contracts (`harnessAccounts.ts`, `ws.ts`, `rpc.ts`, `ipc.ts`: legacy credential RPCs and `compatible`/`compatibilityMessage`), `git/Layers/OpenCodeTextGeneration.ts`, `ProviderHealth.ts`.
**Tests:** delete tests for removed code; update `opencodeRuntime.test.ts`, `OpenCodeAdapter.test.ts`, `tools.test.ts`, `accounts`/`login` tests.

- [ ] Failing tests first: starting an OpenCode session writes no file under the old overlay root and passes no `OPENCODE_CONFIG_CONTENT` DJL generated; Tools inspection of an installed `opencode` spawns only `opencode --version`; the pool key no longer depends on `<root>/config/opencode/opencode.json`.
- [ ] Implement the deletions; server/web/contracts/shared typecheck clean; full server suite to a log file; commit "Run the user's OpenCode as installed".

### Task 2: Web — credential card, labels, launch-time discovery, stale local tests

**Files:** `HarnessAccountsPanel.tsx` (legacy credential card and queries), `HarnessToolsPanel.tsx` (compatible/incompatible labels, `tools.bundledNote` key), `ChatView.tsx` (`openCodeModelDiscoveryEnabled`: selected, locked, picker or mention menu open — not `!hasThreadStarted`; `openCodeModelProvidersQueryOptions` only enabled when OpenCode is selected or the picker is open, zero-config reads only cached data), `lib/zeroConfigModelSelection.ts`, `ProviderModelPicker.tsx` (`isRoutedModelSlug` no `ollama/`), `ProviderModelPicker.browser.tsx` (remove the stale `ollama/`-under-Claude/Codex tests), `wsNativeApi.ts`, all 7 locale files (remove keys for removed UI).

- [ ] Failing tests first: on the new-chat screen with OpenCode installed but not selected, no OpenCode model or provider request is made; opening the picker makes it; the accounts panel shows no "Copy saved DJL logins" card.
- [ ] Implement; web unit suite, touched browser tests, i18n parity; commit "Stop asking OpenCode for models at launch and drop the old login copy".

### Task 3: CI, scripts and docs

**Files:** `.github/workflows/desktop-ci.yml` (remove `installed-opencode` job, `opencode-matrix` output and its use, the "Verify OpenCode remains externally installed" step, and the job from the gate's `needs`), `.github/workflows/agent-cli-compat.yml` (remove the OpenCode job and its version resolution; keep Claude Code/Codex), `.github/workflows/desktop-release.yml` and `desktop-signed-update-e2e.yml` (remove the no-bundle check calls), `scripts/verify-macos-app-bundle.sh` (no `check-no-bundled-opencode.ts`), `scripts/build-desktop-artifact.ts` (`assertNoBundledOpenCode`), delete `scripts/check-no-bundled-opencode.ts` (+test), `apps/server/scripts/check-installed-opencode.ts`, `scripts/probe-installed-opencode.ts`, `scripts/lib/opencode-compatibility.ts`, `scripts/lib/installed-opencode-fixture.ts`, `scripts/opencode-compatibility*.test.ts`, `apps/server/src/provider/openCodeInstalledAdapter.integration.test.ts`; `package.json` (`ci:desktop:no-bundled-opencode`, release-tests entry); docs: `README.md`, `CONTRIBUTING.md`, `docs/skills/djl-desktop-release/**`, `.gitleaks.toml` `vendor/opencode` allowlists, `.gitignore` old cache entry.

- [ ] Verify: `grep -rn "installed-opencode\|no-bundled-opencode\|DJL_TEST_OPENCODE\|OPENCODE_FIXTURE_PACKAGE" .github scripts package.json apps` returns nothing; every edited workflow parses (`node -e` YAML parse with the repo's yaml package, or `actionlint` if installed); `bun run --cwd scripts test` and `ci:desktop:release-tests` pass; `node scripts/build-desktop-artifact.ts --help` loads; commit "Remove OpenCode-specific CI and the no-bundle guard".

### Task 4: Verify and PR

- [ ] Build the app; with the user's installed `opencode` run an OpenCode chat (start, reply, stop) in a normal chat and in Work mode; confirm no `opencode serve` at launch until OpenCode is selected; screenshot proof.
- [ ] Typecheck, lint, format, all suites, brand check, gitleaks; final whole-branch review; push; PR.
