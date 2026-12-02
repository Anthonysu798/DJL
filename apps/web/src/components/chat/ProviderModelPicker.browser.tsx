import { type ModelSlug, type ProviderKind, type ServerProviderStatus } from "@djl/contracts";
import { page } from "vitest/browser";
import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { ProviderModelPicker } from "./ProviderModelPicker";
import type { ProviderModelOption } from "../../providerModelOptions";

// The desktop app is where local AI setup is offered.
vi.mock("~/env", () => ({ isElectron: true }));

const MODEL_OPTIONS_BY_PROVIDER = {
  claudeAgent: [
    { slug: "claude-opus-4-6", name: "Claude Opus 4.6" },
    { slug: "claude-sonnet-4-6", name: "Claude Sonnet 4.6" },
    { slug: "claude-haiku-4-5", name: "Claude Haiku 4.5" },
  ],
  codex: [
    { slug: "gpt-5-codex", name: "GPT-5 Codex" },
    { slug: "gpt-5.3-codex", name: "GPT-5.3 Codex" },
  ],
  cursor: [
    { slug: "auto", name: "Auto" },
    { slug: "composer-2", name: "Composer 2" },
  ],
  gemini: [
    { slug: "auto-gemini-3", name: "Auto Gemini 3" },
    { slug: "gemini-2.5-pro", name: "Gemini 2.5 Pro" },
  ],
  grok: [
    { slug: "grok-build-0.1", name: "Grok Build 0.1" },
    { slug: "grok-build", name: "Grok 4.3" },
  ],
  kimi: [
    { slug: "kimi-build-0.1", name: "Kimi Build 0.1" },
    { slug: "kimi-build", name: "Kimi 4.3" },
  ],
  iflow: [{ slug: "glm-5", name: "GLM-5" }],
  qwen: [{ slug: "qwen3-coder-plus", name: "Qwen3 Coder Plus" }],
  copilot: [{ slug: "auto", name: "Auto" }],
  codebuddy: [{ slug: "default-model", name: "Auto" }],
  doubao: [{ slug: "ark-code-latest", name: "Ark Code (console model)" }],
  deepseek: [{ slug: "deepseek-v4-pro", name: "DeepSeek V4 Pro" }],
  droid: [
    {
      slug: "gpt-5.6-luna",
      name: "GPT-5.6 Luna",
      description: "0.4x Factory token rate",
    },
    { slug: "custom:GPT-5.6-Luna-0", name: "Custom GPT-5.6 Luna" },
  ],
  kilo: [
    {
      slug: "kilo/kilo-auto/free",
      name: "Kilo Auto Free",
      upstreamProviderId: "kilo",
      upstreamProviderName: "Kilo",
    },
  ],
  opencode: [
    {
      slug: "opencode/nemotron-3-super-free",
      name: "Nemotron 3 Super Free",
      upstreamProviderId: "opencode",
      upstreamProviderName: "OpenCode",
    },
    {
      slug: "openai/gpt-5",
      name: "GPT-5",
      upstreamProviderId: "openai",
      upstreamProviderName: "OpenAI",
    },
  ],
  pi: [
    {
      slug: "anthropic/claude-sonnet-4-5",
      name: "Claude Sonnet 4.5",
      upstreamProviderId: "anthropic",
      upstreamProviderName: "Anthropic",
    },
  ],
  muse: [{ slug: "default", name: "Muse default" }],
  djlCloud: [
    { slug: "claude-sonnet-5", name: "Claude Sonnet 5" },
    { slug: "gpt-5", name: "GPT-5" },
  ],
  localChat: [],
  group: [],
} as const satisfies Record<ProviderKind, ReadonlyArray<ProviderModelOption & { slug: ModelSlug }>>;

const MANY_OPENCODE_MODELS = Array.from({ length: 16 }, (_, index) => ({
  slug: `${index % 2 === 0 ? "openai" : "anthropic"}/model-${index + 1}` as ModelSlug,
  name: `${index % 2 === 0 ? "GPT" : "Claude"} ${index + 1}`,
  upstreamProviderId: index % 2 === 0 ? "openai" : "anthropic",
  upstreamProviderName: index % 2 === 0 ? "OpenAI" : "Anthropic",
})) satisfies ReadonlyArray<ProviderModelOption & { slug: ModelSlug }>;

const OPENCODE_FAVORITE_SORT_MODELS = [
  {
    slug: "anthropic/claude-favorite-sort" as ModelSlug,
    name: "Claude Favorite Sort",
    upstreamProviderId: "anthropic",
    upstreamProviderName: "Anthropic",
  },
  {
    slug: "openai/gpt-favorite-sort" as ModelSlug,
    name: "GPT Favorite Sort",
    upstreamProviderId: "openai",
    upstreamProviderName: "OpenAI",
  },
] satisfies ReadonlyArray<ProviderModelOption & { slug: ModelSlug }>;

const MANY_CURSOR_MODELS = Array.from({ length: 16 }, (_, index) => ({
  slug: `cursor-model-${index + 1}` as ModelSlug,
  name: `${index % 2 === 0 ? "GPT" : "Claude"} Cursor ${index + 1}`,
  upstreamProviderId: index % 2 === 0 ? "openai" : "anthropic",
  upstreamProviderName: index % 2 === 0 ? "OpenAI" : "Anthropic",
})) satisfies ReadonlyArray<ProviderModelOption & { slug: ModelSlug }>;

const CURSOR_FAVORITE_SORT_MODELS = [
  {
    slug: "cursor-claude-favorite-sort" as ModelSlug,
    name: "Claude Cursor Favorite Sort",
    upstreamProviderId: "anthropic",
    upstreamProviderName: "Anthropic",
  },
  {
    slug: "cursor-gpt-favorite-sort" as ModelSlug,
    name: "GPT Cursor Favorite Sort",
    upstreamProviderId: "openai",
    upstreamProviderName: "OpenAI",
  },
] satisfies ReadonlyArray<ProviderModelOption & { slug: ModelSlug }>;

const PI_FAVORITE_SORT_MODELS = [
  {
    slug: "anthropic/claude-pi-favorite-sort" as ModelSlug,
    name: "Claude Pi Favorite Sort",
    upstreamProviderId: "anthropic",
    upstreamProviderName: "Anthropic",
  },
  {
    slug: "openai/gpt-pi-favorite-sort" as ModelSlug,
    name: "GPT Pi Favorite Sort",
    upstreamProviderId: "openai",
    upstreamProviderName: "OpenAI",
  },
] satisfies ReadonlyArray<ProviderModelOption & { slug: ModelSlug }>;

async function mountPicker(props: {
  provider: ProviderKind;
  model: ModelSlug;
  lockedProvider: ProviderKind | null;
  providers?: ReadonlyArray<ServerProviderStatus>;
  loadingModelProviders?: Partial<Record<ProviderKind, boolean>>;
  onSelectionCommitted?: () => void;
  modelOptionsByProvider?: Record<
    ProviderKind,
    ReadonlyArray<ProviderModelOption & { slug: ModelSlug }>
  >;
}) {
  const host = document.createElement("div");
  document.body.append(host);
  const onProviderModelChange = vi.fn();
  const screen = await render(
    <ProviderModelPicker
      provider={props.provider}
      model={props.model}
      lockedProvider={props.lockedProvider}
      modelOptionsByProvider={props.modelOptionsByProvider ?? MODEL_OPTIONS_BY_PROVIDER}
      {...(props.loadingModelProviders
        ? { loadingModelProviders: props.loadingModelProviders }
        : {})}
      {...(props.providers ? { providers: props.providers } : {})}
      {...(props.onSelectionCommitted ? { onSelectionCommitted: props.onSelectionCommitted } : {})}
      onProviderModelChange={onProviderModelChange}
    />,
    { container: host },
  );

  return {
    onProviderModelChange,
    cleanup: async () => {
      await screen.unmount();
      host.remove();
    },
  };
}

describe("ProviderModelPicker", () => {
  it("selects an authenticated DJL Cloud model from the provider submenu", async () => {
    const mounted = await mountPicker({
      provider: "codex",
      model: "gpt-5",
      lockedProvider: null,
      providers: [
        {
          provider: "djlCloud",
          status: "ready",
          available: true,
          authStatus: "authenticated",
          checkedAt: "2026-10-13T00:00:00Z",
        },
      ],
    });
    try {
      await page.getByRole("button").click();
      await page.getByRole("menuitem", { name: "DJL Cloud", exact: true }).hover();
      await page.getByRole("menuitemradio", { name: "Claude Sonnet 5" }).click();
      expect(mounted.onProviderModelChange).toHaveBeenCalledWith("djlCloud", "claude-sonnet-5");
    } finally {
      await mounted.cleanup();
    }
  });

  afterEach(() => {
    document.body.innerHTML = "";
    localStorage.clear();
  });

  it("offers local AI setup under Local, even before Ollama or LM Studio runs", async () => {
    const mounted = await mountPicker({
      provider: "codex",
      model: "gpt-5",
      lockedProvider: null,
      providers: [
        {
          provider: "localChat",
          status: "warning",
          available: false,
          authStatus: "unknown",
          checkedAt: "2026-12-01T00:00:00Z",
        },
        {
          provider: "opencode",
          status: "ready",
          available: true,
          authStatus: "authenticated",
          checkedAt: "2026-12-01T00:00:00Z",
        },
      ],
    });
    try {
      await page.getByRole("button").click();
      await page.getByRole("menuitem", { name: "Local", exact: true }).hover();
      await expect.element(page.getByRole("menuitem", { name: "Set up local AI…" })).toBeVisible();
      // Setup moved off the OpenCode tab with local models.
      await page.getByRole("menuitem", { name: "OpenCode", exact: true }).hover();
      await expect.element(page.getByRole("menuitemradio", { name: "GPT-5" })).toBeVisible();
      expect(document.body.textContent).not.toContain("Set up local AI…");
    } finally {
      await mounted.cleanup();
    }
  });

  it("selects a Local model from the Local submenu", async () => {
    const mounted = await mountPicker({
      provider: "codex",
      model: "gpt-5",
      lockedProvider: null,
      providers: [
        {
          provider: "localChat",
          status: "ready",
          available: true,
          authStatus: "unknown",
          checkedAt: "2026-12-01T00:00:00Z",
        },
      ],
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        localChat: [
          {
            slug: "ollama/qwen3:0.6b",
            name: "qwen3:0.6b",
            processingLocality: "local",
          },
        ],
      },
    });
    try {
      await page.getByRole("button").click();
      await page.getByRole("menuitem", { name: "Local", exact: true }).hover();
      await page.getByRole("menuitemradio", { name: /qwen3:0\.6b/ }).click();
      expect(mounted.onProviderModelChange).toHaveBeenCalledWith("localChat", "ollama/qwen3:0.6b");
    } finally {
      await mounted.cleanup();
    }
  });

  it("opens the authenticated OpenCode catalog from its harness submenu", async () => {
    const mounted = await mountPicker({
      provider: "opencode",
      model: "openai/gpt-5",
      lockedProvider: null,
      providers: [
        {
          provider: "opencode",
          status: "ready",
          available: true,
          authStatus: "authenticated",
          checkedAt: "2026-09-04T00:00:00.000Z",
        },
      ],
    });

    try {
      await page.getByRole("button").click();
      await page.getByRole("menuitem", { name: "OpenCode", exact: true }).hover();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text).toContain("OpenCode");
        expect(text).toContain("Nemotron 3 Super Free");
        expect(text).toContain("OpenAI");
        expect(text).toContain("GPT-5");
        expect(text).not.toContain("Sign in");
      });
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows models directly when the provider is locked mid-thread", async () => {
    const mounted = await mountPicker({
      provider: "claudeAgent",
      model: "claude-opus-4-6",
      lockedProvider: "claudeAgent",
    });

    try {
      await page.getByRole("button").click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text).toContain("Claude Sonnet 4.6");
        expect(text).toContain("Claude Haiku 4.5");
        expect(text).not.toContain("Codex");
      });
    } finally {
      await mounted.cleanup();
    }
  });

  it("dispatches the canonical slug when a model is selected", async () => {
    const mounted = await mountPicker({
      provider: "claudeAgent",
      model: "claude-opus-4-6",
      lockedProvider: "claudeAgent",
    });

    try {
      await page.getByRole("button").click();
      await page.getByRole("menuitemradio", { name: "Claude Sonnet 4.6" }).click();

      expect(mounted.onProviderModelChange).toHaveBeenCalledWith(
        "claudeAgent",
        "claude-sonnet-4-6",
      );
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows live Droid cost multipliers without adding one to BYOK models", async () => {
    const mounted = await mountPicker({
      provider: "droid",
      model: "gpt-5.6-luna",
      lockedProvider: "droid",
    });

    try {
      await page.getByRole("button").click();

      const rows = Array.from(document.querySelectorAll('[role="menuitemradio"]'));
      const pricedRow = rows.find((row) => row.textContent?.includes("GPT-5.6 Luna"));
      const byokRow = rows.find((row) => row.textContent?.includes("Custom GPT-5.6 Luna"));

      expect(pricedRow?.textContent).toContain("0.4×");
      expect(pricedRow?.querySelector('[title="0.4x Factory token rate"]')).not.toBeNull();
      expect(byokRow?.textContent).not.toContain("×");
    } finally {
      await mounted.cleanup();
    }
  });

  it("notifies after a model selection commits so the composer can refocus", async () => {
    const onSelectionCommitted = vi.fn();
    const mounted = await mountPicker({
      provider: "grok",
      model: "grok-build",
      lockedProvider: "grok",
      onSelectionCommitted,
    });

    try {
      await page.getByRole("button").click();
      await page.getByRole("menuitemradio", { name: "Grok 4.3" }).click();

      await vi.waitFor(() => {
        expect(onSelectionCommitted).toHaveBeenCalledTimes(1);
      });
    } finally {
      await mounted.cleanup();
    }
  });

  it("groups upstream OpenCode models by provider label", async () => {
    const mounted = await mountPicker({
      provider: "opencode",
      model: "openai/gpt-5",
      lockedProvider: "opencode",
    });

    try {
      await page.getByRole("button").click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text).toContain("OpenCode");
        expect(text).toContain("Nemotron 3 Super Free");
        expect(text).toContain("OpenAI");
        expect(text).toContain("GPT-5");
      });
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows OpenCode search when the provider has at least fifteen models", async () => {
    const mounted = await mountPicker({
      provider: "opencode",
      model: MANY_OPENCODE_MODELS[0]!.slug,
      lockedProvider: "opencode",
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        opencode: MANY_OPENCODE_MODELS,
      },
    });

    try {
      await page.getByRole("button").click();

      await expect.element(page.getByPlaceholder("Search models or providers")).toBeInTheDocument();
    } finally {
      await mounted.cleanup();
    }
  });

  it("filters OpenCode models by upstream provider name", async () => {
    const mounted = await mountPicker({
      provider: "opencode",
      model: MANY_OPENCODE_MODELS[0]!.slug,
      lockedProvider: "opencode",
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        opencode: MANY_OPENCODE_MODELS,
      },
    });

    try {
      await page.getByRole("button").click();
      await page.getByPlaceholder("Search models or providers").fill("Anthropic");

      await vi.waitFor(() => {
        expect(document.body.textContent ?? "").toContain("Claude 2");
      });

      await expect
        .element(page.getByRole("menuitemradio", { name: "Claude 2" }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("menuitemradio", { name: "GPT 1" }))
        .not.toBeInTheDocument();
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows favourited OpenCode models in their own top category", async () => {
    const mounted = await mountPicker({
      provider: "opencode",
      model: "anthropic/claude-favorite-sort",
      lockedProvider: "opencode",
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        opencode: OPENCODE_FAVORITE_SORT_MODELS,
      },
    });

    try {
      await page.getByRole("button").click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text.indexOf("Anthropic")).toBeLessThan(text.indexOf("OpenAI"));
      });

      await page.getByRole("button", { name: "Add GPT Favorite Sort to favourites" }).click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text.indexOf("Favourites")).toBeLessThan(text.indexOf("Anthropic"));
        expect(text.indexOf("GPT Favorite Sort")).toBeGreaterThan(text.indexOf("Favourites"));
        expect(text.indexOf("GPT Favorite Sort")).toBeLessThan(text.indexOf("Anthropic"));
      });
      await expect
        .element(page.getByRole("menuitemradio", { name: "GPT Favorite Sort" }))
        .toBeInTheDocument();
      expect(
        Array.from(document.querySelectorAll('[role="menuitemradio"]')).filter((element) =>
          element.textContent?.includes("GPT Favorite Sort"),
        ),
      ).toHaveLength(1);
    } finally {
      await mounted.cleanup();
    }
  });

  it("filters Cursor models by upstream provider name", async () => {
    const mounted = await mountPicker({
      provider: "cursor",
      model: MANY_CURSOR_MODELS[0]!.slug,
      lockedProvider: "cursor",
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        cursor: MANY_CURSOR_MODELS,
      },
    });

    try {
      await page.getByRole("button").click();
      await page.getByPlaceholder("Search models or providers").fill("Anthropic");

      await vi.waitFor(() => {
        expect(document.body.textContent ?? "").toContain("Claude Cursor 2");
      });

      await expect
        .element(page.getByRole("menuitemradio", { name: "Claude Cursor 2" }))
        .toBeInTheDocument();
      await expect
        .element(page.getByRole("menuitemradio", { name: "GPT Cursor 1" }))
        .not.toBeInTheDocument();
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows favourited Cursor models in their own top category", async () => {
    const mounted = await mountPicker({
      provider: "cursor",
      model: "cursor-claude-favorite-sort",
      lockedProvider: "cursor",
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        cursor: CURSOR_FAVORITE_SORT_MODELS,
      },
    });

    try {
      await page.getByRole("button").click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text.indexOf("Anthropic")).toBeLessThan(text.indexOf("OpenAI"));
      });

      await page
        .getByRole("button", { name: "Add GPT Cursor Favorite Sort to favourites" })
        .click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text.indexOf("Favourites")).toBeLessThan(text.indexOf("Anthropic"));
        expect(text.indexOf("GPT Cursor Favorite Sort")).toBeGreaterThan(
          text.indexOf("Favourites"),
        );
        expect(text.indexOf("GPT Cursor Favorite Sort")).toBeLessThan(text.indexOf("Anthropic"));
      });
      await expect
        .element(page.getByRole("menuitemradio", { name: "GPT Cursor Favorite Sort" }))
        .toBeInTheDocument();
      expect(
        Array.from(document.querySelectorAll('[role="menuitemradio"]')).filter((element) =>
          element.textContent?.includes("GPT Cursor Favorite Sort"),
        ),
      ).toHaveLength(1);
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows favourited Pi models in their own top category", async () => {
    const mounted = await mountPicker({
      provider: "pi",
      model: "anthropic/claude-pi-favorite-sort",
      lockedProvider: "pi",
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        pi: PI_FAVORITE_SORT_MODELS,
      },
    });

    try {
      await page.getByRole("button").click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text.indexOf("Anthropic")).toBeLessThan(text.indexOf("OpenAI"));
      });

      await page.getByRole("button", { name: "Add GPT Pi Favorite Sort to favourites" }).click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text.indexOf("Favourites")).toBeLessThan(text.indexOf("Anthropic"));
        expect(text.indexOf("GPT Pi Favorite Sort")).toBeGreaterThan(text.indexOf("Favourites"));
        expect(text.indexOf("GPT Pi Favorite Sort")).toBeLessThan(text.indexOf("Anthropic"));
      });
      await expect
        .element(page.getByRole("menuitemradio", { name: "GPT Pi Favorite Sort" }))
        .toBeInTheDocument();
      expect(
        Array.from(document.querySelectorAll('[role="menuitemradio"]')).filter((element) =>
          element.textContent?.includes("GPT Pi Favorite Sort"),
        ),
      ).toHaveLength(1);
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows a loading skeleton instead of fallback models for loading providers", async () => {
    const mounted = await mountPicker({
      provider: "cursor",
      model: "auto",
      lockedProvider: "cursor",
      loadingModelProviders: { cursor: true },
    });

    try {
      await page.getByRole("button").click();

      await expect.element(page.getByLabelText("Loading models")).toBeInTheDocument();
      await expect
        .element(page.getByRole("menuitemradio", { name: "Auto" }))
        .not.toBeInTheDocument();
      await expect
        .element(page.getByRole("menuitemradio", { name: "Composer 2" }))
        .not.toBeInTheDocument();
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows sign-in status for the freshly implemented native harnesses", async () => {
    const mounted = await mountPicker({
      provider: "codex",
      model: "gpt-5-codex",
      lockedProvider: null,
      providers: [
        {
          provider: "codex",
          status: "ready",
          available: true,
          authStatus: "authenticated",
          checkedAt: "2026-04-10T10:00:00.000Z",
        },
        {
          provider: "claudeAgent",
          status: "error",
          available: false,
          authStatus: "unauthenticated",
          checkedAt: "2026-04-10T10:00:00.000Z",
        },
      ],
    });

    try {
      await page.getByRole("button").click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text).toContain("OpenCode");
        expect(text).toContain("Claude Code");
        expect(text).toContain("Sign in");
        expect(text).not.toContain("Unavailable");
      });
    } finally {
      await mounted.cleanup();
    }
  });

  it("shows a Settings action when no authenticated models are available", async () => {
    const mounted = await mountPicker({
      provider: "opencode",
      model: "openai/gpt-5",
      lockedProvider: null,
      modelOptionsByProvider: { ...MODEL_OPTIONS_BY_PROVIDER, opencode: [] },
    });

    try {
      const configureTrigger = page.getByRole("button", { name: "Configure a model" });
      await expect.element(configureTrigger).toBeInTheDocument();
      await configureTrigger.click();

      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text).toContain("Configure a model");
      });
    } finally {
      await mounted.cleanup();
    }
  });

  const CLAUDE_WITH_PLAN_AND_LOCAL = [
    ...MODEL_OPTIONS_BY_PROVIDER.claudeAgent,
    {
      slug: "plan/zai-coding-plan/glm-5.3",
      name: "GLM-5.3",
      upstreamProviderId: "zai-coding-plan",
      upstreamProviderName: "Z.AI Coding Plan",
      supportsToolCalls: true,
    },
    {
      slug: "ollama/qwen2.5-coder:7b",
      name: "qwen2.5-coder:7b",
      upstreamProviderId: "ollama",
      upstreamProviderName: "Local (Ollama)",
      supportsToolCalls: true,
    },
    {
      slug: "ollama/qwen2.5-coder:1.5b",
      name: "qwen2.5-coder:1.5b",
      upstreamProviderId: "ollama",
      upstreamProviderName: "Local (Ollama)",
      supportsToolCalls: false,
    },
  ] as const;

  it("routes a connected coding plan and local Ollama models through Claude Code, in their own groups", async () => {
    const mounted = await mountPicker({
      provider: "claudeAgent",
      model: "claude-opus-4-6",
      lockedProvider: "claudeAgent",
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        claudeAgent: CLAUDE_WITH_PLAN_AND_LOCAL,
      },
    });

    try {
      await page.getByRole("button").click();
      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text).toContain("Z.AI Coding Plan");
        expect(text).toContain("Local (Ollama)");
      });
      // Three or more groups collapse; each plan and the local runtime is its own section.
      await page.getByRole("button", { name: "Local (Ollama)" }).click();
      await page.getByRole("button", { name: "Z.AI Coding Plan" }).click();
      // A model measured unable to call tools is marked, not hidden.
      await expect
        .element(page.getByRole("menuitemradio", { name: /qwen2\.5-coder:1\.5b/ }))
        .toHaveTextContent("Chat only");
      await expect
        .element(page.getByRole("menuitemradio", { name: /qwen2\.5-coder:7b/ }))
        .not.toHaveTextContent("Chat only");

      await page.getByRole("menuitemradio", { name: /GLM-5\.3/ }).click();
      expect(mounted.onProviderModelChange).toHaveBeenCalledWith(
        "claudeAgent",
        "plan/zai-coding-plan/glm-5.3",
      );
      expect(mounted.onProviderModelChange).not.toHaveBeenCalledWith("opencode", expect.anything());
    } finally {
      await mounted.cleanup();
    }
  });

  it("lists local Ollama models under Codex only when Codex has them", async () => {
    const mounted = await mountPicker({
      provider: "codex",
      model: "gpt-5-codex",
      lockedProvider: "codex",
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        codex: [
          ...MODEL_OPTIONS_BY_PROVIDER.codex,
          {
            slug: "ollama/qwen2.5-coder:7b",
            name: "qwen2.5-coder:7b",
            upstreamProviderId: "ollama",
            upstreamProviderName: "Local (Ollama)",
          },
        ],
      },
    });
    try {
      await page.getByRole("button").click();
      await page.getByRole("menuitemradio", { name: /qwen2\.5-coder:7b/ }).click();
      expect(mounted.onProviderModelChange).toHaveBeenCalledWith(
        "codex",
        "ollama/qwen2.5-coder:7b",
      );
    } finally {
      await mounted.cleanup();
    }

    // Disconnecting the plan or removing the model drops it from the next model list.
    const removed = await mountPicker({
      provider: "claudeAgent",
      model: "claude-opus-4-6",
      lockedProvider: "claudeAgent",
    });
    try {
      await page.getByRole("button").click();
      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text).toContain("Claude Sonnet 4.6");
        expect(text).not.toContain("Z.AI Coding Plan");
        expect(text).not.toContain("Local (Ollama)");
      });
    } finally {
      await removed.cleanup();
    }
  });

  it("keeps plan and local models selectable under a signed-out Claude Code, hiding Anthropic models", async () => {
    const mounted = await mountPicker({
      provider: "codex",
      model: "gpt-5-codex",
      lockedProvider: null,
      providers: [
        {
          provider: "claudeAgent",
          status: "ready",
          available: true,
          authStatus: "unauthenticated",
          checkedAt: "2026-11-23T00:00:00.000Z",
        },
      ],
      modelOptionsByProvider: {
        ...MODEL_OPTIONS_BY_PROVIDER,
        claudeAgent: CLAUDE_WITH_PLAN_AND_LOCAL,
      },
    });
    try {
      await page.getByRole("button").click();
      await page.getByRole("menuitem", { name: "Claude Code", exact: true }).hover();
      await vi.waitFor(() => {
        const text = document.body.textContent ?? "";
        expect(text).toContain("Z.AI Coding Plan");
        expect(text).not.toContain("Claude Sonnet 4.6");
      });
    } finally {
      await mounted.cleanup();
    }
  });
});
