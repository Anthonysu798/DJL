# Local chat: DJL streams from the user's own Ollama or LM Studio

Date: 2026-12-01. Worktree: Synara `20a6`. Lands before the plain-OpenCode PR
(`2026-12-01-plain-opencode-design.md`), which assumes local models are already gone from OpenCode.

## Why

DJL downloads and runs its own copies of Ollama (latest release, about 300 MB) and LM Studio's
headless engine (pinned `0.0.19-2`, about 500 MB), and every local-model chat runs inside Claude
Code, Codex or OpenCode, which DJL reconfigures to talk to that runtime. The user wants DJL out of
the runtime business: people install Ollama (or the LM Studio app) themselves, the same way they
install every provider CLI, and DJL chats with it directly in its own UI.

## User decisions

- Local models run in a new DJL-native chat ("DJL chat only"); they are **no longer offered inside
  Claude Code, Codex or OpenCode**.
- DJL stops installing Ollama and the LM Studio engine. LM Studio stays supported when the user
  installs the LM Studio app.
- An Ollama that DJL installed earlier is no longer started. Settings › Local Models shows how much
  space it and its models use, with a Remove button. Nothing is deleted without that click.

## Today (recon, file:line on the branch base)

- Runtimes: only Ollama and LM Studio (`packages/contracts/src/localModels.ts:12`). Detection probes
  `127.0.0.1:11434` and `127.0.0.1:1234`, then binaries in DJL's folder, PATH and standard locations
  (`LocalModelManager.ts:2372-2417`).
- Managed runtimes: `OllamaInstaller.ts`, `LmStudioInstaller.ts`; the binary lives in
  `<stateDir>/local-models/runtimes/ollama/current/`, models in `<stateDir>/local-models/ollama/models`
  (via `OLLAMA_MODELS`), LM Studio in `<stateDir>/local-models/runtimes/lmstudio/current` (used as its
  `HOME`). The managed `ollama serve` is spawned detached with no recorded PID and outlives DJL.
  `LocalModelsLive.ts:74-82` starts any stopped Ollama it can find at launch, including the user's.
- Routing into agents: Claude Code via `ANTHROPIC_BASE_URL` (`codingPlans/backend.ts`,
  `harnesses/native/layer.ts`), Codex via `modelProvider: "ollama"` (`harnesses/native/codex.ts`),
  OpenCode via generated provider config (`localModels/openCodeConfig.ts`,
  `#synchronizeOpenCodeConfig`, `openCodeInstalledEnvironment.ts`). Toggles in
  `settings.localModels.harnesses` and `LocalModelHarnessToggles.tsx`.
- Web setup flow selects `provider: "opencode"` with `ollama/<id>` when setup finishes
  (`localModelSetupCoordinator.tsx:121,147`); the waiting-message auto-send requires `opencode`
  (`localModelSetupContinuationStore.ts:28-48`); "Set up local AI" sits under the OpenCode tab.
- DJL never streams chat from Ollama itself today. The DJL Cloud native driver
  (`harnesses/native/djlCloud.ts`) is the pattern: in-memory history, streamed deltas into the sink,
  `AbortController` interrupt, `models()` for the picker; the native adapter turns `send()`
  resolving/throwing into turn completion/failure.

## Design

### Provider

A new native provider, id `localChat`, shown as **Local**. Text chat with conversation history; no
tools, attachments or images in this cut (the adapter refuses attachments with a clear message, as
it does for DJL Cloud).

- **Driver** `apps/server/src/harnesses/native/localChat.ts`, registered beside DJL Cloud.
  - Model slugs keep today's format: `ollama/<name>` and `lmstudio/<id>`.
  - Ollama: `POST /api/chat` with `stream: true` and `options.num_ctx`; the reply streams as
    newline-delimited JSON. The native API is used because Ollama's OpenAI-compatible API ignores
    `num_ctx`. `num_ctx` is the model's trained context length (`/api/show`) capped at the value DJL
    used for its own Ollama: 64k, or 32k below 16 GB of RAM.
  - LM Studio: `POST /v1/chat/completions` with `stream: true` (server-sent events).
  - Emits `content.delta` per chunk under one item id per reply, and token usage when the runtime
    reports counts. Interrupt aborts the request.
  - `models()` lists models from runtimes that are running (Ollama `/api/tags`, LM Studio
    `/v1/models`) with `processingLocality: "local"`, no tool calls, no attachments. It must be cheap:
    the adapter builds a throwaway driver just to list models.
  - Errors in plain words: runtime not running ("Start Ollama, then try again."), model missing
    ("Download it in Settings › Local Models.").
- **History across restarts.** The thread's earlier messages are replayed into a new session the
  way OpenCode and Kilo already do (`ProviderCommandReactor.ts` prior-transcript bootstrap), so an
  interrupt or app restart does not lose the conversation.
- **Health.** `ProviderHealth` reports Local as ready when Ollama or LM Studio answers, and otherwise
  explains how to install Ollama.
- **Registration** everywhere a provider id is listed (contracts unions and option schemas, native
  provider tables, adapter registry, provider order lists, picker, icons, settings, favourites,
  `store.ts` `toLegacyProvider` so a Local session is not labelled Codex). New copy goes into all
  seven locales.

### Runtimes: user-installed only

- Delete `OllamaInstaller.ts`, `LmStudioInstaller.ts`, the managed-runtime branches of
  `LocalModelManager`, the install-runtime RPC and its contract fields (`installationKind`,
  `installerUrl`, `estimatedDownloadBytes`, `runtimeInstallJobs`, the `installing_runtime` state).
- Keep: detection, model download and removal through the user's Ollama (`/api/pull`,
  `/api/delete`), the curated catalog, hardware profile, speed measurement, setup state.
- No runtime is started at DJL launch. When a Local turn is sent and the user's Ollama is installed
  but not running, DJL starts it, as today.
- Settings › Local Models replaces the runtime install buttons with "Install Ollama" and
  "Install LM Studio" links (ollama.com/download, lmstudio.ai) and a re-check.

### Old DJL-installed runtimes

When `<stateDir>/local-models/runtimes` or `<stateDir>/local-models/ollama/models` exist, Settings ›
Local Models shows a card: what it is, how much space it uses, that the user's own Ollama cannot see
those models, and a **Remove** button. Removal stops any `ollama` (or LM Studio engine) process whose
executable lives under that folder, then deletes the folders. DJL never starts the old copy again.

### Local models leave the agents

- Remove Ollama routing from Claude Code (`ANTHROPIC_BASE_URL` backend), Codex (`modelProvider`),
  and OpenCode (generated config, `djl-local` agent), the `localModels.harnesses` setting and its
  toggles, and local entries in those providers' pickers.
- A thread that ran a local model under Claude Code, Codex or OpenCode keeps its history, but
  sending again shows a clear message to continue in a new Local chat. It must never silently switch
  to a remote model (today OpenCode falls back to its first listed model).

### Setup flow

"Set up local AI" moves to the Local tab. It checks for a running Ollama or LM Studio; if neither is
installed it shows the install link and a re-check; once a runtime answers, it downloads the
recommended model through the user's Ollama, selects `localChat` with that model, and sends the
waiting message, as the current flow does for OpenCode.

## Decisions made while writing this up (implementer's calls, not the user's)

Each was settled after a builder review of this document; the user can overturn any of them.

1. **Local conversations stay local.** Thread titles, Tab next-message suggestions and recaps
   normally fall back to the remote text-generation model for providers that cannot generate text
   (`settings.textGenerationModelSelection`). For `localChat` threads, the title is the first
   message, trimmed, and suggestions and recaps are off. Cost if wrong: Local threads have plainer
   titles.
2. **An old DJL-installed Ollama that is still running** (it outlives DJL; no PID is recorded)
   would answer on `127.0.0.1:11434` and look like the user's. Detection checks which executable
   owns the listening port; if it lives under DJL's old runtime folder, Local chat treats Ollama as
   not installed and the removal card says it is still running. Removal stops it. Same for the old
   LM Studio engine.
3. **Only DJL's routing leaves the agents.** DJL stops generating OpenCode provider config and stops
   filtering OpenCode's model list by local runtime. Local models the user configured in their own
   `opencode.json` stay, as OpenCode lists them (consistent with plain OpenCode).
4. **LM Studio only:** DJL downloads through Ollama only. If LM Studio is the only runtime, setup
   picks a model already downloaded there, or asks the user to download one in LM Studio. A missing
   `lmstudio/` model says to load it in LM Studio.
5. **Old local threads under Claude Code, Codex or OpenCode** get a clear message to continue in a
   new Local chat; no transcript handoff is built here (open PR #78 adds switching a thread's
   provider).
6. **Default model:** Local is chosen automatically only when no remote provider is ready and a
   local model is installed, as local models are today.
7. **Where Local appears:** the desktop chat picker only. It is kept out of groups, missions, Work
   mode and @-mentions (they assume tools), and the phone app's provider list is unchanged.

## Goals, non-goals, anti-goals

- Goal: local chat works with a user-installed Ollama or LM Studio and no DJL-installed runtime.
- Non-goals: tools, file attachments and images in Local chat; llama.cpp, MLX or other runtimes.
- Anti-goals: deleting any user data without a click; silently sending a local conversation to a
  remote model; starting any runtime at app launch.

## Approaches considered

- **Native driver beside DJL Cloud (chosen):** reuses threads, history, picker and streaming UI.
- A separate Local chat page: duplicates the chat UI and history.
- Listing local models under DJL Cloud: mixes local and remote models behind a cloud sign-in.

## Left to the builder

- Exact copy (English first, then the six other locales, matching each locale's existing terms).
- The provider icon (reuse the existing local-model glyph if one exists).
- Whether model capability probes that only served agent harnesses (tool tiers, "Check tools")
  still earn their place; remove them if nothing uses them after the routing removal.
