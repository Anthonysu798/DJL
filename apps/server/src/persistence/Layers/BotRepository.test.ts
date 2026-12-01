import * as NodeServices from "@effect/platform-node/NodeServices";
import { type Bot, BotId, ProjectId, ServerId } from "@djl/contracts";
import { Effect, Layer, Option } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import { describe, expect, it } from "vitest";

import { ServerConfig } from "../../config";
import { runMigrations } from "../Migrations.ts";
import { BotRepository } from "../Services/BotRepository.ts";
import { BotRepositoryLive } from "./BotRepository.ts";
import { SqlitePersistenceMemory } from "./Sqlite.ts";

const makeLayer = () =>
  BotRepositoryLive.pipe(
    Layer.provideMerge(SqlitePersistenceMemory),
    Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "djl-bot-repo-test-" })),
    Layer.provide(NodeServices.layer),
  );

const run = <A>(effect: Effect.Effect<A, unknown, BotRepository | SqlClient.SqlClient>) =>
  Effect.gen(function* () {
    yield* runMigrations();
    return yield* effect;
  }).pipe(Effect.provide(makeLayer()), Effect.scoped, Effect.runPromise);

/** Runs without migrating first, so a test can stop at an older schema. */
const runBare = <A>(effect: Effect.Effect<A, unknown, BotRepository | SqlClient.SqlClient>) =>
  effect.pipe(Effect.provide(makeLayer()), Effect.scoped, Effect.runPromise);

const scout: Bot = {
  id: BotId.makeUnsafe("bot-scout"),
  projectId: ProjectId.makeUnsafe("project-scout"),
  homePath: "/tmp/djl/bots/bot-scout",
  name: "Scout",
  description: "Finds and checks facts, with sources.",
  avatar: { emoji: "🔭", color: "#2563EB", image: "data:image/jpeg;base64,AAAA" },
  modelSelection: {
    provider: "claudeAgent",
    model: "claude-opus-5-5",
    options: { effort: "high" },
  },
  computerUse: false,
  skills: [
    { name: "djl-research", path: "djl-starter://djl-research" },
    { name: "docx", path: "/skills/docx/SKILL.md" },
  ],
  starters: ["What changed in AI this week?", "Compare these three products"],
  presetId: "researcher",
  importedFrom: null,
  pinned: false,
  hidden: false,
  permission: "auto",
  appIds: null,
  voice: { autoRead: false, voiceName: null, rate: 1 },
  serverId: null,
  createdAt: "2026-11-30T10:00:00.000Z",
  updatedAt: "2026-11-30T10:00:00.000Z",
};

describe("BotRepository", () => {
  it("round-trips every field", async () => {
    const found = await run(
      Effect.gen(function* () {
        const repo = yield* BotRepository;
        yield* repo.upsert(scout);
        return yield* repo.get(scout.id);
      }),
    );
    expect(Option.getOrThrow(found)).toEqual(scout);
  });

  it("updates in place", async () => {
    const bots = await run(
      Effect.gen(function* () {
        const repo = yield* BotRepository;
        yield* repo.upsert(scout);
        yield* repo.upsert({ ...scout, name: "Scout 2" });
        return yield* repo.list();
      }),
    );
    expect(bots).toHaveLength(1);
    expect(bots[0]?.name).toBe("Scout 2");
  });

  it("lists oldest first", async () => {
    const bots = await run(
      Effect.gen(function* () {
        const repo = yield* BotRepository;
        yield* repo.upsert(scout);
        yield* repo.upsert({
          ...scout,
          id: BotId.makeUnsafe("bot-early"),
          createdAt: "2026-11-30T09:00:00.000Z",
        });
        return yield* repo.list();
      }),
    );
    expect(bots.map((bot) => bot.id)).toEqual(["bot-early", "bot-scout"]);
  });

  it("removes", async () => {
    const found = await run(
      Effect.gen(function* () {
        const repo = yield* BotRepository;
        yield* repo.upsert(scout);
        yield* repo.remove(scout.id);
        return yield* repo.get(scout.id);
      }),
    );
    expect(Option.isNone(found)).toBe(true);
  });

  it("a Phase 1 row reads back with v2 defaults", async () => {
    const found = await runBare(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        yield* runMigrations({ toMigrationInclusive: 67 });
        yield* sql`
          INSERT INTO bots (
            bot_id, project_id, home_path, name, description, avatar_json, model_selection_json,
            computer_use, skills_json, starters_json, preset_id, imported_from, created_at,
            updated_at
          )
          VALUES (
            ${scout.id}, ${scout.projectId}, ${scout.homePath}, ${scout.name},
            ${scout.description}, ${JSON.stringify(scout.avatar)},
            ${JSON.stringify(scout.modelSelection)}, 0, ${JSON.stringify(scout.skills)},
            ${JSON.stringify(scout.starters)}, ${scout.presetId}, ${scout.importedFrom},
            ${scout.createdAt}, ${scout.updatedAt}
          )
        `;
        yield* runMigrations();
        const repo = yield* BotRepository;
        return yield* repo.get(scout.id);
      }),
    );
    expect(Option.getOrThrow(found)).toEqual(scout);
  });

  it("round-trips pinned, hidden, permission, appIds, voice, serverId", async () => {
    const tuned: Bot = {
      ...scout,
      pinned: true,
      hidden: true,
      permission: "ask",
      appIds: ["website", "multipost"],
      voice: { autoRead: true, voiceName: "Samantha", rate: 1.25 },
      serverId: ServerId.makeUnsafe("server-lab"),
    };
    const found = await run(
      Effect.gen(function* () {
        const repo = yield* BotRepository;
        yield* repo.upsert(scout);
        yield* repo.upsert(tuned);
        return yield* repo.get(scout.id);
      }),
    );
    expect(Option.getOrThrow(found)).toEqual(tuned);
  });

  it("round-trips an empty app list as no apps, not all apps", async () => {
    const found = await run(
      Effect.gen(function* () {
        const repo = yield* BotRepository;
        yield* repo.upsert({ ...scout, appIds: [] });
        return yield* repo.get(scout.id);
      }),
    );
    expect(Option.getOrThrow(found).appIds).toEqual([]);
  });

  it("malformed voice_json reads as default", async () => {
    const found = await run(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const repo = yield* BotRepository;
        yield* repo.upsert({ ...scout, voice: { autoRead: true, voiceName: "Alex", rate: 2 } });
        yield* sql`UPDATE bots SET voice_json = '{"autoRead":' WHERE bot_id = ${scout.id}`;
        const broken = yield* repo.get(scout.id);
        yield* sql`
          UPDATE bots SET voice_json = '{"autoRead":true,"voiceName":null,"rate":9}'
          WHERE bot_id = ${scout.id}
        `;
        const outOfRange = yield* repo.get(scout.id);
        return { broken, outOfRange };
      }),
    );
    expect(Option.getOrThrow(found.broken).voice).toEqual(scout.voice);
    expect(Option.getOrThrow(found.outOfRange).voice).toEqual(scout.voice);
  });

  it("malformed app_ids_json reads as no apps", async () => {
    // Fail closed: a list DJL cannot read must never widen to all apps.
    const tooMany = JSON.stringify(Array.from({ length: 65 }, (_, i) => `app-${i}`));
    const found = await run(
      Effect.gen(function* () {
        const sql = yield* SqlClient.SqlClient;
        const repo = yield* BotRepository;
        yield* repo.upsert({ ...scout, appIds: ["website"] });
        yield* sql`UPDATE bots SET app_ids_json = 'not json' WHERE bot_id = ${scout.id}`;
        const broken = yield* repo.get(scout.id);
        yield* sql`UPDATE bots SET app_ids_json = '[1, 2]' WHERE bot_id = ${scout.id}`;
        const wrongShape = yield* repo.get(scout.id);
        yield* sql`UPDATE bots SET app_ids_json = ${tooMany} WHERE bot_id = ${scout.id}`;
        const overLimit = yield* repo.get(scout.id);
        return { broken, wrongShape, overLimit };
      }),
    );
    expect(Option.getOrThrow(found.broken).appIds).toEqual([]);
    expect(Option.getOrThrow(found.wrongShape).appIds).toEqual([]);
    expect(Option.getOrThrow(found.overLimit).appIds).toEqual([]);
  });

  it("finds a bot by its project", async () => {
    const found = await run(
      Effect.gen(function* () {
        const repo = yield* BotRepository;
        yield* repo.upsert(scout);
        return {
          hit: yield* repo.getByProjectId(scout.projectId),
          miss: yield* repo.getByProjectId(ProjectId.makeUnsafe("project-other")),
        };
      }),
    );
    expect(Option.getOrThrow(found.hit).id).toBe(scout.id);
    expect(Option.isNone(found.miss)).toBe(true);
  });
});
