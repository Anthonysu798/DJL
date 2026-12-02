# Plain OpenCode

Date: 2026-12-01. Lands after the Local chat PR (#83) and the startup PR (#81); this branch is built on both
(`2026-12-01-local-chat-design.md`), which already removes local models from OpenCode.

## Why

The user wants OpenCode to work exactly like every other provider: the user installs the
`opencode` CLI and DJL drives it. DJL already does that (the bundled OpenCode was removed in PR #19,
September 2026), but code from the bundled era remains, and DJL still injects its own config into
the user's `opencode serve`. The user chose to remove all of it, including CI that tests a pinned
OpenCode version, and accepts that OpenCode then runs exactly as the user configured it.

## User decisions

- Remove DJL's injected config entirely ("Everything, plain OpenCode"). OpenCode chats lose DJL's
  Work-mode tool limits and DeepSeek tool-call repair.
- OpenCode stays available in Work mode, with whatever tools the user's OpenCode allows.
- Remove both OpenCode CI jobs (pinned 1.18.29 and the weekly newest-version job) and the
  no-bundle guard.

## What stays

- Spawning and talking to the user's `opencode serve` (`provider/opencodeRuntime.ts`): the server
  pool, the 5-minute idle reuse for chats, the orphan guard, `OPENCODE_SERVER_PASSWORD`.
- The cheap protocol check when a real server starts (`assertOpenCodeServerCompatibility`), so an
  incompatible OpenCode fails with a clear message.
- Binary path, server URL/password and WebSocket settings; Tools install/update
  (`npm i -g opencode-ai@latest`, `opencode upgrade`) like other providers; Accounts login.
- Kilo, which shares only the spawn/connect code.
- Work-mode prompt text (`buildGroundedWorkPrompt(..., "opencode")`); only enforcement goes.

## What goes

Server:
- The overlay: `openCodeInstalledEnvironment.ts` (`prepareInstalledOpenCodeEnvironment`,
  `writeOpenCodeSessionPolicy`), the compatibility plugin (`packages/shared/src/openCodeCompatibility.ts`,
  `provider/opencodeCompatibility.ts`), the `djl-local` agent, session policy writes and cleanup in
  `OpenCodeAdapter.ts`, DeepSeek DSML repair used only by the plugin, `customModelProviders.ts`
  (no writer exists), and the `managedConfigRevision` part of the server pool key.
- `managedOpenCodeRootDir` everywhere (`config.ts`, `djlStoragePaths.ts`, adapter, health,
  accounts, login, wsRpc, text generation).
- Bundled-era leftovers: `openCodeInstalledMigration.ts` and `migrateLegacySessionIfNeeded`,
  `harnesses/openCodeCredentialTransfer.ts` and its RPCs and contracts, the OpenCode part of
  `djlStorageMigration.ts`, unused `_managedRootDir` parameters.
- The throwaway-server protocol probe in Tools and Accounts (`inspectInstalledOpenCodeProtocol`)
  and the `compatible` / `incompatible` states it feeds. OpenCode then reports like other CLIs:
  installed, version, signed in.

Web: the "Copy saved DJL logins to OpenCode" card and its queries; the compatible/incompatible
labels; their i18n keys in all seven locales.

Startup: the new-chat screen asks for OpenCode's model list whenever no thread has started
(`ChatView.tsx` `openCodeModelDiscoveryEnabled`), and the automatic default-model choice asks for
OpenCode's provider catalog (`openCodeModelProvidersQueryOptions`, `zeroConfigModelSelection.ts`).
Each request starts an `opencode serve` at launch for every user with OpenCode installed, which then
idles for 5 minutes (measured at 1.2 to 1.7 GB while OpenCode does its first-run setup). OpenCode's
models are fetched like other providers': when it is selected, locked to the thread, or the picker
or mention menu is open. The default-model choice uses only OpenCode data already cached.

CI and scripts: the `installed-opencode` job and `opencode-matrix` in `desktop-ci.yml` (and the
gate's `needs`), the "Verify OpenCode remains externally installed" step,
`ci:desktop:no-bundled-opencode`, `check-no-bundled-opencode.ts` and its test and callers
(`build-desktop-artifact.ts`, `verify-macos-app-bundle.sh`, `desktop-release.yml`,
`desktop-signed-update-e2e.yml`), the OpenCode job in `agent-cli-compat.yml`,
`check-installed-opencode.ts`, `probe-installed-opencode.ts`, `scripts/lib/opencode-compatibility.ts`,
`scripts/lib/installed-opencode-fixture.ts`, their tests, and the `DJL_TEST_OPENCODE_*` and
`OPENCODE_FIXTURE_PACKAGE` variables. Tests for removed code go with it.

Docs: `README.md` and `CONTRIBUTING.md` lines describing an embedded OpenCode,
`docs/skills/djl-desktop-release` references to a vendored/pinned OpenCode, `.gitleaks.toml`
`vendor/opencode` allowlists, and the `.gitignore` entry for the old build cache.

Carried from the Local chat PR: OpenCode's `localToolSupport` probe (it runs a short generation on a
user's own ollama/lmstudio OpenCode model at session start) and the compatibility plugin's special
handling of ollama/lmstudio providers go with the overlay; the picker's `isRoutedModelSlug` stops
treating `ollama/` as a routed model, and the stale picker tests that put `ollama/` models under
Claude Code and Codex are removed.

## On-disk data

DJL stops reading `<DJL_HOME>/userdata/opencode` (about 80 MB here: old plugin dependencies, the
bundled-era chat database and logins). It is not deleted: it may hold the user's old chats and
credentials. Bundled-era OpenCode chats can no longer be resumed.

## Verification

- Server typecheck, lint, and the full server test suite.
- A real OpenCode chat in the built app with the user's installed `opencode` (start, reply,
  stop), in normal and Work mode.
- Desktop CI passes without the removed jobs; the gate job still reports `desktop-ci`.

## Approaches considered

Only one: delete. Keeping a reduced overlay was offered and declined by the user.
