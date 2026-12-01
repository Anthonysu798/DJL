import { ThreadId } from "@djl/contracts";
import { Effect, Layer } from "effect";
import * as fs from "node:fs";
import * as os from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { BotSessionPolicy } from "../../bots/Services/BotSessionPolicy";
import type { PluginGatewaySession } from "../../plugins/PluginGateway";
import { PluginsService } from "../../plugins/PluginsService";
import { ServerSettingsService } from "../../serverSettings";
import { makeConfiguredNativeAdapter } from "./layer";
import type { NativeDriverFactory } from "./types";

// Chats need a working folder that exists.
const ROOT = fs.mkdtempSync(join(os.tmpdir(), "djl-native-layer-"));
const BOT_HOME = join(ROOT, "bots", "scout");
const PROJECT = join(ROOT, "project");
fs.mkdirSync(BOT_HOME, { recursive: true });
fs.mkdirSync(PROJECT, { recursive: true });
afterAll(() => fs.rmSync(ROOT, { recursive: true, force: true }));

const makePlugins = () => {
  const released: string[] = [];
  const layer = Layer.succeed(PluginsService, {
    registerSession: Effect.succeed({
      bearerToken: "chat-token",
      servers: [
        { name: "djl_linear", url: "http://127.0.0.1:1/mcp/linear", pluginId: "linear" },
        { name: "djl_notion", url: "http://127.0.0.1:1/mcp/notion", pluginId: "notion" },
      ],
    }),
    unregisterSession: (token: string) => Effect.sync(() => void released.push(token)),
  } as unknown as typeof PluginsService.Service);
  return { layer, released };
};

const policyLayer = (allowed: ReadonlyArray<string> | null) =>
  Layer.succeed(BotSessionPolicy, {
    appIdsForCwd: (cwd) => Effect.succeed(cwd === BOT_HOME ? allowed : null),
  });

/** Starts and stops one Gemini chat in `cwd`; returns the plugin session its driver received. */
const runChat = (cwd: string, layer: Layer.Layer<PluginsService | ServerSettingsService>) => {
  const received: Array<PluginGatewaySession | undefined> = [];
  const factory: NativeDriverFactory = async (_input, _sink, _work, plugins) => {
    received.push(plugins);
    return {
      id: "native-session",
      send: async () => {},
      close: () => {},
      interrupt: async () => {},
      models: async () => ({ models: [] }),
    };
  };
  return Effect.gen(function* () {
    const adapter = yield* makeConfiguredNativeAdapter("gemini", factory);
    const threadId = ThreadId.makeUnsafe("bot-chat");
    yield* adapter.startSession({ threadId, cwd, runtimeMode: "full-access" });
    yield* adapter.stopSession(threadId);
    return received;
  }).pipe(Effect.scoped, Effect.provide(layer), Effect.runPromise);
};

describe("makeConfiguredNativeAdapter bot app allowlist", () => {
  it("passes every plugin server when no bot policy is provided", async () => {
    const plugins = makePlugins();
    const received = await runChat(
      BOT_HOME,
      Layer.mergeAll(plugins.layer, ServerSettingsService.layerTest()),
    );
    expect(received[0]?.servers.map((server) => server.pluginId)).toEqual(["linear", "notion"]);
    expect(plugins.released).toEqual(["chat-token"]);
  });

  it("passes only the bot's allowed plugins", async () => {
    const plugins = makePlugins();
    const received = await runChat(
      BOT_HOME,
      Layer.mergeAll(plugins.layer, ServerSettingsService.layerTest(), policyLayer(["notion"])),
    );
    expect(received[0]?.bearerToken).toBe("chat-token");
    expect(received[0]?.servers.map((server) => server.pluginId)).toEqual(["notion"]);
    expect(plugins.released).toEqual(["chat-token"]);
  });

  it("passes an empty session, not all apps, when nothing allowed is installed", async () => {
    const plugins = makePlugins();
    const received = await runChat(
      BOT_HOME,
      Layer.mergeAll(plugins.layer, ServerSettingsService.layerTest(), policyLayer(["gone"])),
    );
    expect(received[0]).toBeDefined();
    expect(received[0]?.servers).toEqual([]);
    expect(plugins.released).toEqual(["chat-token"]);
  });

  it("leaves chats outside a bot home unfiltered", async () => {
    const plugins = makePlugins();
    const received = await runChat(
      PROJECT,
      Layer.mergeAll(plugins.layer, ServerSettingsService.layerTest(), policyLayer(["notion"])),
    );
    expect(received[0]?.servers.map((server) => server.pluginId)).toEqual(["linear", "notion"]);
  });
});
