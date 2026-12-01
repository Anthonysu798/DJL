/**
 * ProviderAdapterRegistryLive - In-memory provider adapter lookup layer.
 *
 * Binds provider kinds (codex/claudeAgent/...) to concrete adapter services.
 * This layer only performs adapter lookup; it does not route session-scoped
 * calls or own provider lifecycle workflows.
 *
 * @module ProviderAdapterRegistryLive
 */
import { Effect, Layer } from "effect";

import { ProviderUnsupportedError, type ProviderAdapterError } from "../Errors.ts";
import type { ProviderAdapterShape } from "../Services/ProviderAdapter.ts";
import {
  ProviderAdapterRegistry,
  type ProviderAdapterRegistryShape,
} from "../Services/ProviderAdapterRegistry.ts";
import {
  NativeCodexAdapter,
  NativeClaudeAdapter,
  NativeCursorAdapter,
  NativeGeminiAdapter,
  NativeGroupAdapter,
  NativeGrokAdapter,
  NativeKimiAdapter,
  NativeIFlowAdapter,
  NativeQwenAdapter,
  NativeCopilotAdapter,
  NativeCodeBuddyAdapter,
  NativePiAdapter,
  NativeMuseAdapter,
  NativeDoubaoAdapter,
  NativeDeepSeekAdapter,
  NativeDjlCloudAdapter,
  NativeLocalChatAdapter,
} from "../../harnesses/native/layer";
import { OpenCodeAdapter } from "../Services/OpenCodeAdapter.ts";

export interface ProviderAdapterRegistryLiveOptions {
  readonly adapters?: ReadonlyArray<ProviderAdapterShape<ProviderAdapterError>>;
}

const makeProviderAdapterRegistry = (options?: ProviderAdapterRegistryLiveOptions) =>
  Effect.gen(function* () {
    const adapters =
      options?.adapters !== undefined
        ? options.adapters
        : [
            yield* OpenCodeAdapter,
            yield* NativeCodexAdapter,
            yield* NativeClaudeAdapter,
            yield* NativeCursorAdapter,
            yield* NativeGeminiAdapter,
            yield* NativeGrokAdapter,
            yield* NativeKimiAdapter,
            yield* NativeIFlowAdapter,
            yield* NativeQwenAdapter,
            yield* NativeCopilotAdapter,
            yield* NativeCodeBuddyAdapter,
            yield* NativePiAdapter,
            yield* NativeMuseAdapter,
            yield* NativeDoubaoAdapter,
            yield* NativeDeepSeekAdapter,
            yield* NativeDjlCloudAdapter,
            yield* NativeLocalChatAdapter,
            yield* NativeGroupAdapter,
          ];
    const byProvider = new Map(adapters.map((adapter) => [adapter.provider, adapter]));

    const getByProvider: ProviderAdapterRegistryShape["getByProvider"] = (provider) => {
      const adapter = byProvider.get(provider);
      if (!adapter) {
        return Effect.fail(new ProviderUnsupportedError({ provider }));
      }
      return Effect.succeed(adapter);
    };

    const listProviders: ProviderAdapterRegistryShape["listProviders"] = () =>
      Effect.sync(() => Array.from(byProvider.keys()));

    return {
      getByProvider,
      listProviders,
    } satisfies ProviderAdapterRegistryShape;
  });

export const ProviderAdapterRegistryLive = Layer.effect(
  ProviderAdapterRegistry,
  makeProviderAdapterRegistry(),
);
