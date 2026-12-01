import * as NodeServices from "@effect/platform-node/NodeServices";
import { type Bot, BotId, type ProjectKind, ProjectId, ThreadId } from "@djl/contracts";
import { Effect, Layer } from "effect";
import * as fs from "node:fs";
import * as os from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ServerConfig } from "../config";
import { BotRepositoryLive } from "../persistence/Layers/BotRepository.ts";
import { ProjectionProjectRepositoryLive } from "../persistence/Layers/ProjectionProjects.ts";
import { ProjectionThreadRepositoryLive } from "../persistence/Layers/ProjectionThreads.ts";
import { SqlitePersistenceMemory } from "../persistence/Layers/Sqlite.ts";
import { PersistenceSqlError } from "../persistence/Errors.ts";
import { runMigrations } from "../persistence/Migrations.ts";
import { BotRepository } from "../persistence/Services/BotRepository.ts";
import { ProjectionProjectRepository } from "../persistence/Services/ProjectionProjects.ts";
import { ProjectionThreadRepository } from "../persistence/Services/ProjectionThreads.ts";
import { botHomePath } from "./botHome";
import { BotSessionPolicyLive } from "./Layers/BotSessionPolicy";
import { BotSessionPolicy } from "./Services/BotSessionPolicy";

let baseDir: string;
beforeEach(() => {
  baseDir = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), "djl-bot-policy-")));
});
afterEach(() => {
  fs.rmSync(baseDir, { recursive: true, force: true });
});

const NOW = "2026-12-01T10:00:00.000Z";

const makeBot = (stateDir: string, id: string, appIds: ReadonlyArray<string> | null): Bot => ({
  id: BotId.makeUnsafe(id),
  projectId: ProjectId.makeUnsafe(`project-${id}`),
  homePath: botHomePath(stateDir, BotId.makeUnsafe(id)),
  name: id,
  description: "",
  avatar: { emoji: "🤖", color: "#2563EB", image: null },
  modelSelection: { provider: "claudeAgent", model: "claude-opus-5-5" },
  computerUse: false,
  skills: [],
  starters: [],
  presetId: null,
  importedFrom: null,
  pinned: false,
  hidden: false,
  permission: "auto",
  appIds,
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt: NOW,
  updatedAt: NOW,
});

interface Harness {
  readonly stateDir: string;
  readonly policy: typeof BotSessionPolicy.Service;
  readonly save: (bot: Bot) => Effect.Effect<void, unknown>;
  readonly project: (id: string, kind: ProjectKind) => Effect.Effect<void, unknown>;
  readonly thread: (id: string, projectId: string) => Effect.Effect<ThreadId, unknown>;
}

const repositories = Layer.mergeAll(
  BotRepositoryLive,
  ProjectionProjectRepositoryLive,
  ProjectionThreadRepositoryLive,
);

const run = <A>(body: (harness: Harness) => Effect.Effect<A, unknown>) =>
  Effect.gen(function* () {
    yield* runMigrations();
    const { stateDir } = yield* ServerConfig;
    const bots = yield* BotRepository;
    const projects = yield* ProjectionProjectRepository;
    const threads = yield* ProjectionThreadRepository;
    const policy = yield* BotSessionPolicy;
    const save = (bot: Bot) =>
      Effect.gen(function* () {
        yield* bots.upsert(bot);
        fs.mkdirSync(join(bot.homePath, "outputs"), { recursive: true });
      });
    const project = (id: string, kind: ProjectKind) =>
      projects.upsert({
        projectId: ProjectId.makeUnsafe(id),
        kind,
        title: id,
        workspaceRoot: baseDir,
        defaultModelSelection: null,
        scripts: [],
        isPinned: false,
        createdAt: NOW,
        updatedAt: NOW,
        deletedAt: null,
      });
    const thread = (id: string, projectId: string) =>
      threads
        .upsert({
          threadId: ThreadId.makeUnsafe(id),
          projectId: ProjectId.makeUnsafe(projectId),
          title: id,
          modelSelection: { provider: "claudeAgent", model: "claude-opus-5-5" },
          runtimeMode: "full-access",
          interactionMode: "default",
          envMode: "local",
          branch: null,
          worktreePath: null,
          associatedWorktreePath: null,
          associatedWorktreeBranch: null,
          associatedWorktreeRef: null,
          createBranchFlowCompleted: false,
          lastKnownPr: null,
          latestTurnId: null,
          handoff: null,
          pinnedMessages: null,
          threadMarkers: null,
          notes: null,
          latestUserMessageAt: null,
          pendingApprovalCount: 0,
          pendingUserInputCount: 0,
          hasActionableProposedPlan: 0,
          createdAt: NOW,
          updatedAt: NOW,
          deletedAt: null,
        })
        .pipe(Effect.as(ThreadId.makeUnsafe(id)));
    return yield* body({ stateDir, policy, save, project, thread });
  }).pipe(
    Effect.provide(
      BotSessionPolicyLive.pipe(
        Layer.provideMerge(repositories),
        Layer.provideMerge(SqlitePersistenceMemory),
        Layer.provideMerge(ServerConfig.layerTest(process.cwd(), baseDir)),
        Layer.provide(NodeServices.layer),
      ),
    ),
    Effect.scoped,
    Effect.runPromise,
  );

describe("BotSessionPolicy by working folder", () => {
  it("cwd outside bots dir yields null", async () => {
    const result = await run(({ stateDir, policy, save }) =>
      Effect.gen(function* () {
        yield* save(makeBot(stateDir, "scout", ["linear"]));
        return [
          yield* policy.appIdsForSession({}),
          yield* policy.appIdsForSession({ cwd: baseDir }),
          yield* policy.appIdsForSession({ cwd: join(stateDir, "bots") }),
          yield* policy.appIdsForSession({ cwd: join(baseDir, "elsewhere", "bots", "scout") }),
        ];
      }),
    );
    expect(result).toEqual([null, null, null, null]);
  });

  it("returns the bot's allowlist for its home and folders inside it", async () => {
    const result = await run(({ stateDir, policy, save }) =>
      Effect.gen(function* () {
        const bot = makeBot(stateDir, "scout", ["linear"]);
        yield* save(bot);
        return [
          yield* policy.appIdsForSession({ cwd: bot.homePath }),
          yield* policy.appIdsForSession({ cwd: `${bot.homePath}/` }),
          yield* policy.appIdsForSession({ cwd: join(bot.homePath, "outputs") }),
          yield* policy.appIdsForSession({ cwd: join(bot.homePath, "outputs", "..", "outputs") }),
        ];
      }),
    );
    expect(result).toEqual([["linear"], ["linear"], ["linear"], ["linear"]]);
  });

  it("returns null for a bot that allows all apps", async () => {
    const result = await run(({ stateDir, policy, save }) =>
      Effect.gen(function* () {
        const bot = makeBot(stateDir, "scout", null);
        yield* save(bot);
        return yield* policy.appIdsForSession({ cwd: bot.homePath });
      }),
    );
    expect(result).toBeNull();
  });

  it("does not match a bot whose id is a prefix of the folder name", async () => {
    const result = await run(({ stateDir, policy, save }) =>
      Effect.gen(function* () {
        yield* save(makeBot(stateDir, "abc", ["linear"]));
        const sibling = join(stateDir, "bots", "abcd");
        fs.mkdirSync(sibling, { recursive: true });
        return yield* policy.appIdsForSession({ cwd: sibling });
      }),
    );
    expect(result).toBeNull();
  });

  it("resolves a symlinked path to the bot home", async () => {
    const result = await run(({ stateDir, policy, save }) =>
      Effect.gen(function* () {
        const bot = makeBot(stateDir, "scout", ["notion"]);
        yield* save(bot);
        const link = join(baseDir, "link-to-scout");
        fs.symlinkSync(bot.homePath, link);
        return yield* policy.appIdsForSession({ cwd: join(link, "outputs") });
      }),
    );
    expect(result).toEqual(["notion"]);
  });

  it("returns null for a bots-dir folder with no bot", async () => {
    const result = await run(({ stateDir, policy }) =>
      Effect.gen(function* () {
        const orphan = join(stateDir, "bots", "deleted");
        fs.mkdirSync(orphan, { recursive: true });
        return yield* policy.appIdsForSession({ cwd: orphan });
      }),
    );
    expect(result).toBeNull();
  });
});

describe("BotSessionPolicy by thread", () => {
  it("filters a bot-project thread even when its cwd is outside the bot home", async () => {
    const result = await run(({ stateDir, policy, save, project, thread }) =>
      Effect.gen(function* () {
        const bot = makeBot(stateDir, "scout", ["linear"]);
        yield* save(bot);
        yield* project(bot.projectId, "bot");
        const threadId = yield* thread("thread-scout", bot.projectId);
        // A worktree or any other folder must not escape the bot's allowlist.
        return [
          yield* policy.appIdsForSession({ threadId, cwd: baseDir }),
          yield* policy.appIdsForSession({ threadId }),
        ];
      }),
    );
    expect(result).toEqual([["linear"], ["linear"]]);
  });

  it("gives no apps to a bot-project thread whose bot is missing", async () => {
    const result = await run(({ policy, project, thread }) =>
      Effect.gen(function* () {
        yield* project("project-ghost", "bot");
        const threadId = yield* thread("thread-ghost", "project-ghost");
        return yield* policy.appIdsForSession({ threadId, cwd: baseDir });
      }),
    );
    expect(result).toEqual([]);
  });

  it("falls back to the cwd for a normal-project thread or an unknown thread", async () => {
    const result = await run(({ stateDir, policy, save, project, thread }) =>
      Effect.gen(function* () {
        const bot = makeBot(stateDir, "scout", ["notion"]);
        yield* save(bot);
        yield* project("project-app", "project");
        const threadId = yield* thread("thread-app", "project-app");
        return [
          yield* policy.appIdsForSession({ threadId, cwd: baseDir }),
          yield* policy.appIdsForSession({ threadId, cwd: bot.homePath }),
          yield* policy.appIdsForSession({
            threadId: ThreadId.makeUnsafe("thread-unknown"),
            cwd: bot.homePath,
          }),
        ];
      }),
    );
    expect(result).toEqual([null, ["notion"], ["notion"]]);
  });
});

describe("BotSessionPolicy when the database fails", () => {
  it("gives no apps for a bot home or a thread, and never touches it for other folders", async () => {
    const failed = Effect.fail(
      new PersistenceSqlError({ operation: "test", detail: "database locked" }),
    );
    const failing = Layer.mergeAll(
      Layer.succeed(BotRepository, {
        list: () => Effect.die("unused"),
        get: () => failed,
        getByProjectId: () => failed,
        upsert: () => Effect.die("unused"),
        remove: () => Effect.die("unused"),
      }),
      Layer.succeed(ProjectionThreadRepository, {
        getById: () => failed,
      } as unknown as typeof ProjectionThreadRepository.Service),
      Layer.succeed(ProjectionProjectRepository, {
        getById: () => failed,
      } as unknown as typeof ProjectionProjectRepository.Service),
    );
    const result = await Effect.gen(function* () {
      const { stateDir } = yield* ServerConfig;
      const policy = yield* BotSessionPolicy;
      const home = botHomePath(stateDir, BotId.makeUnsafe("scout"));
      fs.mkdirSync(home, { recursive: true });
      return [
        yield* policy.appIdsForSession({ cwd: home }),
        yield* policy.appIdsForSession({ threadId: ThreadId.makeUnsafe("t"), cwd: baseDir }),
        yield* policy.appIdsForSession({ cwd: baseDir }),
      ];
    }).pipe(
      Effect.provide(
        BotSessionPolicyLive.pipe(
          Layer.provideMerge(failing),
          Layer.provideMerge(ServerConfig.layerTest(process.cwd(), baseDir)),
          Layer.provide(NodeServices.layer),
        ),
      ),
      Effect.scoped,
      Effect.runPromise,
    );
    expect(result).toEqual([[], [], null]);
  });
});
