import * as NodeServices from "@effect/platform-node/NodeServices";
import { Effect, Layer } from "effect";
import { describe, expect, it } from "vitest";

import { ServerConfig } from "../../config";
import { GroupDriverBridge, makeGroupDriverBridge } from "../../groups/Services/GroupDriverBridge";
import { LocalModelsService } from "../../localModels/LocalModelsService";
import { ServerSettingsService } from "../../serverSettings";
import { NativeClaudeAdapter, NativeCodexAdapter, NativeHarnessesLive } from "./layer";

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
      localModels: { harnesses: { claudeAgent: true, codex: true } },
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
