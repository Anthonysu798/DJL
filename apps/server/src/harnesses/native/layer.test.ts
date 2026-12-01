import { ThreadId } from "@djl/contracts";
import { Effect, Layer } from "effect";
import * as fs from "node:fs";
import * as os from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import type { BotSessionIdentity } from "../../bots/Services/BotSessionPolicy";
import type { PluginGatewaySession } from "../../plugins/PluginGateway";
import { PluginsService } from "../../plugins/PluginsService";
import { ServerSettingsService } from "../../serverSettings";
import { makeConfiguredNativeAdapter } from "./layer";
import type { NativeDriverFactory } from "./types";

// Chats need a working folder that exists.
const ROOT = fs.mkdtempSync(join(os.tmpdir(), "djl-native-layer-"));
const BOT_HOME = join(ROOT, "bots", "scout");
fs.mkdirSync(BOT_HOME, { recursive: true });
afterAll(() => fs.rmSync(ROOT, { recursive: true, force: true }));

const SCOPED: PluginGatewaySession = {
  bearerToken: "chat-token",
  servers: [{ name: "djl_notion", url: "http://127.0.0.1:1/mcp/notion", pluginId: "notion" }],
};

const makePlugins = (
  register: (session: BotSessionIdentity) => Effect.Effect<PluginGatewaySession | undefined>,
) => {
  const seen: BotSessionIdentity[] = [];
  const released: string[] = [];
  const layer = Layer.succeed(PluginsService, {
    registerSession: (session?: BotSessionIdentity) => {
      seen.push(session ?? {});
      return register(session ?? {});
    },
    unregisterSession: (token: string) => Effect.sync(() => void released.push(token)),
  } as unknown as typeof PluginsService.Service);
  return { layer, seen, released };
};

/** Starts and stops one Gemini chat in the bot home; returns the plugin session its driver got. */
const runChat = (plugins: Layer.Layer<PluginsService>) => {
  const received: Array<PluginGatewaySession | undefined> = [];
  const factory: NativeDriverFactory = async (_input, _sink, _work, session) => {
    received.push(session);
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
    yield* adapter.startSession({ threadId, cwd: BOT_HOME, runtimeMode: "full-access" });
    yield* adapter.stopSession(threadId);
    return received;
  }).pipe(
    Effect.scoped,
    Effect.provide(Layer.mergeAll(plugins, ServerSettingsService.layerTest())),
    Effect.runPromise,
  );
};

describe("makeConfiguredNativeAdapter plugin sessions", () => {
  it("registers the session for the chat's thread and folder and releases it on stop", async () => {
    const plugins = makePlugins(() => Effect.succeed(SCOPED));
    const received = await runChat(plugins.layer);
    expect(plugins.seen).toEqual([{ threadId: "bot-chat", cwd: BOT_HOME }]);
    expect(received).toEqual([SCOPED]);
    expect(plugins.released).toEqual(["chat-token"]);
  });

  it("starts without plugins when no session is registered", async () => {
    const plugins = makePlugins(() => Effect.succeed(undefined));
    const received = await runChat(plugins.layer);
    expect(received).toEqual([undefined]);
    expect(plugins.released).toEqual([]);
  });

  it("starts without plugins when registering dies", async () => {
    const plugins = makePlugins(() => Effect.die(new Error("boom")));
    const received = await runChat(plugins.layer);
    expect(received).toEqual([undefined]);
  });
});
