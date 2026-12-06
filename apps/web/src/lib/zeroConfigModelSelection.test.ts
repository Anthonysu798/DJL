import type { ProviderKind, ServerProviderStatus } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import {
  isOpenCodeTheOnlyReadyRemoteProvider,
  replacementForUnavailableCodexDefault,
  resolveZeroConfigReportedModels,
  selectZeroConfigModel,
  type ZeroConfigLocalModelsState,
  type ZeroConfigModelSelectionInput,
} from "./zeroConfigModelSelection";

function providerStatus(
  provider: ProviderKind,
  overrides: Partial<ServerProviderStatus> = {},
): ServerProviderStatus {
  return {
    provider,
    status: "ready",
    available: true,
    authStatus: "authenticated",
    checkedAt: "2026-07-28T00:00:00.000Z",
    ...overrides,
  };
}

const RUNNING_LOCAL_MODEL: ZeroConfigLocalModelsState = {
  runtimes: [{ runtime: "ollama", state: "running" }],
  installedModels: [{ runtime: "ollama", modelId: "qwen3-coder:30b" }],
};

function input(
  overrides: Partial<ZeroConfigModelSelectionInput> = {},
): ZeroConfigModelSelectionInput {
  return {
    modelOptionsByProvider: {},
    providerStatuses: [],
    openCodeProviders: [],
    localModels: null,
    ...overrides,
  };
}

describe("selectZeroConfigModel", () => {
  it("keeps the selected cloud model instead of replacing it with a CLI model", () => {
    expect(
      selectZeroConfigModel(
        input({
          currentSelection: { provider: "djlCloud", modelSlug: "cloud-live" },
          providerStatuses: [providerStatus("codex"), providerStatus("djlCloud")],
          modelOptionsByProvider: {
            codex: [{ slug: "gpt-5" }],
            djlCloud: [{ slug: "cloud-live", processingLocality: "remote" }],
          },
        }),
      ),
    ).toEqual({
      kind: "selected",
      provider: "djlCloud",
      modelSlug: "cloud-live",
      source: "current",
    });
  });
  it("preserves a healthy current selection before applying fallback order", () => {
    expect(
      selectZeroConfigModel(
        input({
          currentSelection: { provider: "claudeAgent", modelSlug: "claude-sonnet" },
          providerStatuses: [providerStatus("codex"), providerStatus("claudeAgent")],
          modelOptionsByProvider: {
            codex: [{ slug: "gpt-5", processingLocality: "remote" }],
            claudeAgent: [{ slug: "claude-sonnet", processingLocality: "remote" }],
          },
        }),
      ),
    ).toEqual({
      kind: "selected",
      provider: "claudeAgent",
      modelSlug: "claude-sonnet",
      source: "current",
    });
  });

  it("drops an unhealthy current selection and chooses a connected remote model", () => {
    expect(
      selectZeroConfigModel(
        input({
          currentSelection: { provider: "claudeAgent", modelSlug: "claude-sonnet" },
          providerStatuses: [
            providerStatus("claudeAgent", { available: false, status: "error" }),
            providerStatus("codex"),
          ],
          modelOptionsByProvider: {
            claudeAgent: [{ slug: "claude-sonnet", processingLocality: "remote" }],
            codex: [{ slug: "gpt-5", processingLocality: "remote" }],
          },
        }),
      ),
    ).toEqual({
      kind: "selected",
      provider: "codex",
      modelSlug: "gpt-5",
      source: "remote",
    });
  });

  it("prefers a connected remote model over an installed and running local model", () => {
    expect(
      selectZeroConfigModel(
        input({
          providerStatuses: [providerStatus("claudeAgent"), providerStatus("localChat")],
          localModels: RUNNING_LOCAL_MODEL,
          modelOptionsByProvider: {
            claudeAgent: [{ slug: "claude-sonnet", processingLocality: "remote" }],
            localChat: [{ slug: "ollama/qwen3-coder:30b", processingLocality: "local" }],
          },
        }),
      ),
    ).toMatchObject({ provider: "claudeAgent", modelSlug: "claude-sonnet", source: "remote" });
  });

  it("requires the matching OpenCode upstream provider to be connected", () => {
    expect(
      selectZeroConfigModel(
        input({
          providerStatuses: [providerStatus("opencode")],
          openCodeProviders: [
            { id: "openrouter", connected: false },
            { id: "anthropic", connected: true },
          ],
          modelOptionsByProvider: {
            opencode: [
              {
                slug: "openrouter/gpt-5",
                upstreamProviderId: "openrouter",
                processingLocality: "remote",
              },
              {
                slug: "anthropic/claude-sonnet",
                upstreamProviderId: "anthropic",
                processingLocality: "remote",
              },
            ],
          },
        }),
      ),
    ).toMatchObject({
      provider: "opencode",
      modelSlug: "anthropic/claude-sonnet",
      source: "remote",
    });
  });

  it("chooses Local only when no remote provider is ready and a local model is installed", () => {
    const localOnly = input({
      providerStatuses: [
        providerStatus("codex", { available: false, status: "error" }),
        providerStatus("localChat"),
      ],
      localModels: RUNNING_LOCAL_MODEL,
      modelOptionsByProvider: {
        codex: [{ slug: "gpt-5", processingLocality: "remote" }],
        localChat: [{ slug: "ollama/qwen3-coder:30b", processingLocality: "local" }],
      },
    });
    expect(selectZeroConfigModel(localOnly)).toEqual({
      kind: "selected",
      provider: "localChat",
      modelSlug: "ollama/qwen3-coder:30b",
      source: "local",
    });
    expect(
      selectZeroConfigModel({
        ...localOnly,
        providerStatuses: [providerStatus("codex"), providerStatus("localChat")],
      }),
    ).toMatchObject({ provider: "codex", source: "remote" });
  });

  it("never picks Local for a Work draft, even when Local is the only ready model", () => {
    expect(
      selectZeroConfigModel(
        input({
          providerStatuses: [providerStatus("localChat")],
          localModels: RUNNING_LOCAL_MODEL,
          modelOptionsByProvider: {
            localChat: [{ slug: "ollama/qwen3-coder:30b", processingLocality: "local" }],
          },
          currentSelection: { provider: "localChat", modelSlug: "ollama/qwen3-coder:30b" },
          excludedProviders: ["localChat"],
        }),
      ),
    ).toEqual({ kind: "no-model", reason: "catalog-empty" });
  });

  it("can select an installed local model before Local's model list arrives", () => {
    expect(
      selectZeroConfigModel(
        input({
          providerStatuses: [providerStatus("localChat")],
          localModels: RUNNING_LOCAL_MODEL,
        }),
      ),
    ).toMatchObject({
      provider: "localChat",
      modelSlug: "ollama/qwen3-coder:30b",
      source: "local",
    });
  });

  it("never picks a local model under Claude Code, Codex or OpenCode", () => {
    expect(
      selectZeroConfigModel(
        input({
          providerStatuses: [providerStatus("opencode"), providerStatus("localChat")],
          openCodeProviders: [{ id: "ollama", connected: true }],
          localModels: RUNNING_LOCAL_MODEL,
          modelOptionsByProvider: {
            opencode: [
              {
                slug: "ollama/qwen3-coder:30b",
                upstreamProviderId: "ollama",
                processingLocality: "remote",
              },
            ],
          },
        }),
      ),
    ).toMatchObject({ provider: "localChat", modelSlug: "ollama/qwen3-coder:30b" });
  });

  it("does not treat a local catalog entry as available before installation", () => {
    expect(
      selectZeroConfigModel(
        input({
          providerStatuses: [providerStatus("localChat")],
          localModels: {
            runtimes: [{ runtime: "ollama", state: "running" }],
            installedModels: [],
          },
          modelOptionsByProvider: {
            localChat: [{ slug: "ollama/qwen3-coder:30b", processingLocality: "local" }],
          },
        }),
      ),
    ).toEqual({ kind: "no-model", reason: "local-model-not-installed" });
  });

  it("does not treat an installed model as available while its runtime is stopped", () => {
    expect(
      selectZeroConfigModel(
        input({
          providerStatuses: [providerStatus("localChat")],
          localModels: {
            runtimes: [{ runtime: "ollama", state: "stopped" }],
            installedModels: [{ runtime: "ollama", modelId: "qwen3-coder:30b" }],
          },
        }),
      ),
    ).toEqual({ kind: "no-model", reason: "local-runtime-not-ready" });
  });

  it("uses a fixed provider priority and then preserves catalog order", () => {
    const result = selectZeroConfigModel(
      input({
        providerStatuses: [providerStatus("codex"), providerStatus("claudeAgent")],
        modelOptionsByProvider: {
          claudeAgent: [{ slug: "claude-first", processingLocality: "remote" }],
          codex: [
            { slug: "gpt-catalog-first", processingLocality: "remote" },
            { slug: "gpt-catalog-second", processingLocality: "remote" },
          ],
        },
      }),
    );

    expect(result).toMatchObject({
      provider: "codex",
      modelSlug: "gpt-catalog-first",
      source: "remote",
    });
  });

  describe("when the provider reports the models its login can use", () => {
    // A ChatGPT-login Codex lists only the models that account may run. DJL's built-in catalog
    // starts with GPT-6 Astra, which Codex rejects for ChatGPT accounts, so a fresh profile's
    // first chat failed.
    const codexOptions = [
      { slug: "gpt-6-astra" },
      { slug: "gpt-5.5" },
      { slug: "gpt-6-luna" },
      { slug: "gpt-5.6-luna" },
    ];
    const reported = { codex: ["gpt-6-luna", "gpt-5.6-luna"] };

    it("picks a reported model over a catalog model the login can't use", () => {
      expect(
        selectZeroConfigModel(
          input({
            currentSelection: { provider: "opencode", modelSlug: "openai/gpt-5" },
            providerStatuses: [providerStatus("codex")],
            modelOptionsByProvider: { codex: codexOptions },
            runtimeModelSlugsByProvider: reported,
          }),
        ),
      ).toEqual({ kind: "selected", provider: "codex", modelSlug: "gpt-6-luna", source: "remote" });
    });

    it("keeps a thread or project model the provider doesn't list, since it may still run", () => {
      // Codex hides some models it accepts; only the automatic fallback is limited to its list.
      expect(
        selectZeroConfigModel(
          input({
            currentSelection: { provider: "codex", modelSlug: "gpt-5.5" },
            providerStatuses: [providerStatus("codex")],
            modelOptionsByProvider: { codex: codexOptions },
            runtimeModelSlugsByProvider: reported,
          }),
        ),
      ).toEqual({ kind: "selected", provider: "codex", modelSlug: "gpt-5.5", source: "current" });
    });

    it("keeps a custom model the user added, even when the provider doesn't report it", () => {
      expect(
        selectZeroConfigModel(
          input({
            currentSelection: { provider: "codex", modelSlug: "my-proxy-model" },
            providerStatuses: [providerStatus("codex")],
            modelOptionsByProvider: {
              codex: [...codexOptions, { slug: "my-proxy-model", isCustom: true }],
            },
            runtimeModelSlugsByProvider: reported,
          }),
        ),
      ).toMatchObject({ modelSlug: "my-proxy-model", source: "current" });
    });

    it("falls back to the catalog order when the provider reported nothing", () => {
      expect(
        selectZeroConfigModel(
          input({
            providerStatuses: [providerStatus("codex")],
            modelOptionsByProvider: { codex: codexOptions },
            runtimeModelSlugsByProvider: { codex: [] },
          }),
        ),
      ).toMatchObject({ provider: "codex", modelSlug: "gpt-6-astra" });
    });
  });

  it("returns an explicit reason when no catalog or installed model exists", () => {
    expect(selectZeroConfigModel(input())).toEqual({ kind: "no-model", reason: "catalog-empty" });
  });
});

describe("isOpenCodeTheOnlyReadyRemoteProvider", () => {
  it("is true when no other provider the automatic default can pick is ready", () => {
    expect(isOpenCodeTheOnlyReadyRemoteProvider([providerStatus("opencode")])).toBe(true);
    expect(
      isOpenCodeTheOnlyReadyRemoteProvider([
        providerStatus("opencode"),
        providerStatus("localChat"),
        providerStatus("codex", { authStatus: "unauthenticated" }),
        providerStatus("claudeAgent", { available: false }),
        // The automatic default never picks Kimi, so it cannot stand in for OpenCode.
        providerStatus("kimi"),
      ]),
    ).toBe(true);
  });

  it("is true when only Pi or DJL Cloud is also ready, since their models load only when chosen", () => {
    expect(
      isOpenCodeTheOnlyReadyRemoteProvider([providerStatus("opencode"), providerStatus("pi")]),
    ).toBe(true);
    expect(
      isOpenCodeTheOnlyReadyRemoteProvider([
        providerStatus("opencode"),
        providerStatus("djlCloud"),
      ]),
    ).toBe(true);
  });

  it("is false when another remote provider is ready or OpenCode is not", () => {
    expect(
      isOpenCodeTheOnlyReadyRemoteProvider([providerStatus("opencode"), providerStatus("codex")]),
    ).toBe(false);
    expect(
      isOpenCodeTheOnlyReadyRemoteProvider([
        providerStatus("opencode", { available: false }),
        providerStatus("localChat"),
      ]),
    ).toBe(false);
    expect(isOpenCodeTheOnlyReadyRemoteProvider([])).toBe(false);
  });
});

describe("resolveZeroConfigReportedModels", () => {
  const idle = { fetching: false, modelCount: 0, dataUpdatedAt: 0, errorUpdatedAt: 0 };

  it("asks only when the automatic pick falls back to Codex's catalog", () => {
    expect(resolveZeroConfigReportedModels({ ...idle, needed: false, requestedAt: null })).toBe(
      "not-needed",
    );
    expect(resolveZeroConfigReportedModels({ ...idle, needed: true, requestedAt: null })).toBe(
      "request",
    );
  });

  it("uses a list that is already there", () => {
    expect(
      resolveZeroConfigReportedModels({ ...idle, needed: true, requestedAt: null, modelCount: 2 }),
    ).toBe("listed");
  });

  it("waits for the answer, ignoring an empty list from before it asked", () => {
    expect(
      resolveZeroConfigReportedModels({ ...idle, needed: true, requestedAt: 100, fetching: true }),
    ).toBe("wait");
    expect(
      resolveZeroConfigReportedModels({
        ...idle,
        needed: true,
        requestedAt: 100,
        dataUpdatedAt: 50,
      }),
    ).toBe("wait");
  });

  it("reports unavailable when the answer is an error or an empty list", () => {
    expect(
      resolveZeroConfigReportedModels({
        ...idle,
        needed: true,
        requestedAt: 100,
        errorUpdatedAt: 120,
      }),
    ).toBe("unavailable");
    expect(
      resolveZeroConfigReportedModels({
        ...idle,
        needed: true,
        requestedAt: 100,
        dataUpdatedAt: 120,
      }),
    ).toBe("unavailable");
  });
});

describe("replacementForUnavailableCodexDefault", () => {
  const reportedSlugs = ["gpt-6-luna", "gpt-5.6-luna"];

  it("replaces a saved GPT-6 Astra that Codex doesn't list with its first model", () => {
    expect(
      replacementForUnavailableCodexDefault({
        model: "gpt-6-astra",
        isCustom: false,
        reportedSlugs,
      }),
    ).toBe("gpt-6-luna");
  });

  it("leaves everything else alone", () => {
    expect(
      replacementForUnavailableCodexDefault({
        model: "gpt-6-astra",
        isCustom: true,
        reportedSlugs,
      }),
    ).toBeNull();
    expect(
      replacementForUnavailableCodexDefault({
        model: "gpt-6-astra",
        isCustom: false,
        reportedSlugs: ["gpt-6-astra", ...reportedSlugs],
      }),
    ).toBeNull();
    expect(
      replacementForUnavailableCodexDefault({
        model: "gpt-6-astra",
        isCustom: false,
        reportedSlugs: [],
      }),
    ).toBeNull();
    expect(
      replacementForUnavailableCodexDefault({ model: "gpt-5.5", isCustom: false, reportedSlugs }),
    ).toBeNull();
  });
});
