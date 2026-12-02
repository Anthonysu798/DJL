import "../../index.css";

import type { LocalModelsSnapshot } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";

import englishCatalog from "../../i18n/locales/en.json";
import { writeLocalModelsBrowserCache } from "../../lib/localModelsBrowserCache";
import { hardwareProfileFixture } from "../../test/localModelsFixture";
import { toastManager } from "../ui/toast";
import { LocalModelsSettingsPanel } from "./LocalModelsSettingsPanel";

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  getSnapshot: vi.fn(),
  removeModel: vi.fn(),
  removeLegacyRuntime: vi.fn(),
  openExternal: vi.fn(),
  refresh: vi.fn(),
  startSetup: vi.fn(),
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
}));

vi.mock("~/env", () => ({ isElectron: true }));

vi.mock("~/nativeApi", () => ({
  ensureNativeApi: () => ({
    dialogs: { confirm: mocks.confirm },
    localModels: {
      getSnapshot: mocks.getSnapshot,
      refresh: mocks.refresh,
      startRuntime: vi.fn(),
      installModel: vi.fn(),
      cancelInstall: vi.fn(),
      startSetup: mocks.startSetup,
      retrySetup: vi.fn(),
      cancelSetup: vi.fn(),
      removeModel: mocks.removeModel,
      removeLegacyRuntime: mocks.removeLegacyRuntime,
      onEvent: () => () => undefined,
    },
    shell: { openExternal: mocks.openExternal },
    server: { getSettings: mocks.getSettings, updateSettings: mocks.updateSettings },
  }),
}));

const installedSnapshot = {
  totalMemoryBytes: 16 * 1024 ** 3,
  hardware: hardwareProfileFixture({ totalMemoryBytes: 16 * 1024 ** 3 }),
  freeDiskBytes: 40 * 1024 ** 3,
  recommendedModelId: null,
  runtimes: [
    {
      runtime: "ollama",
      name: "Ollama",
      state: "running",
      version: "0.12.0",
      endpoint: "http://127.0.0.1:11434",
      detail: null,
      capabilities: {
        canStart: false,
        canInstallModels: true,
        canCancelInstall: true,
        canDeleteModels: true,
      },
    },
    {
      runtime: "lmstudio",
      name: "LM Studio",
      state: "running",
      version: "0.4.0",
      endpoint: "http://127.0.0.1:1234",
      detail: null,
      capabilities: {
        canStart: false,
        canInstallModels: true,
        canCancelInstall: false,
        canDeleteModels: false,
      },
    },
  ],
  recommendations: [],
  installedModels: [
    {
      runtime: "ollama",
      modelId: "qwen3.5:2b-q4_K_M",
      name: "Qwen3.5 2B",
      sizeBytes: 2_040_109_466,
      contextWindowTokens: 32_768,
      supportsToolCalls: true,
    },
    {
      runtime: "lmstudio",
      modelId: "qwen/qwen3.5-2b",
      name: "Qwen3.5 2B (LM Studio)",
      sizeBytes: 2_040_109_466,
      contextWindowTokens: 32_768,
      supportsToolCalls: true,
    },
  ],
  installJobs: [],
  setupJobs: [],
} satisfies LocalModelsSnapshot;

function queryClient() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

async function mount(snapshot: LocalModelsSnapshot = installedSnapshot) {
  writeLocalModelsBrowserCache(snapshot);
  mocks.getSnapshot.mockResolvedValue(snapshot);
  mocks.removeModel.mockResolvedValue(snapshot);
  mocks.refresh.mockResolvedValue(snapshot);
  mocks.removeLegacyRuntime.mockImplementation(async () => {
    const removed = { ...snapshot, legacyRuntime: null };
    mocks.getSnapshot.mockResolvedValue(removed);
    return removed;
  });
  const i18n = createInstance();
  await i18n.use(initReactI18next).init({
    defaultNS: "common",
    fallbackLng: "en",
    lng: "en",
    interpolation: { escapeValue: false },
    resources: { en: englishCatalog },
  });
  return render(
    <QueryClientProvider client={queryClient()}>
      <I18nextProvider i18n={i18n}>
        <LocalModelsSettingsPanel />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

afterEach(async () => {
  await cleanup();
  for (const mock of Object.values(mocks)) mock.mockReset();
});

describe("LocalModelsSettingsPanel installed models", () => {
  it("keeps installed models and their text actions visible outside Advanced", async () => {
    await mount();

    await expect.element(page.getByRole("heading", { name: "On this computer" })).toBeVisible();
    await expect
      .element(page.getByRole("button", { name: "Delete Qwen3.5 2B", exact: true }))
      .toBeVisible();
    await expect.element(page.getByText("Delete", { exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Manage in LM Studio" })).toBeVisible();
  });

  it("explains when an external LM Studio context is too small for tools", async () => {
    const undersizedSnapshot = {
      ...installedSnapshot,
      installedModels: installedSnapshot.installedModels.map((model) =>
        model.runtime === "lmstudio"
          ? {
              ...model,
              modelId: "ibm/granite-4.1-3b",
              name: "Granite 4.1 3B",
              contextWindowTokens: 8_192,
              maxContextWindowTokens: 131_072,
              loadedContextWindowTokens: 8_192,
              toolContextWindowReady: false,
              supportsToolCalls: false,
            }
          : model,
      ),
    } satisfies LocalModelsSnapshot;

    await mount(undersizedSnapshot);

    await expect
      .element(page.getByText("Loaded context: 8K / model maximum: 128K", { exact: true }))
      .toBeVisible();
    await expect
      .element(
        page.getByText(
          "Chat only at the current 8K context. Reload the model with at least 16K to use tools.",
          { exact: true },
        ),
      )
      .toBeVisible();
  });

  it("shows the verified context for an LM Studio model", async () => {
    const readySnapshot = {
      ...installedSnapshot,
      installedModels: installedSnapshot.installedModels.map((model) =>
        model.runtime === "lmstudio"
          ? {
              ...model,
              modelId: "ibm/granite-4.1-3b",
              name: "Granite 4.1 3B",
              contextWindowTokens: 16_384,
              maxContextWindowTokens: 131_072,
              loadedContextWindowTokens: 16_384,
              toolContextWindowReady: true,
              supportsToolCalls: true,
            }
          : model,
      ),
    } satisfies LocalModelsSnapshot;

    await mount(readySnapshot);

    await expect
      .element(page.getByText("Loaded context: 16K / model maximum: 128K", { exact: true }))
      .toBeVisible();
    await expect.element(page.getByText("Installed", { exact: true }).first()).toBeVisible();
  });

  it("does not remove an Ollama model when deletion confirmation is cancelled", async () => {
    mocks.confirm.mockResolvedValue(false);
    await mount();

    await page.getByRole("button", { name: "Delete Qwen3.5 2B", exact: true }).click();

    expect(mocks.confirm).toHaveBeenCalledWith("Delete Qwen3.5 2B from Ollama?");
    expect(mocks.removeModel).not.toHaveBeenCalled();
  });

  it("keeps deletion unavailable while Ollama is stopped", async () => {
    const stoppedSnapshot = {
      ...installedSnapshot,
      runtimes: installedSnapshot.runtimes.map((runtime) =>
        runtime.runtime === "ollama"
          ? {
              ...runtime,
              state: "stopped" as const,
              capabilities: { ...runtime.capabilities, canDeleteModels: false },
            }
          : runtime,
      ),
    } satisfies LocalModelsSnapshot;

    await mount(stoppedSnapshot);

    const deleteButton = page.getByRole("button", {
      name: "Delete Qwen3.5 2B",
      exact: true,
    });
    await expect.element(deleteButton).toBeDisabled();
    await expect.element(page.getByText("Start Ollama first", { exact: true })).toBeVisible();
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(mocks.removeModel).not.toHaveBeenCalled();
  });

  it("removes the exact Ollama model after deletion confirmation", async () => {
    mocks.confirm.mockResolvedValue(true);
    await mount();

    await page.getByRole("button", { name: "Delete Qwen3.5 2B", exact: true }).click();

    expect(mocks.removeModel).toHaveBeenCalledWith({
      runtime: "ollama",
      modelId: "qwen3.5:2b-q4_K_M",
    });
  });

  it("shows deletion pending state and prevents a duplicate removal", async () => {
    mocks.confirm.mockResolvedValue(true);
    let completeRemoval: ((value: LocalModelsSnapshot) => void) | undefined;
    await mount();
    mocks.removeModel.mockImplementation(
      () =>
        new Promise<LocalModelsSnapshot>((resolve) => {
          completeRemoval = resolve;
        }),
    );

    await page.getByRole("button", { name: "Delete Qwen3.5 2B", exact: true }).click();

    await vi.waitFor(() => expect(mocks.removeModel).toHaveBeenCalledOnce());
    const deleting = page.getByRole("button", { name: "Delete Qwen3.5 2B", exact: true });
    await expect.element(deleting).toBeDisabled();
    await expect.element(page.getByText("Deleting…", { exact: true })).toBeVisible();
    expect(mocks.removeModel).toHaveBeenCalledOnce();

    completeRemoval?.(installedSnapshot);
  });

  it("does not duplicate the installed-model manager inside Advanced", async () => {
    await mount();

    await page.getByRole("button", { name: "Advanced" }).click();

    await expect
      .element(page.getByText("Manage installed models", { exact: true }))
      .not.toBeInTheDocument();
  });

  it("no longer offers local models inside Claude Code, Codex or OpenCode", async () => {
    await mount();
    await expect.element(page.getByText("On this computer")).toBeVisible();
    expect(document.body.textContent).not.toContain("Use local models with");
  });
});

describe("LocalModelsSettingsPanel Ollama setup", () => {
  const recommendation = {
    id: "qwen3.5-2b",
    name: "Qwen3.5 2B",
    description: "Small and fast",
    supportsToolCalls: false,
    minimumMemoryBytes: 4 * 1024 ** 3,
    sources: [
      { runtime: "ollama", modelId: "qwen3.5:2b-q4_K_M", estimatedDownloadBytes: 2 * 1024 ** 3 },
    ],
  };
  const withOllama = (state: "not_installed" | "stopped" | "running") =>
    ({
      ...installedSnapshot,
      recommendedModelId: "qwen3.5-2b",
      recommendations: [recommendation],
      installedModels: [],
      runtimes: installedSnapshot.runtimes.map((runtime) =>
        runtime.runtime === "ollama" ? { ...runtime, state } : runtime,
      ),
    }) as unknown as LocalModelsSnapshot;

  it.each([
    ["stopped", /DJL starts Ollama/],
    ["running", null],
  ] as const)("leads with one install button when Ollama is %s", async (state, hint) => {
    await mount(withOllama(state));
    if (hint) await expect.element(page.getByText(hint)).toBeVisible();
    const action = page.getByRole("button", { name: "Install Qwen3.5 2B", exact: true });
    await expect.element(action).toBeVisible();
    await action.click();
    // One setup job starts the user's Ollama when needed and pulls the model through it.
    await expect
      .poll(() => mocks.startSetup.mock.calls[0]?.[0])
      .toEqual({ recommendationId: "qwen3.5-2b", useCase: "general" });
  });

  it("links to Ollama's download page instead of installing Ollama itself", async () => {
    const addToast = vi.spyOn(toastManager, "add");
    await mount(withOllama("not_installed"));
    await expect
      .element(page.getByRole("button", { name: "Install Qwen3.5 2B", exact: true }))
      .not.toBeInTheDocument();

    await page.getByRole("button", { name: "Install Ollama" }).first().click();
    expect(mocks.openExternal).toHaveBeenCalledWith("https://ollama.com/download");

    await page.getByRole("button", { name: "Check again" }).click();
    await expect.poll(() => mocks.refresh.mock.calls.length).toBe(1);
    // A re-check only looks again; it must not claim Ollama is now installed.
    expect(addToast).not.toHaveBeenCalled();
    expect(mocks.startSetup).not.toHaveBeenCalled();
    addToast.mockRestore();
  });

  it("offers each runtime's download page under Advanced", async () => {
    await mount({
      ...withOllama("not_installed"),
      runtimes: installedSnapshot.runtimes.map((runtime) => ({
        ...runtime,
        state: "not_installed" as const,
      })),
    });
    await page.getByRole("button", { name: "Advanced" }).click();
    await page.getByRole("button", { name: "Install LM Studio" }).click();
    expect(mocks.openExternal).toHaveBeenCalledWith("https://lmstudio.ai");
    expect(document.body.textContent).not.toContain("Install & start");
  });

  it("shows the install link when setup stopped because no runtime is installed", async () => {
    await mount({
      ...withOllama("not_installed"),
      setupJobs: [
        {
          id: "setup-1",
          runtime: "ollama",
          useCase: "general",
          recommendationId: "qwen3.5-2b",
          modelId: "qwen3.5:2b-q4_K_M",
          state: "failed",
          reason: "runtime_not_installed",
          downloadedBytes: 0,
          totalBytes: null,
          message: "Install Ollama from https://ollama.com/download, then try again.",
          startedAt: "2026-12-01T12:00:00.000Z",
          finishedAt: "2026-12-01T12:00:01.000Z",
        },
      ],
    });
    await expect
      .element(page.getByText("Install Ollama from https://ollama.com/download, then try again."))
      .toBeVisible();
    await page.getByRole("button", { name: "Install Ollama" }).first().click();
    expect(mocks.openExternal).toHaveBeenCalledWith("https://ollama.com/download");
  });
});

describe("LocalModelsSettingsPanel DJL's old Ollama", () => {
  const withLegacy = (running: boolean) =>
    ({
      ...installedSnapshot,
      legacyRuntime: { present: true, running, bytes: Math.round(3.5 * 1024 ** 3) },
    }) satisfies LocalModelsSnapshot;

  it("says what the old copy is, its size, and that it is still running", async () => {
    await mount(withLegacy(true));
    await expect.element(page.getByText("DJL’s old copy of Ollama")).toBeVisible();
    await expect.element(page.getByText(/3\.5 GB/)).toBeVisible();
    await expect.element(page.getByText(/your own Ollama can’t see these models/i)).toBeVisible();
    await expect.element(page.getByText(/still running/i)).toBeVisible();
  });

  it("removes nothing until the removal is confirmed", async () => {
    mocks.confirm.mockResolvedValue(false);
    await mount(withLegacy(false));
    await expect.element(page.getByText(/still running/i)).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Remove DJL’s old copy of Ollama" }).click();
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(mocks.removeLegacyRuntime).not.toHaveBeenCalled();
  });

  it("removes the old copy after confirmation and refreshes", async () => {
    mocks.confirm.mockResolvedValue(true);
    await mount(withLegacy(true));
    await page.getByRole("button", { name: "Remove DJL’s old copy of Ollama" }).click();
    await expect.poll(() => mocks.removeLegacyRuntime.mock.calls.length).toBe(1);
    await expect.element(page.getByText("DJL’s old copy of Ollama")).not.toBeInTheDocument();
  });

  it("shows no card when there is no old copy", async () => {
    await mount({ ...installedSnapshot, legacyRuntime: null });
    await expect.element(page.getByText("On this computer")).toBeVisible();
    expect(document.body.textContent).not.toContain("DJL’s old copy of Ollama");
  });
});
