import * as NodeServices from "@effect/platform-node/NodeServices";
import { ThreadId } from "@djl/contracts";
import { Effect, Layer } from "effect";
import * as fs from "node:fs";
import * as os from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import type { BotSessionIdentity } from "../../bots/Services/BotSessionPolicy";
import { ServerConfig } from "../../config";
import { GroupDriverBridge, makeGroupDriverBridge } from "../../groups/Services/GroupDriverBridge";
import { LocalModelsService } from "../../localModels/LocalModelsService";
import type { PluginGatewaySession } from "../../plugins/PluginGateway";
import { PluginsService } from "../../plugins/PluginsService";
import { ServerSettingsService } from "../../serverSettings";
import {
  makeConfiguredNativeAdapter,
  NativeClaudeAdapter,
  NativeCodexAdapter,
  NativeHarnessesLive,
} from "./layer";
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

// A downloaded Ollama model, with "Use with" still switched on for both agents in old settings.
const localModels = {
  getSnapshot: Effect.succeed({
    installedModels: [
      {
        runtime: "ollama",
        modelId: "qwen3:0.6b",
        name: "Qwen3 0.6B",
        sizeBytes: 1,
        contextWindowTokens: null,
        supportsToolCalls: true,
      },
    ],
  }),
} as never;

const layer = NativeHarnessesLive.pipe(
  Layer.provide(
    ServerSettingsService.layerTest({
      // Missing CLIs, so model discovery fails fast and only DJL's own extra entries can remain.
      providers: {
        claudeAgent: { binaryPath: "/nonexistent/djl-test-claude" },
        codex: { binaryPath: "/nonexistent/djl-test-codex" },
      },
    }),
  ),
  Layer.provide(Layer.succeed(LocalModelsService, localModels)),
  Layer.provide(Layer.succeed(GroupDriverBridge, makeGroupDriverBridge())),
  Layer.provideMerge(ServerConfig.layerTest(process.cwd(), { prefix: "djl-native-layer-" })),
  Layer.provideMerge(NodeServices.layer),
);

describe("Claude Code and Codex model lists", () => {
  it("never list local Ollama models", async () => {
    const slugs = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const claude = yield* NativeClaudeAdapter;
          const codex = yield* NativeCodexAdapter;
          const list = (adapter: typeof claude, provider: "claudeAgent" | "codex") =>
            adapter.listModels!({ provider, cwd: process.cwd() }).pipe(
              Effect.map((result) => result.models.map((model) => model.slug)),
              Effect.orElseSucceed(() => [] as string[]),
            );
          return [...(yield* list(claude, "claudeAgent")), ...(yield* list(codex, "codex"))];
        }).pipe(Effect.provide(layer)),
      ),
    );
    expect(slugs.filter((slug) => slug.startsWith("ollama/"))).toEqual([]);
  });
});
