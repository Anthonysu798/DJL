import type { NativeApi } from "@djl/contracts";
import { clearRuntimeModels, getModelCapabilities } from "@djl/shared/model";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";

import { providerModelsQueryOptions } from "./providerDiscoveryReactQuery";
import * as nativeApi from "../nativeApi";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("providerModelsQueryOptions", () => {
  it("sends the configured Codex executable/home and isolates its model cache by profile", async () => {
    const listModels = vi.fn().mockResolvedValue({ models: [], source: "codex" });
    vi.spyOn(nativeApi, "ensureNativeApi").mockReturnValue({
      provider: { listModels },
    } as unknown as NativeApi);
    const first = providerModelsQueryOptions({
      provider: "codex",
      binaryPath: "/custom/codex",
      homePath: "/accounts/a",
      cwd: "/workspace",
    });
    const second = providerModelsQueryOptions({
      provider: "codex",
      binaryPath: "/custom/codex",
      homePath: "/accounts/b",
      cwd: "/workspace",
    });
    expect(first.queryKey).not.toEqual(second.queryKey);
    await new QueryClient().fetchQuery(first);
    expect(listModels).toHaveBeenCalledWith({
      provider: "codex",
      binaryPath: "/custom/codex",
      homePath: "/accounts/a",
      cwd: "/workspace",
    });
  });

  it("uses a stable global OpenCode catalog with a bounded retry budget", () => {
    const options = providerModelsQueryOptions({
      provider: "opencode",
      cwd: "C:\\workspace",
    });

    expect(options.queryKey.at(-1)).toBeNull();
    expect(options.retry).toBe(2);
    expect(options.retryDelay).toBeTypeOf("function");
    const retryDelay = options.retryDelay as (attemptIndex: number) => number;
    expect(retryDelay(0)).toBe(500);
    expect(retryDelay(3)).toBe(1_000);
    expect(retryDelay(20)).toBe(1_000);
  });

  it("does not expand retry budgets for unrelated providers", () => {
    expect(providerModelsQueryOptions({ provider: "cursor" }).retry).toBe(1);
    expect(providerModelsQueryOptions({ provider: "codex" }).retry).toBe(3);
  });

  it("forces OpenCode to reconcile its local provider inventory", async () => {
    const listModels = vi.fn().mockResolvedValue({
      models: [],
      source: "opencode",
      cached: false,
    });
    vi.spyOn(nativeApi, "ensureNativeApi").mockReturnValue({
      provider: { listModels },
    } as unknown as NativeApi);

    await new QueryClient().fetchQuery(
      providerModelsQueryOptions({
        provider: "opencode",
        cwd: "/workspace",
      }),
    );

    expect(listModels).toHaveBeenCalledWith({
      provider: "opencode",
      forceReload: true,
    });
  });

  it("makes the Claude models Claude Code reports the ones every capability lookup uses", async () => {
    const listModels = vi.fn().mockResolvedValue({
      models: [
        {
          slug: "claude-opus-6",
          name: "Opus 6",
          supportedReasoningEfforts: [{ value: "low" }, { value: "high" }, { value: "max" }],
        },
      ],
      source: "claude.agent-sdk",
    });
    vi.spyOn(nativeApi, "ensureNativeApi").mockReturnValue({
      provider: { listModels },
    } as unknown as NativeApi);
    try {
      await new QueryClient().fetchQuery(providerModelsQueryOptions({ provider: "claudeAgent" }));
      expect(
        getModelCapabilities("claudeAgent", "claude-opus-6").reasoningEffortLevels.map(
          (level) => level.value,
        ),
      ).toEqual(["low", "high", "max"]);
    } finally {
      clearRuntimeModels();
    }
  });
});
