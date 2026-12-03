import * as NodeServices from "@effect/platform-node/NodeServices";
import { ThreadId } from "@djl/contracts";
import { Effect, Layer } from "effect";
import { describe, expect, it } from "vitest";

import { ServerSecretStore } from "../auth/Services/ServerSecretStore";
import { BotSessionPolicy, type BotSessionIdentity } from "../bots/Services/BotSessionPolicy";
import { ServerConfig } from "../config";
import { PluginsLive, PluginsService } from "./PluginsService";

const BOT_THREAD = ThreadId.makeUnsafe("thread-bot");

const secrets = new Map<string, Uint8Array>();
const secretStore = Layer.succeed(ServerSecretStore, {
  get: (name: string) => Effect.sync(() => secrets.get(name) ?? null),
  set: (name: string, value: Uint8Array) => Effect.sync(() => void secrets.set(name, value)),
  getOrCreateRandom: () => Effect.die("unused"),
  remove: (name: string) => Effect.sync(() => void secrets.delete(name)),
  pathOf: (name: string) => name,
} as unknown as typeof ServerSecretStore.Service);

const policy = (
  lookup: (session: BotSessionIdentity) => Effect.Effect<ReadonlyArray<string> | null>,
) => Layer.succeed(BotSessionPolicy, { appIdsForSession: lookup });

/** Two plugins that need no sign-in, so both are usable as soon as they are added. */
const withPlugins = <A>(
  extra: Layer.Layer<BotSessionPolicy> | Layer.Layer<never>,
  body: (service: typeof PluginsService.Service) => Effect.Effect<A, unknown>,
) =>
  Effect.gen(function* () {
    const service = yield* PluginsService;
    yield* service.install({ pluginId: "context7" });
    yield* service.install({ pluginId: "deepwiki" });
    return yield* body(service);
  }).pipe(
    Effect.provide(
      PluginsLive.pipe(
        Layer.provide(extra),
        Layer.provide(secretStore),
        Layer.provide(ServerConfig.layerTest(process.cwd(), { prefix: "djl-plugins-service-" })),
        Layer.provide(NodeServices.layer),
      ),
    ),
    Effect.scoped,
    Effect.runPromise,
  );

const pluginIds = (session: { servers: ReadonlyArray<{ pluginId?: string }> } | undefined) =>
  session?.servers.map((server) => server.pluginId);

describe("PluginsService.registerSession", () => {
  it("offers every usable plugin when no bot policy is provided", async () => {
    const ids = await withPlugins(Layer.empty, (service) =>
      service.registerSession({ threadId: BOT_THREAD }).pipe(Effect.map(pluginIds)),
    );
    expect(ids).toEqual(["context7", "deepwiki"]);
  });

  it("scopes a bot chat's session to the bot's apps", async () => {
    const seen: BotSessionIdentity[] = [];
    const result = await withPlugins(
      policy((session) =>
        Effect.sync(() => {
          seen.push(session);
          return session.threadId === BOT_THREAD ? ["deepwiki"] : null;
        }),
      ),
      (service) =>
        Effect.gen(function* () {
          const bot = yield* service.registerSession({ threadId: BOT_THREAD, cwd: "/bot" });
          const other = yield* service.registerSession({ cwd: "/project" });
          return { bot: pluginIds(bot), other: pluginIds(other) };
        }),
    );
    expect(result).toEqual({ bot: ["deepwiki"], other: ["context7", "deepwiki"] });
    expect(seen[0]).toEqual({ threadId: BOT_THREAD, cwd: "/bot" });
  });

  it("registers no session when the bot allows none of the usable plugins", async () => {
    const session = await withPlugins(
      policy(() => Effect.succeed(["gone"])),
      (service) => service.registerSession({ threadId: BOT_THREAD }),
    );
    expect(session).toBeUndefined();
  });

  it("gives no apps when the policy lookup dies", async () => {
    const session = await withPlugins(
      policy(() => Effect.die(new Error("boom"))),
      (service) => service.registerSession({ threadId: BOT_THREAD }),
    );
    expect(session).toBeUndefined();
  });
});
