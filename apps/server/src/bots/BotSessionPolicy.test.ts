import * as NodeServices from "@effect/platform-node/NodeServices";
import { type Bot, BotId, ProjectId } from "@djl/contracts";
import { Effect, Layer } from "effect";
import * as fs from "node:fs";
import * as os from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ServerConfig } from "../config";
import { BotRepositoryLive } from "../persistence/Layers/BotRepository.ts";
import { SqlitePersistenceMemory } from "../persistence/Layers/Sqlite.ts";
import { PersistenceSqlError } from "../persistence/Errors.ts";
import { runMigrations } from "../persistence/Migrations.ts";
import { BotRepository } from "../persistence/Services/BotRepository.ts";
import type { PluginGatewaySession } from "../plugins/PluginGateway";
import { botHomePath } from "./botHome";
import { BotSessionPolicyLive } from "./Layers/BotSessionPolicy";
import { BotSessionPolicy, filterPluginSession } from "./Services/BotSessionPolicy";

const session: PluginGatewaySession = {
  bearerToken: "token",
  servers: [
    { name: "djl_linear", url: "http://127.0.0.1:1/mcp/linear", pluginId: "linear" },
    { name: "djl_notion", url: "http://127.0.0.1:1/mcp/notion", pluginId: "notion" },
    { name: "djl_unknown", url: "http://127.0.0.1:1/mcp/unknown" },
  ],
};

describe("filterPluginSession", () => {
  it("null allowlist keeps every server", () => {
    expect(filterPluginSession(session, null)).toEqual(session);
  });

  it("allowlist keeps only named plugins", () => {
    const filtered = filterPluginSession(session, ["notion"]);
    expect(filtered.bearerToken).toBe("token");
    expect(filtered.servers.map((server) => server.pluginId)).toEqual(["notion"]);
  });

  it("allowlist of only uninstalled ids yields no servers", () => {
    // RF5: ids of plugins that were later uninstalled are ignored, and nothing left means no apps.
    const filtered = filterPluginSession(session, ["gone", "also-gone"]);
    expect(filtered.servers).toEqual([]);
    expect(filterPluginSession(session, []).servers).toEqual([]);
  });
});

let baseDir: string;
beforeEach(() => {
  baseDir = fs.realpathSync(fs.mkdtempSync(join(os.tmpdir(), "djl-bot-policy-")));
});
afterEach(() => {
  fs.rmSync(baseDir, { recursive: true, force: true });
});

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
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
});

const run = <A>(
  body: (input: {
    readonly stateDir: string;
    readonly policy: typeof BotSessionPolicy.Service;
    readonly save: (bot: Bot) => Effect.Effect<void, unknown>;
  }) => Effect.Effect<A, unknown>,
) =>
  Effect.gen(function* () {
    yield* runMigrations();
    const { stateDir } = yield* ServerConfig;
    const repo = yield* BotRepository;
    const policy = yield* BotSessionPolicy;
    const save = (bot: Bot) =>
      Effect.gen(function* () {
        yield* repo.upsert(bot);
        fs.mkdirSync(join(bot.homePath, "outputs"), { recursive: true });
      });
    return yield* body({ stateDir, policy, save });
  }).pipe(
    Effect.provide(
      BotSessionPolicyLive.pipe(
        Layer.provideMerge(BotRepositoryLive),
        Layer.provideMerge(SqlitePersistenceMemory),
        Layer.provideMerge(ServerConfig.layerTest(process.cwd(), baseDir)),
        Layer.provide(NodeServices.layer),
      ),
    ),
    Effect.scoped,
    Effect.runPromise,
  );

describe("BotSessionPolicy", () => {
  it("cwd outside bots dir yields null", async () => {
    const result = await run(({ stateDir, policy, save }) =>
      Effect.gen(function* () {
        yield* save(makeBot(stateDir, "scout", ["linear"]));
        return [
          yield* policy.appIdsForCwd(undefined),
          yield* policy.appIdsForCwd(baseDir),
          yield* policy.appIdsForCwd(join(stateDir, "bots")),
          yield* policy.appIdsForCwd(join(baseDir, "elsewhere", "bots", "scout")),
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
          yield* policy.appIdsForCwd(bot.homePath),
          yield* policy.appIdsForCwd(`${bot.homePath}/`),
          yield* policy.appIdsForCwd(join(bot.homePath, "outputs")),
          yield* policy.appIdsForCwd(join(bot.homePath, "outputs", "..", "outputs")),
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
        return yield* policy.appIdsForCwd(bot.homePath);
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
        return yield* policy.appIdsForCwd(sibling);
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
        return yield* policy.appIdsForCwd(join(link, "outputs"));
      }),
    );
    expect(result).toEqual(["notion"]);
  });

  it("gives no apps when the bot cannot be read", async () => {
    const failing = Layer.succeed(BotRepository, {
      list: () => Effect.die("unused"),
      get: () =>
        Effect.fail(
          new PersistenceSqlError({ operation: "BotRepository.get", detail: "database locked" }),
        ),
      upsert: () => Effect.die("unused"),
      remove: () => Effect.die("unused"),
    });
    const result = await Effect.gen(function* () {
      const { stateDir } = yield* ServerConfig;
      const policy = yield* BotSessionPolicy;
      const home = botHomePath(stateDir, BotId.makeUnsafe("scout"));
      fs.mkdirSync(home, { recursive: true });
      return [
        yield* policy.appIdsForCwd(home),
        // A folder outside the bots dir never reaches the database.
        yield* policy.appIdsForCwd(baseDir),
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
    expect(result).toEqual([[], null]);
  });

  it("returns null for a bots-dir folder with no bot", async () => {
    const result = await run(({ stateDir, policy }) =>
      Effect.gen(function* () {
        const orphan = join(stateDir, "bots", "deleted");
        fs.mkdirSync(orphan, { recursive: true });
        return yield* policy.appIdsForCwd(orphan);
      }),
    );
    expect(result).toBeNull();
  });
});
