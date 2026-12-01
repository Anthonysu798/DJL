import * as NodeServices from "@effect/platform-node/NodeServices";
import { type Bot, BotId, ProjectId } from "@djl/contracts";
import { Effect, Layer, Option } from "effect";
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

const run = <A>(effect: Effect.Effect<A, unknown, BotRepository>) =>
  Effect.gen(function* () {
    yield* runMigrations();
    return yield* effect;
  }).pipe(Effect.provide(makeLayer()), Effect.scoped, Effect.runPromise);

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
});
