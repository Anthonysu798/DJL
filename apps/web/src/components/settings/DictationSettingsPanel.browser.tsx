import "../../index.css";

import type { DictationStatus } from "@djl/contracts";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
import { page } from "vitest/browser";
import { cleanup, render } from "vitest-browser-react";

import englishCatalog from "../../i18n/locales/en.json";
import { DictationSettingsPanel } from "./DictationSettingsPanel";

const status: DictationStatus = {
  preference: "auto",
  resolvedEngine: "codex",
  language: "auto",
  engines: {
    codex: { state: "ready" },
    apple: {
      state: "needsAssets",
      api: "speechTranscriber",
      locale: "en-US",
      progress: null,
      error: null,
    },
    whisper: {
      state: "runtimeMissing",
      selectedModel: "base",
      runtimeAvailable: true,
      runtimeInstalled: false,
      runtimeSizeBytes: 2_000_000,
      runtimeJob: null,
      models: [
        { id: "tiny", sizeBytes: 77_691_713, installed: false, job: null },
        { id: "base", sizeBytes: 147_951_465, installed: false, job: null },
      ],
    },
  },
};

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  install: vi.fn(),
}));

vi.mock("~/nativeApi", () => {
  const api = {
    dictation: {
      getStatus: mocks.getStatus,
      install: mocks.install,
      cancelInstall: vi.fn(),
      removeModel: vi.fn(),
      transcribe: vi.fn(),
      onEvent: () => () => undefined,
    },
    server: { updateSettings: vi.fn() },
  };
  return { ensureNativeApi: () => api, readNativeApi: () => api };
});

async function renderPanel() {
  mocks.getStatus.mockResolvedValue(status);
  mocks.install.mockResolvedValue(status);
  const i18n = createInstance();
  await i18n.use(initReactI18next).init({
    defaultNS: "common",
    fallbackLng: "en",
    lng: "en",
    interpolation: { escapeValue: false },
    resources: { en: englishCatalog },
  });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <I18nextProvider i18n={i18n}>
        <DictationSettingsPanel />
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

afterEach(async () => {
  await cleanup();
  vi.clearAllMocks();
});

describe("DictationSettingsPanel", () => {
  it("shows the engine in use and each engine's state", async () => {
    await renderPanel();
    await expect.element(page.getByText("Currently using Codex (ChatGPT)")).toBeVisible();
    await expect
      .element(page.getByText("Download the speech model for en-US once (Apple's own download)."))
      .toBeVisible();
    await expect
      .element(page.getByText("Download a model below; the speech engine (1.9 MB) comes with it."))
      .toBeVisible();
    await expect.element(page.getByText("Recommended")).toBeVisible();
  });

  it("downloads the Apple language pack and a Whisper model", async () => {
    await renderPanel();
    await page.getByRole("button", { name: "Download" }).first().click();
    expect(mocks.install).toHaveBeenCalledWith({ kind: "appleAssets" });

    const downloads = page.getByRole("button", { name: "Download" });
    await downloads.nth(2).click();
    expect(mocks.install).toHaveBeenCalledWith({ kind: "whisperModel", modelId: "base" });
  });
});
