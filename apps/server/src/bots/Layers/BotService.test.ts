import * as NodeServices from "@effect/platform-node/NodeServices";
import {
  BOT_ATTENTION_ACTIVITY_KIND,
  BOT_CATALOG_URL,
  BotApprovalId,
  type BotCreateInput,
  BotId,
  GroupId,
  GroupMemberId,
  type OrchestrationCommand,
  ProjectId,
  ServerId,
  ThreadId,
} from "@djl/contracts";
import { Effect, Layer, Option } from "effect";
import * as fs from "node:fs";
import * as os from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { execFileSync } from "node:child_process";

import { AutomationServiceLive } from "../../automation/Layers/AutomationService";
import { AutomationService } from "../../automation/Services/AutomationService";
import { ServerConfig } from "../../config";
import { GitCore } from "../../git/Services/GitCore";
import { TextGeneration } from "../../git/Services/TextGeneration";
import { OrchestrationEngineService } from "../../orchestration/Services/OrchestrationEngine";
import { ProjectionSnapshotQuery } from "../../orchestration/Services/ProjectionSnapshotQuery";
import { AutomationRepositoryLive } from "../../persistence/Layers/AutomationRepository.ts";
import { ProjectionTurnRepositoryLive } from "../../persistence/Layers/ProjectionTurns.ts";
import { BotRepositoryLive } from "../../persistence/Layers/BotRepository.ts";
import { GroupRepositoryLive } from "../../persistence/Layers/GroupRepository.ts";
import { ServerRepositoryLive } from "../../persistence/Layers/ServerRepository.ts";
import { SqlitePersistenceMemory } from "../../persistence/Layers/Sqlite.ts";
import { runMigrations } from "../../persistence/Migrations.ts";
import { BotRepository } from "../../persistence/Services/BotRepository.ts";
import { GroupRepository } from "../../persistence/Services/GroupRepository.ts";
import { ServerRepository } from "../../persistence/Services/ServerRepository.ts";
import { ServerSettingsService } from "../../serverSettings";
import { BotService } from "../Services/BotService";
import { requestBotApproval } from "../botApprovalRequester";
import { makeBotServiceLive } from "./BotService";

const dispatched: OrchestrationCommand[] = [];
let readModelThreads: Array<{
  id: ThreadId;
  projectId: ProjectId;
  deletedAt: string | null;
  runtimeMode?: string;
  interactionMode?: string;
}> = [];
let baseDir: string;
const fetchCalls: Array<{ url: string; init: RequestInit }> = [];
let fetchBody = "";
let fetchStream: ReadableStream<Uint8Array> | null = null;
let streamCancelled = false;
let fetchStatus = 200;
let fetchError: Error | null = null;

beforeEach(() => {
  baseDir = fs.mkdtempSync(join(os.tmpdir(), "djl-bot-service-"));
});

afterEach(() => {
  dispatched.length = 0;
  readModelThreads = [];
  threadShells.clear();
  fetchCalls.length = 0;
  lookupAddresses = ["93.184.216.34"];
  fetchStream = null;
  fetchBody = "";
  fetchStatus = 200;
  fetchError = null;
  fs.rmSync(baseDir, { recursive: true, force: true });
});

let rejectProjectDeleteOnce = false;
const fakeEngine = {
  dispatch: (command: OrchestrationCommand) =>
    Effect.suspend(() => {
      dispatched.push(command);
      if (command.type === "project.delete" && rejectProjectDeleteOnce) {
        rejectProjectDeleteOnce = false;
        return Effect.fail(new Error("rejected"));
      }
      return Effect.succeed({ sequence: dispatched.length });
    }),
  getReadModel: () => Effect.sync(() => ({ threads: readModelThreads, projects: [] })),
} as unknown as typeof OrchestrationEngineService.Service;

// The real routines service runs against the bot projects this file's engine has created.
const projectShells = () => {
  const deleted = new Set(
    dispatched.flatMap((command) => (command.type === "project.delete" ? [command.projectId] : [])),
  );
  return dispatched.flatMap((command) =>
    command.type === "project.create" && !deleted.has(command.projectId)
      ? [
          {
            id: command.projectId,
            kind: command.kind ?? "project",
            title: command.title,
            workspaceRoot: command.workspaceRoot,
            defaultModelSelection: command.defaultModelSelection ?? null,
            scripts: [],
            isPinned: false,
            createdAt: command.createdAt,
            updatedAt: command.createdAt,
          },
        ]
      : [],
  );
};
// Chats a heartbeat routine may continue; deleting one leaves the routine pointing at nothing.
const threadShells = new Map<string, { id: ThreadId; projectId: ProjectId }>();
const fakeSnapshotQuery = {
  getThreadShellById: (threadId: string) =>
    Effect.sync(() => Option.fromNullishOr(threadShells.get(threadId))),
  getShellSnapshot: () =>
    Effect.sync(() => ({
      snapshotSequence: 0,
      projects: projectShells(),
      threads: [],
      updatedAt: new Date().toISOString(),
    })),
} as unknown as typeof ProjectionSnapshotQuery.Service;

const fakeFetch = async (url: string, init: RequestInit) => {
  fetchCalls.push({ url, init });
  if (fetchError) throw fetchError;
  return new Response(fetchStream ?? fetchBody, { status: fetchStatus });
};

let lookupAddresses: string[] = ["93.184.216.34"];
const fakeLookup = async (_host: string) => lookupAddresses;

const makeLayer = () =>
  makeBotServiceLive({ fetch: fakeFetch, lookup: fakeLookup }).pipe(
    Layer.provideMerge(BotRepositoryLive),
    Layer.provideMerge(GroupRepositoryLive),
    Layer.provideMerge(ServerRepositoryLive),
    Layer.provideMerge(AutomationServiceLive),
    Layer.provideMerge(AutomationRepositoryLive),
    Layer.provideMerge(ProjectionTurnRepositoryLive),
    Layer.provideMerge(Layer.succeed(ProjectionSnapshotQuery, fakeSnapshotQuery)),
    Layer.provideMerge(Layer.succeed(TextGeneration, {} as typeof TextGeneration.Service)),
    Layer.provideMerge(Layer.succeed(GitCore, {} as typeof GitCore.Service)),
    Layer.provideMerge(ServerSettingsService.layerTest()),
    Layer.provideMerge(Layer.succeed(OrchestrationEngineService, fakeEngine)),
    Layer.provideMerge(SqlitePersistenceMemory),
    Layer.provide(ServerConfig.layerTest(process.cwd(), baseDir)),
    Layer.provide(NodeServices.layer),
  );

const run = <A>(
  effect: Effect.Effect<
    A,
    unknown,
    BotService | BotRepository | ServerRepository | GroupRepository | AutomationService
  >,
) =>
  Effect.gen(function* () {
    yield* runMigrations();
    return yield* effect;
  }).pipe(Effect.provide(makeLayer()), Effect.scoped, Effect.runPromise);

const valid: BotCreateInput = {
  name: "Scout",
  description: "Finds and checks facts, with sources.",
  avatar: { emoji: "🔭", color: "#2563EB", image: null },
  soul: "## What I do\nResearch.",
  modelSelection: { provider: "codex", model: "gpt-5.5" },
  computerUse: false,
  skills: [],
  starters: ["What changed in AI this week?"],
};

const claudeHigh = {
  provider: "claudeAgent" as const,
  model: "claude-opus-5-5",
  options: { effort: "high" as const },
};

const catalogEntry = (id: string, overrides: Record<string, unknown> = {}) => ({
  id,
  name: `Bot ${id}`,
  description: "Helps.",
  emoji: "🔭",
  color: "#2563EB",
  category: "Research",
  author: "someone",
  url: `https://github.com/Anthonysu798/djl-bots/blob/main/bots/${id}.djlbot.md`,
  ...overrides,
});

describe("BotService", () => {
  it("create writes the home and a bot project", async () => {
    const { bot, bots } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        return { bot, bots: (yield* service.list()).bots };
      }),
    );
    expect(dispatched[0]).toMatchObject({
      type: "project.create",
      kind: "bot",
      projectId: bot.projectId,
      workspaceRoot: bot.homePath,
      defaultModelSelection: valid.modelSelection,
    });
    expect(bot.homePath.endsWith(join("bots", bot.id))).toBe(true);
    expect(fs.existsSync(join(bot.homePath, "AGENTS.md"))).toBe(true);
    expect(bots).toHaveLength(1);
  });

  it.skipIf(process.platform === "win32")(
    "create makes the home its own git repository so chat checkpoints work",
    async () => {
      const bot = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          return yield* service.create(valid);
        }),
      );
      expect(fs.existsSync(join(bot.homePath, ".git"))).toBe(true);
    },
  );

  it("changing the soul rewrites files without touching the project", async () => {
    const { home, agents } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        yield* service.update({ botId: bot.id, soul: "New soul" });
        const home = yield* service.readHome({ botId: bot.id });
        return { home, agents: fs.readFileSync(join(bot.homePath, "AGENTS.md"), "utf8") };
      }),
    );
    expect(home.soul).toBe("New soul");
    expect(agents).toContain("New soul");
    expect(dispatched.map((command) => command.type)).toEqual(["project.create"]);
  });

  it("changing the AI updates the project default", async () => {
    const updated = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        return yield* service.update({ botId: bot.id, modelSelection: claudeHigh });
      }),
    );
    const updates = dispatched.filter((command) => command.type === "project.meta.update");
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ defaultModelSelection: claudeHigh });
    expect(updated.modelSelection).toEqual(claudeHigh);
  });

  it("create stores permission and voice", async () => {
    const { bot, stored } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create({
          ...valid,
          permission: "ask",
          voice: { autoRead: true, voiceName: "Samantha", rate: 1.5 },
        });
        return { bot, stored: (yield* service.list()).bots[0] };
      }),
    );
    expect(stored).toEqual(bot);
    expect(stored?.permission).toBe("ask");
    expect(stored?.voice).toEqual({ autoRead: true, voiceName: "Samantha", rate: 1.5 });
  });

  it("an imported bot always starts asking, whatever the file suggests", async () => {
    const stored = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        yield* service.create({ ...valid, importedFrom: "helper.djlbot.md", permission: "auto" });
        return (yield* service.list()).bots[0];
      }),
    );
    expect(stored?.importedFrom).toBe("helper.djlbot.md");
    expect(stored?.permission).toBe("ask");
  });

  it("update stores pinned, hidden, permission, appIds, voice and serverId", async () => {
    const changes = {
      pinned: true,
      hidden: true,
      permission: "ask" as const,
      appIds: ["website"],
      voice: { autoRead: true, voiceName: null, rate: 0.75 },
      serverId: ServerId.makeUnsafe("server-lab"),
    };
    const { updated, stored } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        const updated = yield* service.update({ botId: bot.id, ...changes });
        return { updated, stored: (yield* service.list()).bots[0] };
      }),
    );
    expect(updated).toMatchObject(changes);
    expect(stored).toEqual(updated);
  });

  it("update can clear appIds and serverId back to null", async () => {
    const stored = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        yield* service.update({
          botId: bot.id,
          appIds: ["website"],
          serverId: ServerId.makeUnsafe("server-lab"),
        });
        yield* service.update({ botId: bot.id, appIds: null, serverId: null });
        return (yield* service.list()).bots[0];
      }),
    );
    expect(stored?.appIds).toBeNull();
    expect(stored?.serverId).toBeNull();
  });

  it("delete removes every chat, then the project, and keeps the folder", async () => {
    const { bot, bots } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        readModelThreads = [
          { id: ThreadId.makeUnsafe("t1"), projectId: bot.projectId, deletedAt: null },
          { id: ThreadId.makeUnsafe("t2"), projectId: bot.projectId, deletedAt: null },
          {
            id: ThreadId.makeUnsafe("t3"),
            projectId: ProjectId.makeUnsafe("other"),
            deletedAt: null,
          },
          {
            id: ThreadId.makeUnsafe("t4"),
            projectId: bot.projectId,
            deletedAt: "2026-11-30T00:00:00.000Z",
          },
        ];
        yield* service.delete({ botId: bot.id });
        return { bot, bots: (yield* service.list()).bots };
      }),
    );
    expect(dispatched.slice(1).map((command) => command.type)).toEqual([
      "thread.delete",
      "thread.delete",
      "project.delete",
    ]);
    expect(bots).toEqual([]);
    expect(fs.existsSync(join(bot.homePath, "SOUL.md"))).toBe(true);
  });

  it("deleting a bot clears bot_id and the member stays", async () => {
    const members = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const groups = yield* GroupRepository;
        const bot = yield* service.create(valid);
        const other = yield* service.create({ ...valid, name: "Other" });
        const groupId = GroupId.makeUnsafe("g1");
        yield* groups.upsertGroup({
          id: groupId,
          threadId: ThreadId.makeUnsafe("group-thread"),
          projectId: ProjectId.makeUnsafe("group-project"),
          name: "Team",
          folder: baseDir,
          folderIsAuto: true,
          hopLimit: 6,
          skipAllWarning: false,
          pendingHandoffs: [],
          brief: "",
          setupRev: 0,
          defaultRecipient: "last",
          reviewerMemberId: null,
          createdAt: 1,
          updatedAt: 1,
        });
        const member = (id: string, botId: BotId, position: number) => ({
          id: GroupMemberId.makeUnsafe(id),
          groupId,
          provider: "codex" as const,
          handle: id,
          role: null,
          model: "gpt-5.5",
          position,
          muted: false,
          contextUsage: null,
          botId,
        });
        yield* groups.upsertMember(member("Scout", bot.id, 0));
        yield* groups.upsertMember(member("Other", other.id, 1));
        yield* service.delete({ botId: bot.id });
        return (yield* groups.getById(groupId))!.members;
      }),
    );
    expect(members).toHaveLength(2);
    expect(members[0]).toMatchObject({ handle: "Scout", provider: "codex", model: "gpt-5.5" });
    expect(members[0]).not.toHaveProperty("botId");
    // Other bots keep their members.
    expect(members[1]!.botId).toBeDefined();
  });

  const routine = (projectId: ProjectId, overrides: Record<string, unknown> = {}) => ({
    name: "Morning brief",
    projectId,
    prompt: "Summarize the news.",
    schedule: { type: "manual" as const },
    modelSelection: valid.modelSelection,
    worktreeMode: "local" as const,
    acknowledgedRisks: ["local-checkout" as const],
    ...overrides,
  });

  it("deleting a bot archives its routines and their links then answer 404", async () => {
    const { active, archived, token, other } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const automations = yield* AutomationService;
        const bot = yield* service.create(valid);
        const keep = yield* service.create({ ...valid, name: "Keep" });
        const first = yield* automations.create(routine(bot.projectId));
        yield* automations.create(routine(bot.projectId, { name: "Evening" }));
        yield* automations.create(routine(keep.projectId));
        const { token } = yield* automations.enableWebhook({
          id: first.id,
          acknowledgeOutsideInput: true,
        });
        yield* service.delete({ botId: bot.id });
        return {
          active: (yield* automations.list({ projectId: bot.projectId })).definitions,
          archived: (yield* automations.list({ projectId: bot.projectId, includeArchived: true }))
            .definitions,
          token: yield* automations.resolveWebhookToken(token),
          other: (yield* automations.list({ projectId: keep.projectId })).definitions.map(
            (definition) => definition.id,
          ),
        };
      }),
    );
    expect(active).toEqual([]);
    expect(archived).toHaveLength(2);
    expect(archived.every((definition) => definition.archivedAt !== null)).toBe(true);
    // The route answers 404 for a token that resolves to nothing.
    expect(token._tag).toBe("None");
    expect(other).toHaveLength(1);
  });

  it("a bot's 21st routine is refused", async () => {
    const { error, count } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const automations = yield* AutomationService;
        const bot = yield* service.create(valid);
        for (let index = 0; index < 20; index += 1) {
          yield* automations.create(routine(bot.projectId, { name: `Routine ${index}` }));
        }
        const error = yield* Effect.flip(automations.create(routine(bot.projectId)));
        const first = (yield* automations.list({ projectId: bot.projectId })).definitions[0]!;
        yield* automations.delete({ id: first.id });
        yield* automations.create(routine(bot.projectId));
        return {
          error,
          count: (yield* automations.list({ projectId: bot.projectId })).definitions.length,
        };
      }),
    );
    expect(error.message).toBe("This bot has 20 routines. Delete one to add another.");
    expect(count).toBe(20);
  });

  it("switching to ask before acting makes its routines ask too, and auto leaves them asking", async () => {
    const { afterAsk, afterAuto } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const automations = yield* AutomationService;
        const bot = yield* service.create(valid);
        const full = yield* automations.create(
          routine(bot.projectId, {
            runtimeMode: "full-access",
            acknowledgedRisks: ["local-checkout", "full-access"],
          }),
        );
        const modes = () =>
          automations
            .list({ projectId: bot.projectId })
            .pipe(
              Effect.map((listed) =>
                listed.definitions.filter((d) => d.id === full.id).map((d) => d.runtimeMode),
              ),
            );
        yield* service.update({ botId: bot.id, permission: "ask" });
        const afterAsk = yield* modes();
        yield* service.update({ botId: bot.id, permission: "auto" });
        return { afterAsk, afterAuto: yield* modes() };
      }),
    );
    expect(afterAsk).toEqual(["approval-required"]);
    expect(afterAuto).toEqual(["approval-required"]);
  });

  it("a routine that no longer validates never blocks switching to ask", async () => {
    const { bot, modes } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const automations = yield* AutomationService;
        const bot = yield* service.create(valid);
        const target = ThreadId.makeUnsafe("bot-chat");
        threadShells.set(target, { id: target, projectId: bot.projectId });
        const heartbeat = yield* automations.create(
          routine(bot.projectId, {
            mode: "heartbeat",
            targetThreadId: target,
            runtimeMode: "full-access",
            acknowledgedRisks: ["local-checkout", "full-access"],
          }),
        );
        // Its chat was deleted: a full update of this routine now fails validation.
        threadShells.delete(target);
        const updated = yield* service.update({ botId: bot.id, permission: "ask" });
        const listed = yield* automations.list({ projectId: bot.projectId });
        return {
          bot: updated,
          modes: listed.definitions.filter((d) => d.id === heartbeat.id).map((d) => d.runtimeMode),
        };
      }),
    );
    expect(bot.permission).toBe("ask");
    expect(modes).toEqual(["approval-required"]);
  });

  it("two updates at once both persist", async () => {
    const stored = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        yield* Effect.all(
          [
            service.update({ botId: bot.id, permission: "ask" }),
            service.update({
              botId: bot.id,
              voice: { autoRead: true, voiceName: null, rate: 1.25 },
            }),
          ],
          { concurrency: "unbounded" },
        );
        return (yield* service.list()).bots[0];
      }),
    );
    expect(stored?.permission).toBe("ask");
    expect(stored?.voice).toEqual({ autoRead: true, voiceName: null, rate: 1.25 });
  });

  it("create keeps the app access and server it is given", async () => {
    const stored = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        yield* service.create({
          ...valid,
          appIds: ["website"],
          serverId: ServerId.makeUnsafe("server-lab"),
        });
        return (yield* service.list()).bots[0];
      }),
    );
    expect(stored?.appIds).toEqual(["website"]);
    expect(stored?.serverId).toBe("server-lab");
  });

  it("an imported bot never takes app access or a server from its file", async () => {
    const stored = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        yield* service.create({
          ...valid,
          importedFrom: "helper.djlbot.md",
          appIds: ["website"],
          serverId: ServerId.makeUnsafe("server-lab"),
        });
        return (yield* service.list()).bots[0];
      }),
    );
    expect(stored?.appIds).toBeNull();
    expect(stored?.serverId).toBeNull();
  });

  it("unknown bot fails with not-found", async () => {
    const error = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        return yield* Effect.flip(service.readHome({ botId: BotId.makeUnsafe("missing") }));
      }),
    );
    expect(error.reason).toBe("not-found");
  });

  it("writeMemory then readHome returns it", async () => {
    const home = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        yield* service.writeMemory({ botId: bot.id, memory: "2026-11-30: likes tea\n" });
        return yield* service.readHome({ botId: bot.id });
      }),
    );
    expect(home.memory).toBe("2026-11-30: likes tea\n");
  });

  it("export reports soul-relative lines and flags keys outside the soul separately", async () => {
    const exported = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create({
          ...valid,
          description: "Key sk-ant-api03-AAAAAAAAAAAAAAAAAAAAAAAA",
          soul: "line one\nsk-ant-api03-BBBBBBBBBBBBBBBBBBBBBBBB",
        });
        return yield* service.exportBot({ botId: bot.id });
      }),
    );
    expect(exported.secretFindings).toEqual([
      { line: 2, kind: "api-key", field: "soul" },
      { line: 1, kind: "api-key", field: "profile" },
    ]);
  });

  it("a retried delete after a rejected one uses a new command id", async () => {
    const ids = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        rejectProjectDeleteOnce = true;
        yield* Effect.flip(service.delete({ botId: bot.id }));
        yield* service.delete({ botId: bot.id });
        return dispatched
          .filter((command) => command.type === "project.delete")
          .map((command) => command.commandId);
      }),
    );
    expect(ids).toHaveLength(2);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it("a mascot clears the photo, and a new photo or emoji clears the mascot", async () => {
    const photo = "data:image/jpeg;base64,AAAA";
    const steps = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const created = yield* service.create({
          ...valid,
          avatar: { ...valid.avatar, image: photo, mascot: "fox" },
        });
        const id = created.id;
        // An older app sends the avatar without `mascot`: a color change keeps it.
        const recolored = yield* service.update({
          botId: id,
          avatar: { emoji: "🔭", color: "#D97706", image: null },
        });
        const newEmoji = yield* service.update({
          botId: id,
          avatar: { ...recolored.avatar, emoji: "🦉" },
        });
        const owl = yield* service.update({
          botId: id,
          avatar: { ...newEmoji.avatar, mascot: "owl", image: photo },
        });
        const uploaded = yield* service.update({
          botId: id,
          avatar: { ...owl.avatar, image: photo },
        });
        const stored = (yield* service.list()).bots[0];
        return { created, recolored, newEmoji, owl, uploaded, stored };
      }),
    );
    expect(steps.created.avatar).toEqual({
      emoji: "🔭",
      color: "#2563EB",
      image: null,
      mascot: "fox",
    });
    expect(steps.recolored.avatar).toEqual({
      emoji: "🔭",
      color: "#D97706",
      image: null,
      mascot: "fox",
    });
    expect(steps.newEmoji.avatar.mascot).toBeNull();
    expect(steps.owl.avatar).toMatchObject({ image: null, mascot: "owl" });
    expect(steps.uploaded.avatar).toMatchObject({ image: photo, mascot: null });
    expect(steps.stored?.avatar).toEqual(steps.uploaded.avatar);
  });

  it("export shares the mascot id, never the photo", async () => {
    const exported = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create({
          ...valid,
          avatar: { ...valid.avatar, mascot: "otter" },
        });
        return yield* service.exportBot({ botId: bot.id });
      }),
    );
    expect(exported.text).toContain("mascot: otter\n");
    expect(exported.text).not.toContain("data:image");
  });

  it("export flags a key in the soul", async () => {
    const exported = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create({
          ...valid,
          avatar: { ...valid.avatar, image: "data:image/jpeg;base64,AAAA" },
          soul: "x\nsk-ant-api03-AAAAAAAAAAAAAAAAAAAAAAAA",
        });
        return yield* service.exportBot({ botId: bot.id });
      }),
    );
    expect(exported.fileName).toBe("scout.djlbot.md");
    expect(exported.secretFindings).toHaveLength(1);
    expect(exported.text).not.toContain("data:image");
  });

  it("previewImport from text", async () => {
    const result = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        const { text } = yield* service.exportBot({ botId: bot.id });
        return yield* service.previewImport({ kind: "text", text });
      }),
    );
    expect(result.ok && result.package.name).toBe("Scout");
    expect(result.ok && result.source).toBe("pasted text");
  });

  it("previewImport from a GitHub link uses the raw URL", async () => {
    const result = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        fetchBody = (yield* service.exportBot({ botId: bot.id })).text;
        return yield* service.previewImport({
          kind: "url",
          url: "https://github.com/acme/bots/blob/main/scout.djlbot.md",
        });
      }),
    );
    expect(fetchCalls).toHaveLength(1);
    expect(fetchCalls[0]?.url).toBe(
      "https://raw.githubusercontent.com/acme/bots/main/scout.djlbot.md",
    );
    expect(fetchCalls[0]?.init.redirect).toBe("error");
    expect(result.ok).toBe(true);
  });

  it("previewImport refuses http and oversized bodies", async () => {
    const [insecure, large] = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const insecure = yield* service.previewImport({ kind: "url", url: "http://x" });
        fetchBody = "a".repeat(300_000);
        const large = yield* service.previewImport({
          kind: "url",
          url: "https://example.com/a.md",
        });
        return [insecure, large] as const;
      }),
    );
    expect(insecure).toMatchObject({ ok: false, reason: "fetch-failed" });
    expect(large).toMatchObject({ ok: false, reason: "too-large" });
  });

  it("previewImport reports a newer file", async () => {
    const result = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        return yield* service.previewImport({
          kind: "text",
          text: "---\ndjl-bot: 2\nname: Scout\n---\nsoul\n",
        });
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: "newer-version" });
  });
  it("previewImport refuses links that lead to this computer or the local network", async () => {
    const results = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const literal = yield* service.previewImport({
          kind: "url",
          url: "https://127.0.0.1/a.md",
        });
        lookupAddresses = ["192.168.1.10"];
        const lan = yield* service.previewImport({ kind: "url", url: "https://router.home/a.md" });
        lookupAddresses = ["fd00::1"];
        const ula = yield* service.previewImport({ kind: "url", url: "https://box.local/a.md" });
        return [literal, lan, ula];
      }),
    );
    for (const result of results)
      expect(result).toMatchObject({ ok: false, reason: "fetch-failed" });
    expect(fetchCalls).toHaveLength(0);
  });

  it("previewImport stops reading an endless body at the cap", async () => {
    streamCancelled = false;
    const chunk = new Uint8Array(64 * 1024).fill(97);
    fetchStream = new ReadableStream<Uint8Array>({
      pull: (controller) => controller.enqueue(chunk),
      cancel: () => {
        streamCancelled = true;
      },
    });
    const result = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        return yield* service.previewImport({ kind: "url", url: "https://example.com/a.md" });
      }),
    );
    expect(result).toMatchObject({ ok: false, reason: "too-large" });
    expect(streamCancelled).toBe(true);
  });

  it("previewImport does not echo server errors", async () => {
    const result = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        return yield* service.previewImport({ kind: "url", url: "http://x" });
      }),
    );
    expect(result.ok === false && result.detail).not.toContain("http://x");
  });

  it("create refuses the 51st bot", async () => {
    const error = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const repository = yield* BotRepository;
        const first = yield* service.create(valid);
        for (let index = 1; index < 50; index++) {
          yield* repository.upsert({ ...first, id: BotId.makeUnsafe(`bot-${index}`) });
        }
        return yield* Effect.flip(service.create(valid));
      }),
    );
    expect(error.reason).toBe("limit");
    expect(error.message).toContain("You can have up to 50 bots");
    expect(dispatched.filter((command) => command.type === "project.create")).toHaveLength(1);
  });

  it("update writes the server's name into the instructions and removes it when cleared", async () => {
    const { withServer, cleared } = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const servers = yield* ServerRepository;
        const server = yield* servers.create({
          id: ServerId.makeUnsafe("server-lab"),
          input: {
            name: "Lab box",
            host: "10.0.0.5",
            port: 22,
            username: "ops",
            auth: { type: "agent" },
            tags: [],
            permissionTier: "read-only",
            notes: "",
            source: "manual",
          },
          now: Date.now(),
        });
        const bot = yield* service.create(valid);
        const read = (name: string) => fs.readFileSync(join(bot.homePath, name), "utf8");
        yield* service.update({ botId: bot.id, serverId: server.id });
        const withServer = { agents: read("AGENTS.md"), claude: read("CLAUDE.md") };
        yield* service.update({ botId: bot.id, serverId: null });
        return { withServer, cleared: read("AGENTS.md") };
      }),
    );
    expect(withServer.agents).toContain("## Your computer");
    expect(withServer.agents).toContain('djl-ssh "Lab box" df -h');
    expect(withServer.agents).not.toContain("10.0.0.5");
    expect(withServer.claude).toBe(withServer.agents);
    expect(cleared).not.toContain("## Your computer");
  });

  describe("business profile", () => {
    const read = (bot: { homePath: string }, name: string) =>
      fs.readFileSync(join(bot.homePath, name), "utf8");

    it("saving it rewrites every bot's instructions and keeps each soul", async () => {
      const { scout, writer, saved, profile } = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const scout = yield* service.create(valid);
          const writer = yield* service.create({ ...valid, name: "Writer", soul: "I write." });
          const saved = yield* service.setProfile({
            site: "https://mugs.example",
            customers: "Cafés in Toronto",
            tone: "",
          });
          return { scout, writer, saved, profile: yield* service.getProfile() };
        }),
      );
      // Empty fields are left out.
      expect(saved).toEqual({ site: "https://mugs.example", customers: "Cafés in Toronto" });
      expect(profile).toEqual(saved);
      for (const bot of [scout, writer]) {
        expect(read(bot, "AGENTS.md")).toContain("## Your owner's business");
        expect(read(bot, "AGENTS.md")).toContain("- Customers: Cafés in Toronto");
        expect(read(bot, "CLAUDE.md")).toBe(read(bot, "AGENTS.md"));
      }
      expect(read(scout, "SOUL.md")).toBe("## What I do\nResearch.\n");
      expect(read(writer, "AGENTS.md")).toContain("I write.");
      expect(read(writer, "AGENTS.md")).not.toContain("tone");
    });

    it("a bot folder that can't be written doesn't stop the others, and the save says so", async () => {
      const { error, other, profile } = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const broken = yield* service.create(valid);
          const other = yield* service.create({ ...valid, name: "Writer" });
          fs.rmSync(broken.homePath, { recursive: true, force: true });
          fs.writeFileSync(broken.homePath, "not a folder");
          const error = yield* Effect.flip(service.setProfile({ site: "https://mugs.example" }));
          return { error, other, profile: yield* service.getProfile() };
        }),
      );
      expect(error.message).toBe(
        "Saved, but 1 of your bots couldn't be updated. Save again to retry.",
      );
      expect(read(other, "AGENTS.md")).toContain("- Website: https://mugs.example");
      expect(profile).toEqual({ site: "https://mugs.example" });
    });

    it("a bot created or changed later gets it, and an emptied profile leaves it out", async () => {
      const { created, updated, cleared } = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          yield* service.setProfile({ site: "https://mugs.example" });
          const bot = yield* service.create(valid);
          const created = read(bot, "AGENTS.md");
          yield* service.update({ botId: bot.id, soul: "New soul" });
          const updated = read(bot, "AGENTS.md");
          yield* service.setProfile({ site: "  " });
          return { created, updated, cleared: read(bot, "AGENTS.md") };
        }),
      );
      expect(created).toContain("- Website: https://mugs.example");
      expect(updated).toContain("- Website: https://mugs.example");
      expect(updated).toContain("New soul");
      expect(cleared).not.toContain("## Your owner's business");
      expect(cleared).toContain("New soul");
    });
  });

  it.skipIf(process.platform === "win32")(
    "memoryHistory and restoreMemory use the bot's private history repository",
    async () => {
      const { history, restored, after } = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const bot = yield* service.create(valid);
          yield* service.writeMemory({ botId: bot.id, memory: "first\n" });
          yield* service.writeMemory({ botId: bot.id, memory: "second\n" });
          const history = yield* service.memoryHistory({ botId: bot.id });
          const restored = yield* service.restoreMemory({
            botId: bot.id,
            ref: history.entries[1]!.ref,
          });
          const after = yield* service.memoryHistory({ botId: bot.id });
          return { history, restored, after };
        }),
      );
      expect(history.entries).toHaveLength(3);
      expect(restored.memory).toBe("first\n");
      expect(after.entries).toHaveLength(4);
    },
  );

  it("restoreMemory of an unknown version fails with io", async () => {
    const error = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        return yield* Effect.flip(service.restoreMemory({ botId: bot.id, ref: "0000000" }));
      }),
    );
    expect(error.reason).toBe("io");
  });

  it("listOutputs lists the outputs folder", async () => {
    const result = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create(valid);
        fs.writeFileSync(join(bot.homePath, "outputs", "report.md"), "# Report\n");
        return yield* service.listOutputs({ botId: bot.id });
      }),
    );
    expect(result.files.map((file) => file.relativePath)).toEqual(["report.md"]);
  });

  it("export shares permission and voice rate, never app ids, server or voice name", async () => {
    const exported = await run(
      Effect.gen(function* () {
        const service = yield* BotService;
        const bot = yield* service.create({
          ...valid,
          permission: "ask",
          voice: { autoRead: true, voiceName: "Samantha", rate: 1.25 },
        });
        yield* service.update({
          botId: bot.id,
          appIds: ["website"],
          serverId: ServerId.makeUnsafe("server-lab"),
        });
        return yield* service.exportBot({ botId: bot.id });
      }),
    );
    expect(exported.text).toContain("permission: ask\n");
    expect(exported.text).toContain("voice-rate: 1.25\n");
    expect(exported.text).not.toMatch(/Samantha|website|server-lab|autoRead|auto-read/);
  });

  it.skipIf(process.platform === "win32")(
    "deleting a bot leaves no stray repository writes in the home",
    async () => {
      const bot = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const bot = yield* service.create(valid);
          yield* service.writeMemory({ botId: bot.id, memory: "first\n" });
          yield* service.writeMemory({ botId: bot.id, memory: "second\n" });
          const { entries } = yield* service.memoryHistory({ botId: bot.id });
          yield* service.restoreMemory({ botId: bot.id, ref: entries[1]!.ref });
          yield* service.delete({ botId: bot.id });
          return bot;
        }),
      );
      const homeGit = (...args: string[]) =>
        execFileSync("git", args, { cwd: bot.homePath, encoding: "utf8", stdio: "pipe" }).trim();
      expect(() => homeGit("rev-parse", "--verify", "HEAD")).toThrow();
      expect(homeGit("count-objects")).toMatch(/^0 objects/);
      expect(homeGit("ls-files")).toBe("");
      // The private history stays after delete, as the home folder does.
      const stateDir = join(bot.homePath, "..", "..");
      expect(fs.existsSync(join(stateDir, "bot-memory", `${bot.id}.git`, "HEAD"))).toBe(true);
    },
  );

  describe("fetchCatalog", () => {
    const fetchCatalog = () =>
      run(
        Effect.gen(function* () {
          const service = yield* BotService;
          return yield* service.fetchCatalog();
        }),
      );
    const catalogFailure = () =>
      run(
        Effect.gen(function* () {
          const service = yield* BotService;
          return yield* Effect.flip(service.fetchCatalog());
        }),
      );

    it("reads the catalog constant through the guarded fetch", async () => {
      fetchBody = JSON.stringify({ version: 1, bots: [catalogEntry("scout")] });
      const catalog = await fetchCatalog();
      expect(catalog).toEqual({ version: 1, bots: [catalogEntry("scout")] });
      expect(fetchCalls).toHaveLength(1);
      expect(fetchCalls[0]?.url).toBe(BOT_CATALOG_URL);
      expect(fetchCalls[0]?.init.redirect).toBe("error");
    });

    it("catalog decode drops entries without https url", async () => {
      fetchBody = JSON.stringify({
        version: 1,
        bots: [
          catalogEntry("plain", { url: "http://example.com/a.djlbot.md" }),
          catalogEntry("script", { url: "javascript:alert(1)" }),
          catalogEntry("good"),
        ],
      });
      const catalog = await fetchCatalog();
      expect(catalog.bots.map((bot) => bot.id)).toEqual(["good"]);
    });

    it("drops invalid entries one by one and keeps the rest", async () => {
      fetchBody = JSON.stringify({
        version: 1,
        bots: [
          catalogEntry("a"),
          catalogEntry("bad-color", { color: "red" }),
          catalogEntry("two-lines", { name: "Line\nbreak" }),
          catalogEntry("long", { description: "x".repeat(201) }),
          "not an object",
          null,
          catalogEntry("missing", { author: undefined }),
          catalogEntry("a", { name: "Duplicate id" }),
          catalogEntry("b"),
        ],
      });
      const catalog = await fetchCatalog();
      expect(catalog.bots.map((bot) => `${bot.id}:${bot.name}`)).toEqual(["a:Bot a", "b:Bot b"]);
    });

    it("keeps at most 500 entries", async () => {
      fetchBody = JSON.stringify({
        version: 1,
        bots: Array.from({ length: 600 }, (_, index) => ({
          id: `b${index}`,
          name: "B",
          description: "",
          emoji: "🤖",
          color: "#000000",
          category: "C",
          author: "A",
          url: "https://e.co/a",
        })),
      });
      expect((await fetchCatalog()).bots).toHaveLength(500);
    });

    it("unreachable catalog yields the gallery-unreachable state", async () => {
      fetchStatus = 404;
      fetchBody = "404: Not Found";
      expect(await catalogFailure()).toMatchObject({ reason: "unreachable" });
      fetchStatus = 200;
      fetchError = new TypeError("fetch failed");
      expect(await catalogFailure()).toMatchObject({ reason: "unreachable" });
    });

    it("refuses an oversize catalog", async () => {
      fetchBody = JSON.stringify({ version: 1, bots: [] }) + " ".repeat(262_145);
      expect(await catalogFailure()).toMatchObject({ reason: "unreachable" });
    });

    it("refuses a catalog that is not JSON or not version 1", async () => {
      fetchBody = "<html>";
      expect(await catalogFailure()).toMatchObject({ reason: "unreachable" });
      fetchBody = JSON.stringify({ version: 2, bots: [catalogEntry("a")] });
      expect(await catalogFailure()).toMatchObject({ reason: "unreachable" });
      fetchBody = JSON.stringify({ version: 1, bots: "nope" });
      expect(await catalogFailure()).toMatchObject({ reason: "unreachable" });
    });
  });

  describe("approvals", () => {
    const botChat = (projectId: ProjectId, deletedAt: string | null = null) => {
      readModelThreads = [
        {
          id: ThreadId.makeUnsafe("thread-bot"),
          projectId,
          deletedAt,
          runtimeMode: "approval-required",
          interactionMode: "default",
        },
        {
          id: ThreadId.makeUnsafe("thread-plain"),
          projectId: ProjectId.makeUnsafe("project-plain"),
          deletedAt: null,
        },
      ];
    };
    const request = {
      kind: "email" as const,
      title: "Reply to Dana",
      body: "Hi Dana,\n\nThe refund is on its way.",
      recipient: "dana@example.com",
    };
    const turnStarts = () => dispatched.filter((command) => command.type === "thread.turn.start");

    it("a bot's chat asks; any other chat is refused", async () => {
      const { approval, refused, listed } = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const bot = yield* service.create(valid);
          botChat(bot.projectId);
          const approval = yield* service.requestApproval(
            ThreadId.makeUnsafe("thread-bot"),
            request,
          );
          const refused = yield* Effect.flip(
            service.requestApproval(ThreadId.makeUnsafe("thread-plain"), request),
          );
          return { approval, refused, listed: (yield* service.listApprovals()).approvals };
        }),
      );
      expect(approval).toMatchObject({
        ...request,
        threadId: "thread-bot",
        status: "pending",
        resolvedAt: null,
        finalBody: null,
      });
      expect(refused.message).toMatch(/only for a bot's chat/);
      expect(listed).toEqual([approval]);
    });

    it("a new draft adds one attention mark to the bot's chat, for the phone", async () => {
      const approval = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const bot = yield* service.create(valid);
          botChat(bot.projectId);
          return yield* service.requestApproval(ThreadId.makeUnsafe("thread-bot"), request);
        }),
      );
      const marks = dispatched.filter((command) => command.type === "thread.activity.append");
      expect(marks).toHaveLength(1);
      expect(marks[0]).toMatchObject({
        threadId: "thread-bot",
        activity: {
          kind: BOT_ATTENTION_ACTIVITY_KIND,
          turnId: null,
          payload: { reason: "approval", approvalId: approval.id },
        },
      });
      // The mark carries ids only: the push it becomes stays content-free.
      expect(JSON.stringify(marks[0])).not.toContain("refund is on its way");
      expect(JSON.stringify(marks[0])).not.toContain("Dana");
    });

    it("the Work tool reaches the running service", async () => {
      const result = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const bot = yield* service.create(valid);
          botChat(bot.projectId);
          const result = yield* Effect.promise(() =>
            requestBotApproval(ThreadId.makeUnsafe("thread-bot"), request),
          );
          const refused = yield* Effect.promise(() =>
            requestBotApproval(ThreadId.makeUnsafe("thread-plain"), request).then(
              () => null,
              (error: unknown) => (error instanceof Error ? error.message : String(error)),
            ),
          );
          return { result, refused, listed: (yield* service.listApprovals()).approvals };
        }),
      );
      expect(result.listed.map((approval) => approval.id)).toEqual([result.result.id]);
      // The bot reads the service's own sentence, not a wrapped failure.
      expect(result.refused).toBe(
        "Approvals are only for a bot's chat. Ask the person here in the chat instead.",
      );
    });

    it("approving posts the final text into the bot's chat once, and starts a turn", async () => {
      const { resolved, again, listed } = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const bot = yield* service.create(valid);
          botChat(bot.projectId);
          const { id } = yield* service.requestApproval(ThreadId.makeUnsafe("thread-bot"), request);
          const resolved = yield* service.resolveApproval({
            id,
            action: "approve",
            body: "Hi Dana,\n\nYour refund went out today.",
          });
          const again = yield* Effect.flip(service.resolveApproval({ id, action: "approve" }));
          return { resolved, again, listed: (yield* service.listApprovals()).approvals };
        }),
      );
      expect(resolved).toMatchObject({
        status: "approved",
        finalBody: "Hi Dana,\n\nYour refund went out today.",
      });
      expect(resolved.resolvedAt).not.toBeNull();
      expect(turnStarts()).toHaveLength(1);
      expect(turnStarts()[0]).toMatchObject({
        threadId: "thread-bot",
        runtimeMode: "approval-required",
        interactionMode: "default",
        message: {
          role: "user",
          text: [
            "Approved: Reply to Dana. Go ahead and send it now, exactly as below.",
            "To: dana@example.com",
            "",
            "Hi Dana,",
            "",
            "Your refund went out today.",
          ].join("\n"),
        },
      });
      expect(again.message).toMatch(/already approved/);
      expect(listed).toEqual([resolved]);
    });

    it("skipping tells the bot not to send it", async () => {
      const resolved = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const bot = yield* service.create(valid);
          botChat(bot.projectId);
          const { id } = yield* service.requestApproval(ThreadId.makeUnsafe("thread-bot"), request);
          return yield* service.resolveApproval({ id, action: "skip" });
        }),
      );
      expect(resolved).toMatchObject({ status: "skipped", finalBody: null });
      expect(turnStarts()).toHaveLength(1);
      expect(turnStarts()[0]).toMatchObject({
        message: { text: "Skip Reply to Dana — don't send it." },
      });
    });

    it("approving in a deleted chat fails and keeps it pending; skipping still works", async () => {
      const { failure, pending, skipped } = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          const bot = yield* service.create(valid);
          botChat(bot.projectId);
          const { id } = yield* service.requestApproval(ThreadId.makeUnsafe("thread-bot"), request);
          botChat(bot.projectId, "2026-12-02T12:00:00.000Z");
          const failure = yield* Effect.flip(service.resolveApproval({ id, action: "approve" }));
          const pending = (yield* service.listApprovals()).approvals[0];
          const skipped = yield* service.resolveApproval({ id, action: "skip" });
          return { failure, pending, skipped };
        }),
      );
      expect(failure.message).toMatch(/chat was deleted/);
      expect(pending?.status).toBe("pending");
      expect(skipped.status).toBe("skipped");
      expect(turnStarts()).toHaveLength(0);
    });

    it("an unknown approval is not found", async () => {
      const failure = await run(
        Effect.gen(function* () {
          const service = yield* BotService;
          return yield* Effect.flip(
            service.resolveApproval({ id: BotApprovalId.makeUnsafe("nope"), action: "skip" }),
          );
        }),
      );
      expect(failure.reason).toBe("not-found");
    });
  });
});
