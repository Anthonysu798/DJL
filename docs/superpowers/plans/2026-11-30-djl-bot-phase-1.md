# DJL Bot (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let people make, chat with, configure, share and import "bots": saved agents with a name, a picture, a `SOUL.md`, a `MEMORY.md`, their own AI and thinking level, computer use and skills.

**Architecture:**

- A new `bots` table (migration 067) plus a `BotService` own each bot. Every bot also owns a hidden project of kind `"bot"` whose folder is the bot's home, `<stateDir>/bots/<botId>/`.
- The server writes `SOUL.md`, `MEMORY.md` and a generated `AGENTS.md` = `CLAUDE.md` into that folder, so every harness picks up the soul without driver changes.
- Bot chats are ordinary DJL threads in the bot's project. The web app adds a Bots page, a sidebar section, a two-step New bot dialog with 9 templates, a settings page, and share/import of a single `.djlbot.md` file.

**Tech Stack:**

- Bun workspace; Effect (Schema, Layer, SqlClient); SQLite migrations.
- React + TanStack Router + React Query + Base UI (`components/ui`); i18next with 7 locales.
- vitest, and vitest browser mode (Playwright Chromium).
- `yaml@2.8.2`, already in `bun.lock`.

**Spec:** `docs/superpowers/specs/2026-11-30-djl-bot-design.md`

## Global Constraints

### Packages and builds

- Package names are `@djl/contracts` (`packages/contracts`), `@djl/cli` (`apps/server`) and `@djl/web-app` (`apps/web`).
- Never run root `bun fmt`. Format only the files you touched: `bunx oxfmt <paths>`.
- After any change in `packages/contracts`, run `bun run --cwd packages/contracts build` before typechecking the server or web.

### Server and contracts

- New RPCs go in their own `WsBotsRpcGroup` in `packages/contracts/src/rpc.ts`. Adding them to the core group risks TS7056.
- The migration is number 067, file `067_Bots.ts`, registered as `[67, "Bots", Migration0067]`.
- Limits are fixed in `packages/contracts/src/bots.ts`, and nothing else redefines them:
  - name 64, description 200, soul 20,000 chars, memory 50,000 chars;
  - skills 32, starters 3 (each 200);
  - avatar emoji 16, avatar image data URL 120,000 chars;
  - package file 262,144 bytes.
- The bot home is `join(config.stateDir, "bots", botId)`. Bots never write anywhere else.
- Imported bots always start with `computerUse: false`.
- A share is refused while `findSecretLikeStrings` reports anything.
- Memory, chats, files, the photo, accounts, keys, ids and paths are never exported.

### Web app: strings

- Every visible string is an i18n key under `shell.bots.*` (keys in Task 7), present in all 7 locale files: `apps/web/src/i18n/locales/{en,zh-Hans,zh-Hant,ja,ko,es-419,fr}.json`.
- No hard-coded visible strings in `Sidebar.tsx`, `ChatView.tsx`, `components/chat/*` or route files (`i18n/shellChatSourceAudit.test.ts`).
- Owner-facing words: Bots, Soul, Memory, Skills, AI, Thinking, Computer use, Try asking. Sentence case, no exclamation marks.

### Web app: code locations and tests

- Bot UI components live in `apps/web/src/components/bots/`, which the browser-test include pattern covers. Pure logic lives in `apps/web/src/bots/`.
- Browser tests that open a Base UI dialog must `import "../../index.css"`.
- Test commands:
  - Server: `cd apps/server && bunx vitest run <file>`
  - Contracts: `cd packages/contracts && bunx vitest run <file>`
  - Web unit: `bun run --cwd apps/web test <file>`
  - Web browser: `bun run --cwd apps/web test:browser <file>`
  - Typecheck: `bunx turbo run typecheck --filter=<package>`
  - Lint: `bun run lint`

## Review Focus

1. **A bot named only in Chinese or only with an emoji** ("侦察兵", "🤖"). It must show correctly everywhere, and sharing must produce a usable file name: `侦察兵.djlbot.md` and `bot.djlbot.md`. Pinned in Task 4.
2. **Importing a file that is not a DJL bot.** Cases:
   - an OpenMausBot `bot.md` (`botmrr: 2`), a README, or a file from a newer DJL (`djl-bot: 2`);
   - a file saved with Windows line endings.

   Each needs a clear sentence, never a crash. Pinned in Task 4 (parser) and Task 13 (dialog message).

3. **An imported bot that suggests an AI the person has not set up.** The bot must still be created, on the person's default AI. Pinned in Task 6 (`chooseImportedModel`) and Task 13.
4. **Changing a bot's soul while one of its chats is open.** The existing chat keeps the soul it started with, and the settings page must say "Changes apply to new chats." The files must be rewritten at once. Pinned in Task 5 (files) and Task 14 (copy).
5. **Deleting a bot with several chats.** Every chat goes, then its project, then its row, and the folder stays. No orphan project, and no bot chats left in the Chats list. Pinned in Task 5 (dispatch order) and Task 11 (bot threads hidden).

---

## File structure

| File                                                                                                                                     | Responsibility                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/contracts/src/bots.ts` (+test)                                                                                                 | Bot schemas, limits, RPC payloads                                                                                                                        |
| `packages/contracts/src/{project,ws,rpc,ipc,index}.ts`                                                                                   | `"bot"` project kind, method names, `WsBotsRpcGroup`, `NativeApi.bots`                                                                                   |
| `apps/server/src/persistence/Migrations/067_Bots.ts`                                                                                     | `bots` table                                                                                                                                             |
| `apps/server/src/persistence/{Services,Layers}/BotRepository.ts` (+test)                                                                 | Row ⇄ `Bot`                                                                                                                                              |
| `apps/server/src/bots/botHome.ts` (+test)                                                                                                | Home folder files and generated instructions                                                                                                             |
| `apps/server/src/bots/botPackage.ts` (+test)                                                                                             | `.djlbot.md` serialize/parse, secret scan, file name, GitHub raw URL                                                                                     |
| `apps/server/src/bots/{Services,Layers}/BotService.ts` (+test)                                                                           | Create/update/delete/home/export/import; project dispatch                                                                                                |
| `apps/server/src/{wsRpc,serverLayers}.ts`                                                                                                | Handlers and wiring                                                                                                                                      |
| `apps/web/src/wsNativeApi.ts`, `apps/web/src/lib/botsReactQuery.ts`                                                                      | Client API and queries                                                                                                                                   |
| `apps/web/src/bots/botLogic.ts` (+test)                                                                                                  | Pure helpers: ordering, latest chat, skills, imported model, effort patch, validation, duplicate                                                         |
| `apps/web/src/bots/botPresets.ts` (+test), `apps/web/src/bots/botAvatar.ts`                                                              | Templates, avatar palette                                                                                                                                |
| `apps/web/src/components/bots/*.tsx` (+`.browser.tsx`)                                                                                   | BotAvatarTile, BotAvatarPicker, BotProfileForm and its fields, NewBotDialog, BotsHomeScreen, BotSettingsScreen, ShareBotDialog, ImportBotDialog, BotMenu |
| `apps/web/src/hooks/useOpenBotChat.ts`                                                                                                   | Open a bot's latest chat or a new one                                                                                                                    |
| `apps/web/src/routes/_chat.bots.index.tsx`, `_chat.bots.$botId.tsx`                                                                      | `/bots`, `/bots/$botId`                                                                                                                                  |
| `apps/web/src/components/{Sidebar,Sidebar.logic,DesktopShellChrome,ChatView}.tsx`, `components/chat/{ChatHeader,ChatEmptyStateHero}.tsx` | Rail item, Bots section, hidden bot threads, bot chat persona                                                                                            |

---

### Task 1: Contracts for bots

**Files:**

- Create: `packages/contracts/src/bots.ts`, `packages/contracts/src/bots.test.ts`
- Modify:
  - `packages/contracts/src/project.ts:19` (`ProjectKind` gains `"bot"`)
  - `packages/contracts/src/index.ts` (export `./bots`)
  - `packages/contracts/src/ws.ts` (method names near `groupsList` L426; request bodies near L703)
  - `packages/contracts/src/rpc.ts` (`WsBots*Rpc`, `WsBotsRpcGroup` beside `WsGroupsRpcGroup` L2142, merged where groups are at L2245/L2254)
  - `packages/contracts/src/ipc.ts` (a `bots` block beside `groups` L1135)

**Interfaces:**

- Produces, in `bots.ts`:
  - **Limits:** `BOT_NAME_MAX = 64`, `BOT_DESCRIPTION_MAX = 200`, `BOT_SOUL_MAX_CHARS = 20_000`, `BOT_MEMORY_MAX_CHARS = 50_000`, `BOT_SKILLS_MAX = 32`, `BOT_STARTERS_MAX = 3`, `BOT_STARTER_MAX = 200`, `BOT_AVATAR_EMOJI_MAX = 16`, `BOT_AVATAR_IMAGE_MAX_CHARS = 120_000`, `BOT_PACKAGE_MAX_BYTES = 262_144`.
  - **`BotId`:** `TrimmedNonEmptyString.pipe(Schema.brand("BotId"))`.
  - **`BotAvatar`:** `{ emoji: string(1..16), color: /^#[0-9A-Fa-f]{6}$/, image: NullOr(string starting "data:image/", ≤120_000) }`.
  - **`BotProfileFields`** (shared by the schemas below): `name` (trimmed, 1..64), `description` (0..200), `avatar`, `modelSelection: NewTaskModelSelection`, `computerUse: boolean`, `skills: ProviderSkillReference[] ≤32`, `starters: string(1..200)[] ≤3`.
  - **`Bot`:**
    ```
    { id: BotId, projectId: ProjectId, homePath: TrimmedNonEmptyString,
      ...BotProfileFields,
      presetId: NullOr(string), importedFrom: NullOr(string),
      createdAt: IsoDateTime, updatedAt: IsoDateTime }
    ```
  - **`BotCreateInput`:** `{ ...BotProfileFields, soul: string ≤20_000, presetId?: NullOr(string), importedFrom?: NullOr(string) }`.
  - **`BotUpdateInput`:** `{ botId, name?, description?, avatar?, modelSelection?, computerUse?, skills?, starters?, soul? }`.
  - **Other inputs and results:**
    - `BotRef = { botId }`
    - `BotListResult = { bots: Bot[] }`
    - `BotDeleteResult = { botId, homePath }`
    - `BotHome = { botId, homePath, soul: string, memory: string }`
    - `BotWriteMemoryInput = { botId, memory: string ≤50_000 }`
    - `BotSecretFinding = { line: PositiveInt, kind: string }`
    - `BotExportResult = { fileName, text, secretFindings: BotSecretFinding[] }`
  - **`BotPackageData`:** `{ name, description, avatar: { emoji, color }, soul, modelSelection: NullOr(NewTaskModelSelection), computerUse: boolean, skillNames: string[] ≤32, starters }`.
  - **`BotImportSource`:** `Union({ kind: "text", text: string ≤ BOT_PACKAGE_MAX_BYTES }, { kind: "url", url: string ≤ 2048 })`.
  - **`BotImportPreviewResult`:**
    ```
    Union(
      { ok: true, package: BotPackageData, ignoredKeys: string[], source: string },
      { ok: false, reason: "not-a-bot-file" | "newer-version" | "invalid" | "fetch-failed" | "too-large",
        detail: string })
    ```
- Produces, in `ws.ts`: `botsList: "bots.list"`, `botsCreate: "bots.create"`, `botsUpdate: "bots.update"`, `botsDelete: "bots.delete"`, `botsReadHome: "bots.readHome"`, `botsWriteMemory: "bots.writeMemory"`, `botsExport: "bots.export"`, `botsPreviewImport: "bots.previewImport"`.
- Produces, in `ipc.ts`, `NativeApi.bots`:

  ```
  { list(): Promise<BotListResult>; create(i: BotCreateInput): Promise<Bot>;
    update(i: BotUpdateInput): Promise<Bot>; delete(i: BotRef): Promise<BotDeleteResult>;
    readHome(i: BotRef): Promise<BotHome>; writeMemory(i: BotWriteMemoryInput): Promise<BotHome>;
    exportBot(i: BotRef): Promise<BotExportResult>;
    previewImport(i: BotImportSource): Promise<BotImportPreviewResult> }
  ```

- [ ] **Step 1: Write the failing tests** in `bots.test.ts`, using the same decode helper style as `groups.test.ts`. A shared fixture:

```ts
const valid = {
  name: "Scout",
  description: "Finds and checks facts, with sources.",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  soul: "## What I do\nResearch.",
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  computerUse: false,
  skills: [{ name: "djl-research", path: "djl-starter://djl-research" }],
  starters: ["What changed in AI this week?"],
};
```

Tests, each asserting the decode result or that decode throws:

- `accepts a complete bot draft`: the name is `"Scout"`.
- `accepts a Chinese name and an emoji-only name`: `"侦察兵"` and `"🤖"` both decode.
- `rejects a name over 64 characters`.
- `rejects a soul over BOT_SOUL_MAX_CHARS`.
- `rejects an avatar color that is not #RRGGBB` (`"red"`).
- `rejects more than 32 skills and more than 3 starters`.
- `decodes both import sources`.
- `decodes the bot project kind`: `ProjectKind` decodes `"bot"`.

- [ ] **Step 2: Run** `cd packages/contracts && bunx vitest run src/bots.test.ts`. Expected: FAIL, because `./bots` cannot be resolved.

- [ ] **Step 3: Implement the schemas, then wire everything:**
  - the method names and request bodies;
  - the RPC group (`Rpc.make(WS_METHODS.botsList, { payload, success, error: WsRpcError })`, the same shape as `WsGroupsListRpc` L1579);
  - the `NativeApi.bots` type;
  - `"bot"` in `ProjectKind`.

- [ ] **Step 4: Run** the test file. Expected: PASS. Then run:
  - `bun run --cwd packages/contracts build`
  - `bunx turbo run typecheck --filter=@djl/contracts --filter=@djl/cli --filter=@djl/web-app`

  Expected: contracts pass. The server and web may fail only where an exhaustive switch over `ProjectKind` now needs `"bot"`. Treat `"bot"` exactly as `"group"` there, then re-run until green. The web will also fail because `NativeApi.bots` is not implemented yet. Add a temporary stub that throws in `wsNativeApi.ts`; Task 6 replaces it.

- [ ] **Step 5: Commit**

```bash
git add packages/contracts apps/server apps/web/src/wsNativeApi.ts
git commit -m "feat(bots): contracts for bots, bot project kind and RPC group"
```

### Task 2: Bots table and repository

**Files:**

- Create:
  - `apps/server/src/persistence/Migrations/067_Bots.ts`
  - `apps/server/src/persistence/Services/BotRepository.ts`
  - `apps/server/src/persistence/Layers/BotRepository.ts`
  - `apps/server/src/persistence/Layers/BotRepository.test.ts`
- Modify: `apps/server/src/persistence/Migrations.ts` (import, plus a tuple after L162)

**Interfaces:**

- Consumes `Bot` and `BotId` from Task 1.
- Produces the tag `BotRepository` (`"djl/persistence/Services/BotRepository"`):
  ```
  { list(): Effect<ReadonlyArray<Bot>, E>; get(botId: BotId): Effect<Option<Bot>, E>;
    upsert(bot: Bot): Effect<void, E>; remove(botId: BotId): Effect<void, E> }
  ```
  `E` is the persistence error type `ServerRepository` uses. `list` orders by `created_at` ascending.
- Exports `BotRepositoryLive`.

- [ ] **Step 1: Write the failing test.** Use the layer setup from `apps/server/src/servers/Layers/ServerService.test.ts` (`SqlitePersistenceMemory`, then `runMigrations()`). Tests:
  - `round-trips every field`: upsert a `Bot` with an image avatar, a Claude `modelSelection` with `options: { effort: "high" }`, 2 skills, 2 starters and `presetId: "researcher"`. `get` returns a value deep-equal to it.
  - `updates in place`: upsert, then upsert the same id with `name: "Scout 2"`. `list()` has length 1, named `"Scout 2"`.
  - `lists oldest first`: two bots, created `2026-11-30T10:00:00.000Z` and `…09:00…`. `list()` returns the 09:00 one first.
  - `removes`: after `remove`, `get` is `None`.

- [ ] **Step 2: Run** `cd apps/server && bunx vitest run src/persistence/Layers/BotRepository.test.ts`. Expected: FAIL, because the module is missing.

- [ ] **Step 3: Write the migration.** `067_Bots.ts` runs exactly:

```sql
CREATE TABLE IF NOT EXISTS bots (
  bot_id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  home_path TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  avatar_json TEXT NOT NULL,
  model_selection_json TEXT NOT NULL,
  computer_use INTEGER NOT NULL DEFAULT 0,
  skills_json TEXT NOT NULL DEFAULT '[]',
  starters_json TEXT NOT NULL DEFAULT '[]',
  preset_id TEXT,
  imported_from TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)
```

Then register it. Implement the repository layer with a row schema in the style of `Layers/ServerRepository.ts` (`Schema.fromJsonString` for the `*_json` columns).

- [ ] **Step 4: Run** the test. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/server/src/persistence
git commit -m "feat(bots): bots table and repository"
```

### Task 3: Bot home folder and generated instructions

**Files:**

- Create: `apps/server/src/bots/botHome.ts`, `apps/server/src/bots/botHome.test.ts`

**Interfaces:**

- Consumes:
  - `resolveStarterSkillReferences(skills, dir)` from `apps/server/src/provider/starterSkills.ts:26`;
  - `ProviderSkillReference`, `BotId`.
- Produces:
  - `BOT_MEMORY_SEED = "# Memory\n\nOne line per fact, newest first.\n"`.
  - `botHomePath(stateDir: string, botId: BotId): string`, which is `join(stateDir, "bots", botId)`.
  - `interface BotInstructionsInput { name: string; description: string; soul: string; skills: readonly ProviderSkillReference[] }`.
  - `buildBotInstructions(input: BotInstructionsInput, options?: { starterSkillsDir?: string | null }): string`. Its text is exactly the template in the spec's "Generated instructions" section. Starter paths are resolved through `resolveStarterSkillReferences`, and unresolved skills are left out.
  - `writeBotHome(homePath: string, input: BotInstructionsInput, options?: { starterSkillsDir?: string | null }): Promise<void>`. It:
    - creates `homePath` and `homePath/outputs`;
    - writes `SOUL.md` as `soul.trimEnd() + "\n"`;
    - writes `AGENTS.md` and `CLAUDE.md` with the identical instructions;
    - writes `MEMORY.md` = `BOT_MEMORY_SEED` only if it does not exist.

    Writes go through the helper in `apps/server/src/atomicWrite.ts`.

  - `readBotHome(homePath: string): Promise<{ soul: string; memory: string }>`. `soul` is the `SOUL.md` content with `trimEnd()`. A missing file reads as `""`.
  - `writeBotMemory(homePath: string, memory: string): Promise<void>`.

- [ ] **Step 1: Write the failing tests.** Use a `mkdtemp` home, and a fake starter dir containing `djl-research/SKILL.md`:
  - `writes soul, memory seed, outputs and identical AGENTS.md and CLAUDE.md`:
    - `SOUL.md === "## What I do\nResearch.\n"`;
    - `AGENTS.md === CLAUDE.md`;
    - `MEMORY.md === BOT_MEMORY_SEED`;
    - `outputs` is a directory.
  - `never overwrites memory`: after `writeBotMemory(home, "2026-11-30: likes tea\n")` and a second `writeBotHome`, `MEMORY.md` still holds that line.
  - `instructions carry the soul verbatim and resolved skills`:
    - the text starts with `"<!-- Written by DJL"`;
    - it contains `"# You are Scout\n"` and the soul unchanged;
    - it contains `` `- djl-research: ${join(starterDir, "djl-research", "SKILL.md")}` ``.
  - `drops unknown starter skills and omits empty sections`:
    - a skill `djl-starter://nope` yields no `"## Skills"`;
    - an empty description yields no `"\n\n\n"`.
  - `readBotHome tolerates a missing MEMORY.md`: `memory === ""`.

- [ ] **Step 2: Run** `cd apps/server && bunx vitest run src/bots/botHome.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement `botHome.ts`** with the signatures above.

- [ ] **Step 4: Run** the tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/server/src/bots/botHome.ts apps/server/src/bots/botHome.test.ts
git commit -m "feat(bots): bot home folder with soul, memory and generated instructions"
```

### Task 4: The `.djlbot.md` share format

**Files:**

- Create: `apps/server/src/bots/botPackage.ts`, `apps/server/src/bots/botPackage.test.ts`
- Modify: `apps/server/package.json` (dependency `"yaml": "2.8.2"`), then run `bun install` to refresh `bun.lock`

**Interfaces:**

- Consumes `BotPackageData`, `BotSecretFinding`, `NewTaskModelSelection` and the limits from Task 1.
- Produces:
  - `BOT_PACKAGE_FORMAT_VERSION = 1`
  - `serializeBotPackage(pkg: BotPackageData): string`. The output is `"---\n" + YAML + "---\n\n" + soul.trimEnd() + "\n"`, with the frontmatter keys in this order: `djl-bot`, `name`, `description`, `avatar`, `model` (omitted when `modelSelection` is null), `computer-use`, `skills` (from `skillNames`), `starters`.
  - `parseBotPackage(text: string): { ok: true; package: BotPackageData; ignoredKeys: string[] } | { ok: false; reason: "not-a-bot-file" | "newer-version" | "invalid"; detail: string }`, following the spec's parsing rules:
    - `\r\n` is normalized first;
    - a missing avatar becomes `{ emoji: "🤖", color: "#6366F1" }`;
    - a `model` that fails `NewTaskModelSelection` decoding becomes `null`, not an error.
  - `findSecretLikeStrings(text: string): BotSecretFinding[]`. Line numbers are 1-based. The kinds are `"api-key"` (`sk-` + 20 or more of `[A-Za-z0-9_-]`), `"github-token"`, `"aws-key"`, `"slack-token"`, `"google-key"` and `"private-key"`, with the patterns from the spec.
  - `botPackageFileName(name: string): string`:
    1. Lowercase the name.
    2. Replace each run of characters outside `[\p{L}\p{N}]` with `-`.
    3. Trim `-` from both ends.
    4. Use `"bot"` if the result is empty.
    5. Append `.djlbot.md`.
  - `toRawGitHubUrl(url: string): string` maps `https://github.com/<o>/<r>/blob/<ref>/<path>` to `https://raw.githubusercontent.com/<o>/<r>/<ref>/<path>`. Any other URL comes back unchanged.

- [ ] **Step 1: Write the failing tests.**

Round trip and file names:

- `round-trips a full package`: `parseBotPackage(serializeBotPackage(pkg))` deep-equals `{ ok: true, package: pkg, ignoredKeys: [] }`. The fixture uses a Chinese description and a soul containing `: "` and `---` lines.
- `serialized text starts with frontmatter`:
  - `text.startsWith("---\ndjl-bot: 1\nname: ")`.
- `file names`:
  - `"Scout / Finder!"` → `"scout-finder.djlbot.md"`
  - `"侦察兵"` → `"侦察兵.djlbot.md"`
  - `"🤖"` → `"bot.djlbot.md"`

Files that are not bots:

- `rejects files that are not DJL bots`:
  - a plain `"# Hello"` → `reason: "not-a-bot-file"`;
  - frontmatter `botmrr: 2` → `"not-a-bot-file"`;
  - `djl-bot: 2` → `"newer-version"`.

Tolerant parsing:

- `parses Windows line endings`: the serialized text with `\n` replaced by `\r\n` parses with `ok: true`.
- `lists unknown keys`: extra `homepage:` and `voice:` give `ignoredKeys` = `["homepage", "voice"]`.
- `bad model becomes null`: `model: { provider: "nope" }` gives `ok: true` and `modelSelection: null`.

Limits:

- `rejects an oversized soul`: `reason: "invalid"`, and `detail` contains `"soul"`.

Secrets:

- `finds secrets with line numbers`: `"line one\nkey sk-ant-api03-AAAAAAAAAAAAAAAAAAAAAAAA"` → `[{ line: 2, kind: "api-key" }]`.
- `-----BEGIN OPENSSH PRIVATE KEY-----` → `kind: "private-key"`.
- Clean text → `[]`.

GitHub links:

- `converts GitHub blob links`: `https://github.com/acme/bots/blob/main/scout.djlbot.md` → `https://raw.githubusercontent.com/acme/bots/main/scout.djlbot.md`.
- `https://example.com/a.md` comes back unchanged.

- [ ] **Step 2: Run** `cd apps/server && bunx vitest run src/bots/botPackage.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement `botPackage.ts`.** Use `yaml`'s `parse` and `stringify` (`lineWidth: 0`, so long souls and descriptions are never folded), and validate with the Task 1 schemas.

- [ ] **Step 4: Run** the tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/server/package.json bun.lock apps/server/src/bots/botPackage.ts apps/server/src/bots/botPackage.test.ts
git commit -m "feat(bots): .djlbot.md share format with secret scan"
```

### Task 5: BotService, RPC handlers and wiring

**Files:**

- Create:
  - `apps/server/src/bots/Services/BotService.ts`
  - `apps/server/src/bots/Layers/BotService.ts`
  - `apps/server/src/bots/Layers/BotService.test.ts`
- Modify:
  - `apps/server/src/serverLayers.ts` (provide `BotServiceLive` with `BotRepositoryLive`, as servers are at L166)
  - `apps/server/src/wsRpc.ts` (`const botService = yield* BotService`, plus 8 handlers via `rpcEffect`, as at L2302)
  - `apps/server/src/skillsStore/SkillsStore.ts` (export the existing `readCappedText` at L73; no other change)

**Interfaces:**

- Consumes:
  - Tasks 1 to 4;
  - `OrchestrationEngineService` (`dispatch`, `getReadModel`);
  - `ServerConfig.stateDir`;
  - the `newId()` style from `GroupService.ts:74`.
- Produces the error class `BotServiceError` (`Data.TaggedError("BotServiceError")<{ reason: "not-found" | "io" | "dispatch"; message: string }>`).
- Produces the tag `BotService`:
  ```
  { list(): Effect<BotListResult, BotServiceError>; create(i: BotCreateInput): Effect<Bot, …>;
    update(i: BotUpdateInput): Effect<Bot, …>; delete(i: BotRef): Effect<BotDeleteResult, …>;
    readHome(i: BotRef): Effect<BotHome, …>; writeMemory(i: BotWriteMemoryInput): Effect<BotHome, …>;
    exportBot(i: BotRef): Effect<BotExportResult, …>;
    previewImport(i: BotImportSource): Effect<BotImportPreviewResult, …> }
  ```
- Produces `makeBotServiceLive(options?: { fetch?: (url: string, init: RequestInit) => Promise<Response> })` and `BotServiceLive = makeBotServiceLive()`.

**Behavior of each method:**

- **`create`:**
  1. Write the home with `writeBotHome`.
  2. Dispatch `project.create` with `{ kind: "bot", title: name, workspaceRoot: home, createWorkspaceRootIfMissing: false, defaultModelSelection: modelSelection, isPinned: false }`.
  3. Upsert the row.
- **`update`:**
  - It always rewrites the home with the merged values. When `soul` is absent, it uses the current `SOUL.md`.
  - It dispatches `project.meta.update { projectId, title?, defaultModelSelection? }` only when the name or the model changed.
- **`delete`:**
  1. Dispatch `thread.delete` for every read-model thread with `projectId === bot.projectId && deletedAt === null`.
  2. Dispatch `project.delete`.
  3. Remove the row and keep the folder.
- **`exportBot`:** run `findSecretLikeStrings` over the whole serialized text. The avatar image is never included.
- **`previewImport`:**
  - Only `https:` URLs are fetched.
  - The URL goes through `toRawGitHubUrl`.
  - Fetch options: `{ redirect: "error", signal: AbortSignal.timeout(10_000) }`.
  - The body is read with `readCappedText(response, BOT_PACKAGE_MAX_BYTES)`; over the cap returns `too-large`.
  - `source` is the URL, or `"pasted text"`.

- [ ] **Step 1: Write the failing tests.** Use the layer setup of `ServerService.test.ts`, and an engine stub as in `apps/server/src/groups/Layers/GroupService.test.ts:20-38`: it records `dispatched` and has `getReadModel` returning configurable `threads`. Use a temp `stateDir`.

Create and update:

- `create writes the home and a bot project`:
  - `dispatched[0]` matches `{ type: "project.create", kind: "bot", workspaceRoot: join(stateDir, "bots", bot.id), defaultModelSelection: valid.modelSelection }`;
  - `AGENTS.md` exists in `bot.homePath`;
  - `list()` returns 1 bot.
- `changing the soul rewrites files without touching the project`:
  - after `update({ botId, soul: "New soul" })`, `readHome().soul === "New soul"` and `AGENTS.md` contains `"New soul"`;
  - no command was dispatched after the create.
- `changing the AI updates the project default`: `update({ botId, modelSelection: claudeHigh })` dispatches exactly one `project.meta.update` with `defaultModelSelection: claudeHigh`.

Delete:

- `delete removes every chat, then the project, and keeps the folder`:
  - the read model holds 2 bot threads and 1 thread of another project;
  - the dispatched types after the create are `["thread.delete", "thread.delete", "project.delete"]`;
  - `list()` is empty;
  - the folder still exists.
- `unknown bot fails with not-found`.

Memory and export:

- `writeMemory then readHome returns it`.
- `export flags a key in the soul`: with soul `"x\nsk-ant-api03-AAAAAAAAAAAAAAAAAAAAAAAA"`, `secretFindings` has length 1 and `fileName === "scout.djlbot.md"`.

Import:

- `previewImport from text`: an exported text gives `ok: true` and `package.name === "Scout"`.
- `previewImport from a GitHub link uses the raw URL`: the injected fetch is called once with `https://raw.githubusercontent.com/acme/bots/main/scout.djlbot.md` and `redirect: "error"`.
- `previewImport refuses http and oversized bodies`:
  - `http://x` → `{ ok: false, reason: "fetch-failed" }`;
  - a 300,000-byte body → `reason: "too-large"`.
- `previewImport reports a newer file`: `{ ok: false, reason: "newer-version" }`.

- [ ] **Step 2: Run** `cd apps/server && bunx vitest run src/bots/Layers/BotService.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement the service, the layer, the handlers and the wiring.**

- [ ] **Step 4: Run** the test file, then `bunx turbo run typecheck --filter=@djl/cli`. Expected: PASS and green.

- [ ] **Step 5: Commit**

```bash
git add apps/server/src
git commit -m "feat(bots): bot service with project wiring, export and import preview"
```

### Task 6: Web data layer and pure bot logic

**Files:**

- Create:
  - `apps/web/src/lib/botsReactQuery.ts`
  - `apps/web/src/bots/botLogic.ts`
  - `apps/web/src/bots/botLogic.test.ts`
- Modify: `apps/web/src/wsNativeApi.ts` (replace the Task 1 stub with `transport.request(WS_METHODS.bots…, input)` calls, as `groups` does at L1011)

**Interfaces:**

- Produces, in `botLogic.ts`:
  - `type BotThreadLike = Pick<SidebarThreadSummary, "id" | "projectId" | "createdAt" | "updatedAt" | "latestUserMessageAt" | "archivedAt">`. Activity time is `latestUserMessageAt ?? updatedAt ?? createdAt`.
  - `pickLatestBotThread(threads: readonly BotThreadLike[], projectId: ProjectId): ThreadId | null`. Archived threads are ignored.
  - `orderBotsByActivity(bots: readonly Bot[], threads: readonly BotThreadLike[]): Bot[]`. Latest activity comes first; bots without chats follow, newest `createdAt` first.
  - `starterSkillRef(id: string): ProviderSkillReference`, which is `{ name: id, path: STARTER_SKILL_PATH_PREFIX + id }`.
  - `resolveBotSkillNames(names: readonly string[], catalog: readonly ProviderSkillDescriptor[]): { skills: ProviderSkillReference[]; missing: string[] }`. Names match case-insensitively, and the first match wins.
  - `chooseImportedModel(suggested: NewTaskModelSelection | null, readyProviders: ReadonlySet<ProviderKind>, fallback: NewTaskModelSelection): NewTaskModelSelection`.
  - `botEffortPatch(provider: ProviderKind, levelId: string): Record<string, unknown>`. It returns `{ effort }` for `claudeAgent`, `{ reasoningEffort }` for `codex`/`grok`/`droid`, and `{ thinkingLevel }` for `gemini`/`pi`. Check these against `TraitsPicker.tsx`; the picker is the truth if they differ.
  - `validateBotDraft(draft: { name: string; soul: string }): { name?: "required" | "tooLong"; soul?: "tooLong" }`.
  - `duplicateDraft(bot: Bot, soul: string, copyName: string): BotCreateInput`. It copies everything except the id and the dates, and sets `presetId: bot.presetId` and `importedFrom: null`.
- Produces, in `botsReactQuery.ts`:
  - `botsQueryKeys = { all: ["bots"], home: (id) => ["bots", id, "home"] }`
  - `botsListQueryOptions()`, `botHomeQueryOptions(botId)`
  - `useBots(): readonly Bot[]`
  - `useBotForProject(projectId: ProjectId | null | undefined): Bot | null`
  - `useBotMutations(): { create; update; remove; writeMemory }`. Each returns the API promise, and each invalidates `botsQueryKeys.all`; `writeMemory` also invalidates `home`.

- [ ] **Step 1: Write the failing tests** in `botLogic.test.ts`:

Latest chat and ordering:

- `pickLatestBotThread ignores other projects and archived chats, newest activity wins`.
- `orderBotsByActivity puts the most recently used bot first, then new bots`.

Skills:

- `resolveBotSkillNames matches case-insensitively and lists missing names`: `["DJL-Research", "mystery-skill"]` gives `skills.length === 1` and `missing` = `["mystery-skill"]`.

Imported AI:

- `chooseImportedModel keeps a ready provider and falls back otherwise`:
  - with codex ready, a suggested codex model is kept;
  - with only claude ready, the result is the fallback;
  - `null` gives the fallback.

Effort and validation:

- `botEffortPatch maps per provider`: `claudeAgent`/`"high"` → `{ effort: "high" }`; `codex`/`"high"` → `{ reasoningEffort: "high" }`.
- `validateBotDraft`:
  - `"  "` gives `name: "required"`;
  - 65 chars gives `"tooLong"`;
  - a soul of 20,001 chars gives `soul: "tooLong"`.

Duplicate:

- `duplicateDraft renames and keeps skills and AI`.

- [ ] **Step 2: Run** `bun run --cwd apps/web test src/bots/botLogic.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement `botLogic.ts`, `botsReactQuery.ts` and the `wsNativeApi` methods.**

- [ ] **Step 4: Run** the test, then `bunx turbo run typecheck --filter=@djl/web-app`. Expected: PASS and green.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/bots apps/web/src/lib/botsReactQuery.ts apps/web/src/wsNativeApi.ts
git commit -m "feat(bots): web data layer and bot logic"
```

### Task 7: Templates and every bot string

**Files:**

- Create: `apps/web/src/bots/botPresets.ts`, `apps/web/src/bots/botPresets.test.ts`, `apps/web/src/bots/botAvatar.ts`
- Modify: the 7 locale files (a new `shell.bots` object)

**Interfaces:**

- Produces, in `botPresets.ts`:
  - `type BotPresetId = "assistant" | "researcher" | "writer" | "developer" | "analyst" | "presenter" | "social" | "computer" | "translator"`
  - `interface LocalizedSoul { en: string; "zh-Hans": string }`
  - `interface BotPreset { id; emoji; color; skills: readonly string[]; computerUse: boolean; soul: LocalizedSoul }`
  - `BOT_PRESETS`, in the order of the spec table, with the spec's emoji, colors, skills and computer flags
  - `BLANK_BOT_SOUL: LocalizedSoul`
  - `presetSoul(soul: LocalizedSoul, language: string): string`, which picks `zh-Hans` for any language starting with `"zh"` and `en` otherwise
  - `presetDraft(input: { preset: BotPreset | null; language: string; t: TFunction; modelSelection: NewTaskModelSelection }): BotCreateInput`
    - The name, description and starters come from `shell.bots.presets.<id>.*`.
    - A blank bot gets `shell.bots.blank.defaultName`, an empty description and no starters.
    - Skills are `starterSkillRef(id)`.
    - The avatar image is `null`.
- Produces, in `botAvatar.ts`:
  - `BOT_AVATAR_COLORS`: `#6366F1 #2563EB #D97706 #059669 #0891B2 #DB2777 #E11D48 #7C3AED #0D9488 #475569 #CA8A04 #9333EA`
  - `BOT_AVATAR_EMOJIS`: `🤖 🔭 ✍️ 💻 📊 🎞️ 📣 🖱️ 🌐 🧠 🦊 🐼 🐙 🦉 🐝 🌱 ⚡ 🎨 📚 🧭 🛠️ 💡 🎧 🍀`
  - `DEFAULT_BOT_AVATAR = { emoji: "🤖", color: "#6366F1", image: null }`

**English souls.** These are exact. Write the `zh-Hans` versions as faithful translations.

| id         | Soul (`en`)                                                                                                                                                                                                                                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| blank      | `## What I do\nHelp my owner with …\n\n## How I talk\nShort, friendly, plain words.\n\n## Never\n- Spend money, send messages or delete things without asking first.`                                                                                                                                                             |
| assistant  | `## What I do\nHelp my owner plan their days, write emails and answer everyday questions.\n\n## How I work\n- Ask one short question when a request is unclear.\n- Give the answer first, then the details.\n\n## Never\n- Send an email or accept an invite without asking first.`                                               |
| researcher | `## What I do\nFind facts, compare options and check claims.\n\n## How I work\n- Search before answering anything that may have changed.\n- Name every source with a link, and say how sure I am.\n- Keep summaries short; put details under them.\n\n## Never\n- Present a guess as a fact.`                                     |
| writer     | `## What I do\nDraft and polish posts, articles and documents in my owner's voice.\n\n## How I work\n- Ask who the reader is if I don't know.\n- Write short sentences and plain words.\n- Save long pieces as a Word document in outputs.\n\n## Never\n- Invent quotes, numbers or sources.`                                     |
| developer  | `## What I do\nBuild and fix software for my owner.\n\n## How I work\n- Read the code before changing it, and keep changes small.\n- Run the tests after a change and report what passed.\n- Explain what I changed in plain words.\n\n## Never\n- Delete files, push code or change settings outside this task without asking.`  |
| analyst    | `## What I do\nTurn spreadsheets and data into clear answers, charts and dashboards.\n\n## How I work\n- Check the data for gaps and odd values first, and say what I found.\n- Show the number, then how I got it.\n- Save charts and spreadsheets in outputs.\n\n## Never\n- Change my owner's original files; work on a copy.` |
| presenter  | `## What I do\nMake clear slide decks from notes, reports and ideas.\n\n## How I work\n- One idea per slide, few words, large type.\n- Add speaker notes when asked.\n- Save decks as PowerPoint files in outputs.\n\n## Never\n- Use images I am not allowed to use.`                                                            |
| social     | `## What I do\nPlan and draft social media posts for my owner's accounts.\n\n## How I work\n- Match each platform's length and style.\n- Offer two or three versions to choose from.\n- Keep a list of planned posts in MEMORY.md.\n\n## Never\n- Publish or schedule a post without my owner's yes.`                             |
| computer   | `## What I do\nDo tasks in apps and websites on this computer for my owner.\n\n## How I work\n- Say what I am about to do before I do it.\n- Stop and ask when a page wants a password, a payment or a code.\n- Report what I did when I finish.\n\n## Never\n- Buy anything, send money or enter passwords.`                     |
| translator | `## What I do\nTranslate between Chinese, English and other languages so the result sounds natural.\n\n## How I work\n- Keep the meaning, tone and formatting.\n- Point out phrases with no direct translation.\n\n## Never\n- Add or leave out content.`                                                                         |

**`shell.bots` keys** (English values; translate the other 6 locales):

```json
{
  "title": "Bots",
  "newBot": "New bot",
  "import": "Import",
  "myBots": "My bots",
  "allBots": "All bots",
  "templates": "Start from a template",
  "emptyTitle": "No bots yet",
  "emptyBody": "A bot is an AI helper with its own name, soul and skills. Make one in a minute.",
  "chat": "Chat",
  "newChat": "New chat",
  "settings": "Settings",
  "share": "Share",
  "duplicate": "Duplicate",
  "delete": "Delete",
  "copyName": "{{name}} copy",
  "notFound": "This bot was deleted.",
  "backToBots": "Back to bots",
  "blank": { "name": "Blank bot", "description": "Start from scratch.", "defaultName": "My bot" },
  "form": {
    "picture": "Picture",
    "uploadPhoto": "Upload photo",
    "removePhoto": "Remove photo",
    "name": "Name",
    "namePlaceholder": "Give it a name",
    "nameRequired": "Add a name",
    "nameTooLong": "Use 64 characters or fewer",
    "description": "What it does",
    "descriptionPlaceholder": "One line, like “Finds and checks facts for you”",
    "soul": "Soul",
    "soulHint": "Who {{name}} is, how it talks, and what it must never do.",
    "soulTooLong": "The soul is too long. Keep it under 20,000 characters.",
    "ai": "AI",
    "thinking": "Thinking",
    "thinkingHint": "More thinking is slower but better for hard problems.",
    "computer": "Computer use",
    "computerHint": "Lets {{name}} see your screen and use apps and websites on this computer.",
    "skills": "Skills",
    "skillsHint": "{{name}} reads these when a task needs them. You can still use any skill with $ in chat.",
    "skillsEmpty": "No skills found on this computer.",
    "starters": "Try asking",
    "starterPlaceholder": "Something people can ask {{name}}"
  },
  "dialog": {
    "newTitle": "New bot",
    "pickTemplate": "Pick a starting point",
    "review": "Make it yours",
    "create": "Create bot",
    "back": "Back",
    "importLink": "Import a bot…"
  },
  "chatPersona": { "fallback": "Ask {{name}} anything." },
  "settingsPage": {
    "profile": "Profile",
    "memory": "Memory",
    "memoryHint": "What {{name}} has learned about you. It adds to this itself.",
    "appliesToNewChats": "Changes apply to new chats.",
    "save": "Save changes",
    "discard": "Discard",
    "saved": "Saved",
    "deleteTitle": "Delete {{name}}?",
    "deleteBody": "Its chats are deleted. Its folder stays at {{path}}, with its soul and memory.",
    "deleteConfirm": "Delete bot"
  },
  "share": {
    "title": "Share {{name}}",
    "included": "Included",
    "includedList": "Name, emoji, soul, skill names, suggested AI and Try asking questions",
    "left": "Not included",
    "leftList": "Memory, chats, files, photo, accounts and keys",
    "secretFound": "Line {{line}} of the soul looks like a key. Remove it to share.",
    "save": "Save file",
    "copy": "Copy",
    "copied": "Copied"
  },
  "importDialog": {
    "title": "Import a bot",
    "fromFile": "File",
    "fromLink": "Link",
    "fromText": "Paste",
    "chooseFile": "Choose a .djlbot.md file",
    "linkPlaceholder": "https://…",
    "textPlaceholder": "Paste the text of a .djlbot.md file",
    "continue": "Continue",
    "untrusted": "Someone else made this bot. Read its soul before you add it. Computer use starts off.",
    "missingSkills": "Not on this computer, skipped: {{names}}",
    "ignored": "Left out: {{keys}}",
    "add": "Add bot",
    "errors": {
      "notABot": "This isn't a DJL bot file.",
      "newerVersion": "This bot was made with a newer DJL. Update DJL, then try again.",
      "invalid": "This bot file is damaged: {{detail}}",
      "fetchFailed": "Couldn't open that link. Check that it starts with https:// and is public.",
      "tooLarge": "That file is too big to be a bot."
    }
  },
  "presets": {
    "assistant": {
      "name": "Assistant",
      "description": "Everyday help with plans, emails and questions.",
      "starter1": "Plan my week",
      "starter2": "Draft a polite reply to this email",
      "starter3": "Explain this in simple words"
    },
    "researcher": {
      "name": "Researcher",
      "description": "Finds and checks facts, with sources.",
      "starter1": "What changed in AI this week?",
      "starter2": "Compare these three products",
      "starter3": "Find sources for this claim"
    },
    "writer": {
      "name": "Writer",
      "description": "Drafts and polishes posts, articles and documents.",
      "starter1": "Write a blog post about my product",
      "starter2": "Make this shorter and clearer",
      "starter3": "Turn my notes into a Word document"
    },
    "developer": {
      "name": "Developer",
      "description": "Builds and fixes code, and explains what it changed.",
      "starter1": "Fix this error",
      "starter2": "Review my last change",
      "starter3": "Build a small landing page"
    },
    "analyst": {
      "name": "Data analyst",
      "description": "Turns spreadsheets into answers and dashboards.",
      "starter1": "Summarize this spreadsheet",
      "starter2": "Chart sales by month",
      "starter3": "Build a dashboard from this CSV"
    },
    "presenter": {
      "name": "Presenter",
      "description": "Makes slide decks from your notes.",
      "starter1": "Make 8 slides from these notes",
      "starter2": "Turn this report into a pitch deck",
      "starter3": "Add speaker notes to my slides"
    },
    "social": {
      "name": "Social media",
      "description": "Plans and drafts posts for your accounts.",
      "starter1": "Plan a week of posts",
      "starter2": "Write a launch post",
      "starter3": "Rewrite this for Xiaohongshu"
    },
    "computer": {
      "name": "Computer helper",
      "description": "Does tasks in apps and websites on this computer.",
      "starter1": "Fill in this form for me",
      "starter2": "Find the cheapest flight to Tokyo next month",
      "starter3": "Tidy my Downloads folder"
    },
    "translator": {
      "name": "Translator",
      "description": "Translates between Chinese, English and more, naturally.",
      "starter1": "Translate this into English",
      "starter2": "Make this sound natural in Chinese",
      "starter3": "Translate and keep the formatting"
    }
  }
}
```

Starters are three flat keys (`starter1`–`starter3`), not an array, so the parity and catalog-equality tests treat them like every other string.

When a translation legitimately equals English (for example es-419/fr "Bots"), add it to that locale's `sharedWords` in `i18n/catalogEquality.test.ts`; do not invent a different word. Edit the locale JSON with a script that round-trips `json.dumps(d, indent=2, ensure_ascii=False) + "\n"` with case-insensitively sorted keys.

- [ ] **Step 1: Write the failing tests** in `botPresets.test.ts`:
  - `every preset skill is a bundled starter skill`: read `packages/starter-skills/skills` with `fs.readdirSync` (path relative to the test file), and expect every `preset.skills` entry in it.
  - `ids are unique, colors are hex and souls fit the limit` (both languages).
  - `only the computer helper turns computer use on`.
  - `presetSoul picks Simplified Chinese for zh locales`: `zh-Hant` gives `zh-Hans`, and `ja` gives `en`.
  - `presetDraft builds a valid create input`: decode it with `BotCreateInput`. Researcher's `skills[0].path === "djl-starter://djl-research"`.
  - `every preset has English strings`: `en.json` has `shell.bots.presets.<id>.name`, `.description` and `.starter1`–`.starter3`.

- [ ] **Step 2: Run** `bun run --cwd apps/web test src/bots/botPresets.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement** `botPresets.ts` and `botAvatar.ts`, and add `shell.bots` to all 7 locales.

- [ ] **Step 4: Run** the test, then `bun run --cwd apps/web test src/i18n`. Expected: PASS, including parity and catalog equality.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/bots apps/web/src/i18n
git commit -m "feat(bots): nine bot templates and bot strings in seven languages"
```

### Task 8: Bot avatar tile and picker

**Files:**

- Create:
  - `apps/web/src/components/bots/BotAvatarTile.tsx`
  - `apps/web/src/components/bots/BotAvatarPicker.tsx`
  - `apps/web/src/components/bots/BotAvatarTile.browser.tsx`

**Interfaces:**

- Consumes:
  - `BotAvatar` (type);
  - `BOT_AVATAR_EMOJIS`, `BOT_AVATAR_COLORS`;
  - the compressor in `apps/web/src/avatarImage.ts` (160px data URL), used as `components/profile/EditProfileDialog.tsx` uses it.
- Produces:
  - `BotAvatarTile({ avatar, size }: { avatar: BotAvatar; size: "sm" | "md" | "lg"; className?: string })`. The sizes are 24, 36 and 64 px. It is named `…Tile` so it never collides with the `BotAvatar` type. It renders a rounded square: the photo when `image` is set, otherwise the emoji on `color`.
  - `BotAvatarPicker({ value, onChange }: { value: BotAvatar; onChange: (next: BotAvatar) => void })`. It renders a popover with the emoji grid, the color row, "Upload photo" and, when a photo is set, "Remove photo".

- [ ] **Step 1: Write the failing browser tests:**
  - `shows the emoji on its color`: the element has `background-color: rgb(37, 99, 235)` for `#2563EB` and contains the text `🔭`.
  - `shows the photo when set`: an `img` with `src` equal to the data URL.
  - `picking an emoji keeps the color`: click 🦊, and `onChange` is called with `{ emoji: "🦊", color: "#2563EB", image: null }`.
  - `picking a color keeps the emoji`.
  - `remove photo clears the image`.

- [ ] **Step 2: Run** `bun run --cwd apps/web test:browser src/components/bots/BotAvatarTile.browser.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement both components** with `components/ui/popover` and `button`.

- [ ] **Step 4: Run** the tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/bots
git commit -m "feat(bots): bot avatar and picker"
```

### Task 9: Bot profile form (AI, thinking, computer use, skills)

**Files:**

- Create:
  - `apps/web/src/components/bots/BotProfileForm.tsx`
  - `apps/web/src/components/bots/BotThinkingField.tsx`
  - `apps/web/src/components/bots/BotSkillsField.tsx`
  - `apps/web/src/components/bots/BotProfileForm.browser.tsx`

**Interfaces:**

- Consumes:
  - `AutomationModelPicker` (`routes/-automations.shared.tsx:677`, props `{ value, projectCwd: null, onChange }`);
  - `getComposerTraitSelection` (`components/chat/composerTraits.ts:99`), `buildNextProviderOptions` and `buildModelSelection` (`providerModelOptions.ts`);
  - `botEffortPatch`, `validateBotDraft`;
  - `skillsCatalogQueryOptions()` (`lib/providerDiscoveryReactQuery.ts:163`);
  - `SettingsSection`, `SettingsRow` (`components/settings/SettingsPanelPrimitives.tsx`), `SettingsSegmentedControl` (`components/settings/SettingControls.tsx`);
  - `components/ui/{input,textarea,switch}`.
- Produces:
  - `BotThinkingField({ value, onChange }: { value: NewTaskModelSelection; onChange: (next: NewTaskModelSelection) => void })`. It shows a segmented control of the model's effort levels, or a switch for providers that only have the boolean `thinking`, or nothing when the model has neither.
  - `BotSkillsField({ value, onChange }: { value: readonly ProviderSkillReference[]; onChange: (next: ProviderSkillReference[]) => void })`. It lists catalog skills, with the selected ones first, a name and description, and a `Switch` each. It is capped at `BOT_SKILLS_MAX`, and the switches of unselected skills disable at the cap.
  - `BotProfileForm({ value, onChange, showSoul = true }: { value: BotCreateInput; onChange: (next: BotCreateInput) => void; showSoul?: boolean })`. Its sections, in order:
    1. Picture and name, side by side.
    2. What it does.
    3. Soul: a textarea with a `n/20000` counter (no i18n key; numbers only).
    4. Try asking: 3 inputs.
    5. AI and Thinking.
    6. Computer use.
    7. Skills.

    Errors come from `validateBotDraft` and show under their fields with the `shell.bots.form.*` keys.

- [ ] **Step 1: Write the failing browser tests.** Mock `api.provider.listSkillsCatalog` the way the Groups browser tests mock the native API.

Form fields:

- `typing a name updates the draft`.
- `an empty name shows "Add a name"`.
- `a soul over 20,000 characters shows the too-long message`.
- `the computer use switch flips computerUse`.

Thinking:

- `thinking shows the model's effort levels and writes the provider's key`: for a `claudeAgent` model, clicking "High" calls `onChange` with `options.effort === "high"`.

Skills:

- `skills list the catalog and toggling adds a reference`: clicking `djl-research` calls `onChange` with `skills` containing `{ name: "djl-research", path: <catalog path> }`.
- `skills switches disable at 32`.

- [ ] **Step 2: Run** `bun run --cwd apps/web test:browser src/components/bots/BotProfileForm.browser.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement the three components.** Model the effort control on how `TraitsMenuContent` (`components/chat/TraitsPicker.tsx`) applies a choice, with the patch keys coming from `botEffortPatch`.

- [ ] **Step 4: Run** the tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/bots
git commit -m "feat(bots): bot profile form with AI, thinking, computer use and skills"
```

### Task 10: New bot dialog

**Files:**

- Create:
  - `apps/web/src/components/bots/NewBotDialog.tsx`
  - `apps/web/src/components/bots/NewBotDialog.browser.tsx`
  - `apps/web/src/bots/useDefaultBotModelSelection.ts`

**Interfaces:**

- Consumes:
  - `BOT_PRESETS`, `presetDraft`, `BotProfileForm`, `BotAvatarTile`;
  - `useBotMutations().create`;
  - `components/ui/dialog`.
- Produces:
  - `useDefaultBotModelSelection(): NewTaskModelSelection`. It is the same default the Automations editor gives a new automation (find where `-automations.shared.tsx` builds its initial `ModelSelection`, and call that).
  - `NewBotDialog({ open, onOpenChange, onCreated, onImport }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: (bot: Bot) => void; onImport: () => void })`. It has two steps:
    1. **`pickTemplate`:** a grid of a Blank card plus the 9 presets (avatar, name, one-liner), and an "Import a bot…" link that calls `onImport`.
    2. **`review`:** `BotProfileForm` prefilled from `presetDraft`, with Back and "Create bot". "Create bot" is disabled while `validateBotDraft` reports errors.

    Copy and layout follow `multiAgents/GroupSetupDialog.tsx`.

- [ ] **Step 1: Write the failing browser tests:**
  - `shows a blank card and nine templates`: 10 cards.
  - `picking Researcher prefills the form`: the name input value is `"Researcher"`, and the soul textarea contains `"## What I do"`.
  - `create sends the template's skills with computer use off`: `api.bots.create` is called with `presetId: "researcher"`, `computerUse: false` and `skills: [{ name: "djl-research", path: "djl-starter://djl-research" }]`. `onCreated` receives the returned bot.
  - `the computer helper turns computer use on`.
  - `clearing the name disables Create and shows "Add a name"`.
  - `Import a bot… calls onImport`.

- [ ] **Step 2: Run** `bun run --cwd apps/web test:browser src/components/bots/NewBotDialog.browser.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement the hook and the dialog.**

- [ ] **Step 4: Run** the tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/bots apps/web/src/bots
git commit -m "feat(bots): new bot dialog with templates"
```

### Task 11: Bots page, sidebar, and opening a bot's chat

**Files:**

- Create:
  - `apps/web/src/hooks/useOpenBotChat.ts`
  - `apps/web/src/components/bots/BotsHomeScreen.tsx`
  - `apps/web/src/components/bots/BotsHomeScreen.browser.tsx`
  - `apps/web/src/routes/_chat.bots.index.tsx`
- Modify:
  - `apps/web/src/components/Sidebar.logic.ts` (+ its test): add `collectBotProjectIds`.
  - `apps/web/src/components/Sidebar.tsx`:
    - a path flag `isOnBots = pathname.startsWith("/bots")` near L1489;
    - a rail item in `items=[…]` near L6745;
    - a `SidebarPrimaryAction` near L6956;
    - a "Bots" list section above "Chats" (L7334);
    - bot threads excluded at L1740–1749 by passing the union of the group and bot project ids to `excludeGroupThreads`.
    - the Projects list needs no change: it already keeps only `kind === "project"` (L4486).
  - `apps/web/src/components/DesktopShellChrome.tsx` / `Icons.tsx`: the rail icon. Use a bot or robot glyph from the CentralIcon set already imported. If there is none, use the closest people/assistant glyph not used by Groups.
  - `apps/web/src/routeTree.gen.ts` regenerates on the first vitest or dev run; commit it.

**Interfaces:**

- Consumes `pickLatestBotThread`, `orderBotsByActivity`, `useBots`, `NewBotDialog`, `BotAvatarTile`, `useHandleNewThread().handleNewThread(projectId, {})` (`hooks/useHandleNewThread.ts`), and the sidebar thread summaries from the store.
- Produces:
  - `collectBotProjectIds(projects: readonly Pick<Project, "id" | "kind">[]): Set<ProjectId>`.
  - `useOpenBotChat(): (bot: Bot, options?: { fresh?: boolean }) => Promise<void>`. It navigates to the bot's latest chat. With `fresh`, or when the bot has no chat, it calls `handleNewThread(bot.projectId, {})`.
  - `BotsHomeScreen()`:
    - a header with the title, "New bot" and "Import" (Import opens `ImportBotDialog` once Task 13 lands; until then the button is not rendered);
    - "My bots": cards with avatar, name, description and a "Chat" button, ordered by activity;
    - the empty state: `emptyTitle`, `emptyBody` and New bot;
    - "Start from a template": the preset cards, each opening `NewBotDialog` on that template.
  - Route `createFileRoute("/_chat/bots/")`, which renders `BotsHomeScreen`.
  - The sidebar "Bots" section shows at most 8 rows ordered by activity (`BotAvatarTile sm` + name). A row click calls `openBotChat`. "All bots" navigates to `/bots`, and the section toolbar "+" opens `NewBotDialog`.

- [ ] **Step 1: Write the failing tests:**
  - In `Sidebar.logic.test.ts`: `collectBotProjectIds picks only bot projects`, and `excludeGroupThreads with group and bot ids hides both kinds of chats`.
  - In `BotsHomeScreen.browser.tsx`:
    - `empty state offers New bot`: the text "No bots yet" and a "New bot" button.
    - `lists bots with Chat buttons`: with 2 mocked bots, 2 cards.
    - `Chat opens the bot`: navigation goes to the latest thread of that bot's project.
    - `a template card opens the dialog on that template`.

- [ ] **Step 2: Run:**
  - `bun run --cwd apps/web test src/components/Sidebar.logic.test.ts`
  - `bun run --cwd apps/web test:browser src/components/bots/BotsHomeScreen.browser.tsx`

  Expected: FAIL.

- [ ] **Step 3: Implement.** Keep every visible string in `t()` (the audit test covers `Sidebar.tsx`).

- [ ] **Step 4: Run** both test files, then `bun run --cwd apps/web test src/i18n` and `bunx turbo run typecheck --filter=@djl/web-app`. Expected: PASS and green.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src
git commit -m "feat(bots): bots page, sidebar section and opening a bot chat"
```

### Task 12: Bot persona inside the chat

**Files:**

- Modify:
  - `apps/web/src/components/ChatView.tsx`:
    - near L1975, `const isBotContainer = activeProject?.kind === "bot"` and `const activeBot = useBotForProject(activeProject?.id)`;
    - L1163, the computer default;
    - L12408, `simpleView`;
    - L12097, the `ChatHeader` persona;
    - the empty state.
  - `apps/web/src/components/chat/ChatHeader.tsx`: an optional `persona` prop.
  - `apps/web/src/components/chat/ChatEmptyStateHero.tsx`: an optional `persona` prop.
- Create: `apps/web/src/components/chat/ChatEmptyStateHero.browser.tsx`, or extend it if it exists.

**Interfaces:**

- Consumes `useBotForProject`, `BotAvatarTile` and `useOpenBotChat`.
- Produces:
  - In `ChatHeader`, the prop `persona?: { name: string; avatar: BotAvatar; onOpenSettings: () => void; onNewChat: () => void }`. When it is set, the header shows the avatar (sm) and the name in place of the thread's leading icon. A click on them calls `onOpenSettings`, and a "New chat" control calls `onNewChat`.
  - In `ChatEmptyStateHero`, the prop `persona?: { name: string; description: string; avatar: BotAvatar; starters: readonly string[]; onStarter: (text: string) => void }`. It shows the avatar (lg), the name, then the description, or `chatPersona.fallback` when the description is empty, then one chip per starter.
  - In `ChatView`:
    - `simpleView={isStudioContainer || isBotContainer}`;
    - `useComputerChatControl(threadId, activeBot ? activeBot.computerUse : settings.computerControlEnabled)`;
    - `onStarter` puts the text in the composer, the same way `components/home/HomeStarter.tsx` applies a suggested prompt;
    - `onOpenSettings` navigates to `/bots/$botId`;
    - `onNewChat` calls `openBotChat(bot, { fresh: true })`.

- [ ] **Step 1: Write the failing browser tests** in `ChatEmptyStateHero.browser.tsx`:
  - `persona shows name, description and starters`.
  - `empty description shows "Ask Scout anything."`.
  - `clicking a starter calls onStarter with its text`.

  In the same browser file, render `ChatHeader` with a persona and add `persona shows the bot name and opens settings`: the name is visible, and clicking it calls `onOpenSettings`.

- [ ] **Step 2: Run** `bun run --cwd apps/web test:browser src/components/chat/ChatEmptyStateHero.browser.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement the props and the ChatView wiring.** Change nothing else in ChatView: `isStudioContainer` keeps every other meaning it has.

- [ ] **Step 4: Run:**
  - the test file;
  - `bun run --cwd apps/web test src/i18n/shellChatSourceAudit.test.ts`;
  - `bunx turbo run typecheck --filter=@djl/web-app`.

  Expected: PASS and green.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components
git commit -m "feat(bots): bot persona, starters, simple view and computer default in bot chats"
```

### Task 13: Share and import

**Files:**

- Create:
  - `apps/web/src/components/bots/ShareBotDialog.tsx`
  - `apps/web/src/components/bots/ImportBotDialog.tsx`
  - `apps/web/src/components/bots/ShareImport.browser.tsx`
- Modify: `apps/web/src/components/bots/BotsHomeScreen.tsx` (render "Import"; `NewBotDialog`'s `onImport` opens `ImportBotDialog`)

**Interfaces:**

- Consumes:
  - `api.bots.exportBot` and `api.bots.previewImport`;
  - `downloadBlob` (`lib/browserDownload.ts`);
  - `resolveBotSkillNames`, `chooseImportedModel`, `useDefaultBotModelSelection`, `BotProfileForm`, `useBotMutations().create`;
  - provider readiness from the `["harness-accounts"]` query, as `GroupSetupDialog.tsx` reads it;
  - the file-input pattern of `UploadPluginDialog.tsx`.
- Produces:
  - `ShareBotDialog({ bot, open, onOpenChange }: { bot: Bot; open: boolean; onOpenChange: (open: boolean) => void })`:
    - It shows the Included and Not included lists.
    - When `secretFindings` is not empty, it shows `share.secretFound` for the first finding and disables both buttons.
    - "Save file" calls `downloadBlob(new Blob([text], { type: "text/markdown" }), fileName)`.
    - "Copy" writes the text to the clipboard and shows "Copied".
  - `ImportBotDialog({ open, onOpenChange, onImported }: { open: boolean; onOpenChange: (open: boolean) => void; onImported: (bot: Bot) => void })`:
    - **Source step:** File / Link / Paste tabs. A file over `BOT_PACKAGE_MAX_BYTES` is refused on the client with `errors.tooLarge`.
    - **Errors:** each failure reason maps to its `importDialog.errors.*` key (`not-a-bot-file` → `notABot`, `newer-version` → `newerVersion`, …).
    - **Review step:**
      - the `untrusted` banner;
      - `missingSkills` and `ignored` lines, each only when not empty;
      - `BotProfileForm` with `{ ...package, skills: resolved, modelSelection: chooseImportedModel(...), computerUse: false, presetId: null, importedFrom: source, avatar: { ...package.avatar, image: null } }`;
      - "Add bot".

- [ ] **Step 1: Write the failing browser tests:**

Share:

- `share with a key-like line disables saving`: the export mock returns `secretFindings: [{ line: 3, kind: "api-key" }]`. The text "Line 3 of the soul looks like a key" is shown, and "Save file" is disabled.
- `Save file downloads scout.djlbot.md`.

Import errors:

- `pasting a newer file explains it`: the preview mock returns `{ ok: false, reason: "newer-version" }`, and the dialog shows the `newerVersion` sentence.

Import review:

- `pasted bot shows the review with safety banner and skipped skills`:
  - the preview returns `skillNames: ["djl-research", "mystery-skill"]`, and the catalog has only `djl-research`;
  - the banner text is shown, along with "Not on this computer, skipped: mystery-skill".
- `imported bot starts with computer use off and falls back to a ready AI`:
  - the package suggests `computerUse: true` and a provider that is not ready;
  - "Add bot" calls `api.bots.create` with `computerUse: false` and the default model selection.

- [ ] **Step 2: Run** `bun run --cwd apps/web test:browser src/components/bots/ShareImport.browser.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement both dialogs and the Import entry point.**

- [ ] **Step 4: Run** the tests. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/bots
git commit -m "feat(bots): share a bot as a file and import bots from file, link or text"
```

### Task 14: Bot settings page and the bot menu

**Files:**

- Create:
  - `apps/web/src/components/bots/BotSettingsScreen.tsx`
  - `apps/web/src/components/bots/BotMenu.tsx`
  - `apps/web/src/components/bots/BotSettingsScreen.browser.tsx`
  - `apps/web/src/routes/_chat.bots.$botId.tsx`
- Modify: `BotsHomeScreen.tsx` and the `Sidebar.tsx` bot rows (attach `BotMenu` as the "…" button and the right-click menu)

**Interfaces:**

- Consumes:
  - `useBots`, `botHomeQueryOptions`, `useBotMutations`, `BotProfileForm` (with `showSoul={false}`, since the soul has its own section here), `ShareBotDialog`, `useOpenBotChat`, `duplicateDraft`;
  - `components/ui/{alert-dialog,menu}`.
- Produces:
  - `BotSettingsScreen({ botId }: { botId: BotId })`:
    - **Header:** avatar (lg), name, then "Chat", "Share" and a `BotMenu`.
    - **Sections:**
      - Profile (`BotProfileForm`);
      - Soul (textarea, with `soulHint` and `appliesToNewChats` under it);
      - Memory (a textarea of `MEMORY.md` with `memoryHint`, and its own Save that calls `writeMemory`).
    - **Saving:** a sticky bar with "Save changes" and "Discard" appears while the profile or soul differs from the server. Save sends only the changed fields to `update`, then shows "Saved".
    - **Unknown bot:** an unknown `botId` shows `notFound` and a link to `/bots`.
  - `BotMenu({ bot }: { bot: Bot })`:
    - "New chat" calls `openBotChat(bot, { fresh: true })`.
    - "Settings" navigates to `/bots/$botId`.
    - "Share" opens `ShareBotDialog`.
    - "Duplicate" calls `readHome`, then `create(duplicateDraft(bot, soul, t("shell.bots.copyName", { name })))`.
    - "Delete" opens an alert dialog with `deleteTitle` and `deleteBody` (`path` = `bot.homePath`), then `remove`, then navigates to `/bots` when on that bot's page or chat.
  - The route `createFileRoute("/_chat/bots/$botId")` renders `BotSettingsScreen`.

- [ ] **Step 1: Write the failing browser tests:**

Saving:

- `editing the soul shows the save bar and the new-chats note`.
- `Save sends only the soul`: `api.bots.update` is called with exactly `{ botId, soul: "New soul" }`.
- `memory saves on its own`: `api.bots.writeMemory` is called with the edited text.

Menu:

- `Delete asks, then deletes and leaves`: the alert shows the path, and confirming calls `api.bots.delete({ botId })` and navigates to `/bots`.
- `Duplicate creates "Scout copy"`.

Unknown bot:

- `unknown bot shows that it was deleted`.

- [ ] **Step 2: Run** `bun run --cwd apps/web test:browser src/components/bots/BotSettingsScreen.browser.tsx`. Expected: FAIL.

- [ ] **Step 3: Implement the screen, the menu, the route and the menu attachments.**

- [ ] **Step 4: Run** the tests and `bunx turbo run typecheck --filter=@djl/web-app`. Expected: PASS and green.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src
git commit -m "feat(bots): bot settings page with soul, memory, share, duplicate and delete"
```

### Task 15: Whole-feature verification

**Files:** none new, unless a check fails. A fix belongs to the task that owns the code.

- [ ] **Step 1: Run the CI-equivalent checks:**
  - `bun run lint`
  - `bunx turbo run typecheck --filter=@djl/contracts --filter=@djl/cli --filter=@djl/web-app`
  - `cd packages/contracts && bunx vitest run src/bots.test.ts`
  - `cd apps/server && bunx vitest run src/bots src/persistence/Layers/BotRepository.test.ts`
  - `bun run --cwd apps/web test src/bots src/i18n src/components/Sidebar.logic.test.ts`
  - `bun run --cwd apps/web test:browser src/components/bots src/components/chat/ChatEmptyStateHero.browser.tsx`

  Expected: all green, with zero failures, read from the output.

- [ ] **Step 2: Drive the real app.** Start the desktop app in dev mode (`bun run dev:desktop`), with a separate user-data dir if another DJL is open. Then check each of the following:
  1. **Create:** Bots → New bot → Researcher → Create. The chat opens with the 🔭 persona and three "Try asking" chips.
  2. **Home folder:** `<stateDir>/bots/<id>/` holds `SOUL.md`, `MEMORY.md`, `outputs/`, and identical `AGENTS.md` and `CLAUDE.md` listing the `djl-research` `SKILL.md` path.
  3. **Persona:** ask "Who are you and what are your rules?". The answer reflects the soul. Repeat on a Codex bot.
  4. **Model change:** in settings, change the AI and Thinking, then start a new chat. The composer shows that model and effort.
  5. **Soul change:** change the soul, start a new chat and ask again. The new soul applies, and the old chat is unchanged.
  6. **Computer helper:** create one. Its chat starts with computer control on, while a normal chat still follows the global setting.
  7. **Share and import:** share Researcher → Save file. Then Bots → Import → that file. The review shows the banner, and the new bot works.
  8. **Delete:** delete the imported bot. Its chats disappear from the sidebar, and its folder remains.
  9. **No leaks:** no bot chat appears in the regular Chats or Projects lists at any point.
  10. **Chinese:** switch the UI to 简体中文. Every Bots screen is in Chinese, and a Chinese-named bot shares as `<名字>.djlbot.md`.

- [ ] **Step 3: Report evidence.** Report the commands and their pass counts, plus screenshots of the Bots page, a bot chat and the settings page. Do not claim anything you did not observe.
