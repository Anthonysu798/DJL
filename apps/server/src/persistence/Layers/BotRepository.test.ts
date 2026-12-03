import * as NodeServices from "@effect/platform-node/NodeServices";
import {
  type Bot,
  type BotApproval,
  BotApprovalId,
  BotId,
  ProjectId,
  ServerId,
  ThreadId,
} from "@djl/contracts";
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

  describe("approvals", () => {
    const draft = (id: string, overrides: Partial<BotApproval> = {}): BotApproval => ({
      id: BotApprovalId.makeUnsafe(id),
      botId: scout.id,
      threadId: ThreadId.makeUnsafe("thread-scout"),
      kind: "email",
      title: `Draft ${id}`,
      body: "Hi Dana,\n\nThe refund is on its way.",
      recipient: "dana@example.com",
      status: "pending",
      createdAt: "2026-12-02T10:00:00.000Z",
      resolvedAt: null,
      finalBody: null,
      ...overrides,
    });

    it("round-trips, lists pending oldest first then resolved newest first", async () => {
      const listed = await run(
        Effect.gen(function* () {
          const repo = yield* BotRepository;
          yield* repo.upsert(scout);
          yield* repo.insertApproval(draft("p2", { createdAt: "2026-12-02T11:00:00.000Z" }));
          yield* repo.insertApproval(draft("p1", { recipient: null }));
          yield* repo.insertApproval(draft("r1", { createdAt: "2026-12-01T09:00:00.000Z" }));
          yield* repo.insertApproval(draft("r2", { createdAt: "2026-12-01T08:00:00.000Z" }));
          yield* repo.resolveApproval({
            id: BotApprovalId.makeUnsafe("r1"),
            status: "approved",
            finalBody: "Edited",
            resolvedAt: "2026-12-02T08:00:00.000Z",
          });
          yield* repo.resolveApproval({
            id: BotApprovalId.makeUnsafe("r2"),
            status: "skipped",
            finalBody: null,
            resolvedAt: "2026-12-02T09:00:00.000Z",
          });
          return yield* repo.listApprovals();
        }),
      );
      expect(listed.map((approval) => approval.id)).toEqual(["p1", "p2", "r2", "r1"]);
      expect(listed[0]).toEqual(draft("p1", { recipient: null }));
      expect(listed[3]).toMatchObject({ status: "approved", finalBody: "Edited" });
    });

    it("resolves a pending approval once", async () => {
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* BotRepository;
          yield* repo.upsert(scout);
          yield* repo.insertApproval(draft("a1"));
          const resolve = (status: "approved" | "skipped") =>
            repo.resolveApproval({
              id: BotApprovalId.makeUnsafe("a1"),
              status,
              finalBody: status === "approved" ? "Final" : null,
              resolvedAt: "2026-12-02T12:00:00.000Z",
            });
          const first = yield* resolve("approved");
          const second = yield* resolve("skipped");
          return { first, second, stored: yield* repo.getApproval(BotApprovalId.makeUnsafe("a1")) };
        }),
      );
      expect(result).toMatchObject({ first: true, second: false });
      expect(Option.getOrThrow(result.stored)).toMatchObject({
        status: "approved",
        finalBody: "Final",
        resolvedAt: "2026-12-02T12:00:00.000Z",
      });
    });

    it("deleting a bot deletes its approvals", async () => {
      const left = await run(
        Effect.gen(function* () {
          const repo = yield* BotRepository;
          yield* repo.upsert(scout);
          yield* repo.insertApproval(draft("a1"));
          yield* repo.remove(scout.id);
          return yield* repo.listApprovals();
        }),
      );
      expect(left).toEqual([]);
    });
  });

  describe("business profile", () => {
    it("is empty until saved, then reads back what was saved last", async () => {
      const result = await run(
        Effect.gen(function* () {
          const repo = yield* BotRepository;
          const before = yield* repo.getProfile();
          yield* repo.saveProfile({ site: "https://mugs.example", tone: "Warm" });
          yield* repo.saveProfile({ site: "https://mugs.example", customers: "Cafés" });
          return { before, after: yield* repo.getProfile() };
        }),
      );
      expect(result.before).toEqual({});
      expect(result.after).toEqual({ site: "https://mugs.example", customers: "Cafés" });
    });

    it("a saved profile that no longer reads reads as empty", async () => {
      const profile = await run(
        Effect.gen(function* () {
          const sql = yield* SqlClient.SqlClient;
          yield* sql`INSERT INTO marketing_documents (kind, id, body, version, updated_at)
            VALUES ('bot-profile', 'owner', '{"site": 42}', 1, '2026-12-02T00:00:00.000Z')`;
          return yield* (yield* BotRepository).getProfile();
        }),
      );
      expect(profile).toEqual({});
    });
  });
});
