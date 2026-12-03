import * as NodeServices from "@effect/platform-node/NodeServices";
import { type Bot, BotId, type ProjectKind, ProjectId, ThreadId } from "@djl/contracts";
import { Effect, Layer, Option } from "effect";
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

describe("BotSessionPolicy for a named bot", () => {
  it("a group member that is a bot gets its bot's list, whatever the thread and folder", async () => {
    const result = await run(({ stateDir, policy, save, project, thread }) =>
      Effect.gen(function* () {
        const scout = makeBot(stateDir, "scout", ["linear"]);
        const open = makeBot(stateDir, "open", null);
        yield* save(scout);
        yield* save(open);
        // The group's own thread is an ordinary chat that would get every app.
        yield* project("project-group", "group");
        const threadId = yield* thread("thread-group", "project-group");
        return [
          yield* policy.appIdsForSession({ threadId, cwd: baseDir, botId: scout.id }),
          yield* policy.appIdsForSession({ threadId, cwd: baseDir, botId: open.id }),
          yield* policy.appIdsForSession({ threadId, cwd: baseDir }),
          // A deleted bot gets nothing rather than everything.
          yield* policy.appIdsForSession({ threadId, botId: BotId.makeUnsafe("ghost") }),
        ];
      }),
    );
    expect(result).toEqual([["linear"], null, null, []]);
  });
});

describe("BotSessionPolicy when the database fails", () => {
  const failed = Effect.fail(
    new PersistenceSqlError({ operation: "test", detail: "database locked" }),
  );
  const died = Effect.die(new Error("boom"));
  type Lookup = Effect.Effect<unknown, unknown>;

  /** A policy over stub repositories; each lookup answers with the effect it is given. */
  const runWith = <A>(
    lookups: {
      readonly thread: Lookup;
      readonly project?: Lookup;
      readonly bot: Lookup;
      readonly botByProject?: Lookup;
    },
    body: (policy: typeof BotSessionPolicy.Service, stateDir: string) => Effect.Effect<A, unknown>,
  ) =>
    Effect.gen(function* () {
      const { stateDir } = yield* ServerConfig;
      return yield* body(yield* BotSessionPolicy, stateDir);
    }).pipe(
      Effect.provide(
        BotSessionPolicyLive.pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              Layer.succeed(BotRepository, {
                get: () => lookups.bot,
                getByProjectId: () => lookups.botByProject ?? failed,
              } as unknown as typeof BotRepository.Service),
              Layer.succeed(ProjectionThreadRepository, {
                getById: () => lookups.thread,
              } as unknown as typeof ProjectionThreadRepository.Service),
              Layer.succeed(ProjectionProjectRepository, {
                getById: () => lookups.project ?? failed,
              } as unknown as typeof ProjectionProjectRepository.Service),
            ),
          ),
          Layer.provideMerge(ServerConfig.layerTest(process.cwd(), baseDir)),
          Layer.provide(NodeServices.layer),
        ),
      ),
      Effect.scoped,
      Effect.runPromise,
    );

  const THREAD = ThreadId.makeUnsafe("thread-any");
  const scoutHome = (stateDir: string) => {
    const home = botHomePath(stateDir, BotId.makeUnsafe("scout"));
    fs.mkdirSync(home, { recursive: true });
    return home;
  };

  it("project lookup failure with a normal project cwd → no filter", async () => {
    const result = await Promise.all(
      [failed, died].map((thread) =>
        runWith({ thread, bot: failed }, (policy) =>
          policy.appIdsForSession({ threadId: THREAD, cwd: baseDir }),
        ),
      ),
    );
    expect(result).toEqual([null, null]);
    // A project read that fails after the thread was found is treated the same way.
    const afterThread = await runWith(
      {
        thread: Effect.succeed(Option.some({ projectId: ProjectId.makeUnsafe("p") })),
        project: died,
        bot: failed,
      },
      (policy) => policy.appIdsForSession({ threadId: THREAD, cwd: baseDir }),
    );
    expect(afterThread).toBeNull();
  });

  it("project lookup failure with cwd in a bot home → no apps", async () => {
    const result = await Promise.all(
      [failed, died].map((thread) =>
        runWith({ thread, bot: failed }, (policy, stateDir) =>
          policy.appIdsForSession({ threadId: THREAD, cwd: scoutHome(stateDir) }),
        ),
      ),
    );
    expect(result).toEqual([[], []]);
    // Even when the bots table answers "no such bot", a bots-dir folder gets nothing.
    const noRow = await runWith(
      { thread: failed, bot: Effect.succeed(Option.none()) },
      (policy, stateDir) => policy.appIdsForSession({ threadId: THREAD, cwd: scoutHome(stateDir) }),
    );
    expect(noRow).toEqual([]);
  });

  it("an unreadable bot row for an identified bot gives no apps", async () => {
    const byProject = await runWith(
      {
        thread: Effect.succeed(Option.some({ projectId: ProjectId.makeUnsafe("p") })),
        project: Effect.succeed(Option.some({ projectId: ProjectId.makeUnsafe("p"), kind: "bot" })),
        botByProject: failed,
        bot: failed,
      },
      (policy) => policy.appIdsForSession({ threadId: THREAD, cwd: baseDir }),
    );
    expect(byProject).toEqual([]);
    const byCwd = await runWith({ thread: failed, bot: failed }, (policy, stateDir) =>
      policy.appIdsForSession({ cwd: scoutHome(stateDir) }),
    );
    expect(byCwd).toEqual([]);
  });

  it("an unreadable named bot gives no apps", async () => {
    const result = await Promise.all(
      [failed, died].map((bot) =>
        runWith({ thread: failed, bot }, (policy) =>
          policy.appIdsForSession({ cwd: baseDir, botId: BotId.makeUnsafe("scout") }),
        ),
      ),
    );
    expect(result).toEqual([[], []]);
  });

  it("never touches the database for a threadless chat outside the bots dir", async () => {
    const result = await runWith({ thread: died, bot: died }, (policy) =>
      policy.appIdsForSession({ cwd: baseDir }),
    );
    expect(result).toBeNull();
  });
});
