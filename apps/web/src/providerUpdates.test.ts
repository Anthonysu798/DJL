// FILE: providerUpdates.test.ts
// Purpose: Covers provider-update filtering shared by notifications and settings.
// Layer: Web utility tests
// Exports: Vitest suites for providerUpdates.ts

import type { ProviderKind, ServerProviderStatus, ServerSettings } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import {
  didProviderUpdateSucceed,
  getVisibleProviderUpdateStatuses,
  isProviderUpdateActive,
  providerUpdateNotificationKey,
  shouldShowProviderUpdateStatus,
} from "./providerUpdates";

function providerStatus(
  provider: ProviderKind,
  overrides: Partial<ServerProviderStatus> = {},
): ServerProviderStatus {
  return {
    provider,
    status: "ready",
    available: true,
    authStatus: "authenticated",
    version: "1.0.0",
    checkedAt: "2026-06-10T10:00:00.000Z",
    versionAdvisory: {
      status: "behind_latest",
      currentVersion: "1.0.0",
      latestVersion: "1.1.0",
      updateCommand: "npm install -g provider@latest",
      canUpdate: true,
      checkedAt: "2026-06-10T10:00:00.000Z",
      message: "Update available.",
    },
    ...overrides,
  };
}

function serverSettings(overrides: Partial<ServerSettings["providers"]> = {}): ServerSettings {
  const provider = {
    enabled: true,
    binaryPath: "",
    customModels: [],
  };

  return {
    enableAssistantStreaming: false,
    enableProviderUpdateChecks: true,
    enableAutomaticProviderUpdates: false,
    importPastChats: true,
    defaultThreadEnvMode: "local",
    addProjectBaseDirectory: "",
    textGenerationModelSelection: { provider: "codex", model: "gpt-5.4-mini" },
    providers: {
      codex: { ...provider, binaryPath: "codex", homePath: "" },
      claudeAgent: { ...provider, binaryPath: "claude", launchArgs: "" },
      cursor: { ...provider, binaryPath: "cursor-agent", apiEndpoint: "" },
      gemini: { ...provider, binaryPath: "gemini" },
      grok: { ...provider, binaryPath: "grok" },
      kimi: { region: "existing", ...provider, binaryPath: "kimi" },
      iflow: { ...provider, binaryPath: "iflow" },
      qwen: { ...provider, binaryPath: "qwen" },
      copilot: { ...provider, binaryPath: "copilot" },
      codebuddy: { ...provider, binaryPath: "codebuddy" },
      doubao: { ...provider, binaryPath: "claude", region: "china" },
      deepseek: { ...provider, binaryPath: "claude" },
      muse: { ...provider, binaryPath: "muse" },
      droid: { ...provider, binaryPath: "droid" },
      kilo: { ...provider, binaryPath: "kilo", serverUrl: "", serverPassword: "" },
      opencode: {
        ...provider,
        binaryPath: "opencode",
        serverUrl: "",
        serverPassword: "",
        experimentalWebSockets: false,
      },
      pi: { ...provider, binaryPath: "pi", agentDir: "" },
      djlCloud: { enabled: true, region: "auto" },
      localChat: { enabled: true },
      ...overrides,
    },
    skills: { disabled: [] },
    dictation: { engine: "auto", whisperModel: "base", language: "auto" },
    voiceAgent: {
      enabled: false,
      speaking: { provider: "system", voiceId: "", voiceName: "", model: "", speed: 1 },
      minimaxRegion: "international",
      hearing: "sameAsSpeaking",
      character: { name: "DJL", style: "friendly", instructions: "" },
      greeting: "",
      callMe: "",
      widget: true,
      wakeWord: true,
    },
    cliAccounts: { accounts: [], active: {}, autoSwitch: true },
  };
}

describe("getVisibleProviderUpdateStatuses", () => {
  it("excludes providers hidden from DJL so unchecked providers do not nag", () => {
    const result = getVisibleProviderUpdateStatuses({
      providers: [providerStatus("codex"), providerStatus("pi")],
      hiddenProviders: ["pi"],
      serverSettings: serverSettings(),
    });

    expect(result.map((provider) => provider.provider)).toEqual(["codex"]);
  });

  it("excludes server-disabled providers", () => {
    const result = getVisibleProviderUpdateStatuses({
      providers: [providerStatus("codex"), providerStatus("pi")],
      serverSettings: serverSettings({
        pi: { enabled: false, binaryPath: "pi", agentDir: "", customModels: [] },
      }),
    });

    expect(result.map((provider) => provider.provider)).toEqual(["codex"]);
  });

  it("waits for server settings before showing provider updates", () => {
    const result = getVisibleProviderUpdateStatuses({
      providers: [providerStatus("codex")],
      serverSettings: null,
    });

    expect(result).toEqual([]);
  });

  it("excludes provider updates when automatic update checks are disabled", () => {
    const result = getVisibleProviderUpdateStatuses({
      providers: [providerStatus("codex")],
      serverSettings: { ...serverSettings(), enableProviderUpdateChecks: false },
    });

    expect(result).toEqual([]);
  });

  it("can narrow notifications to one-click updates while settings keep manual updates visible", () => {
    const manualOnly = providerStatus("pi", {
      versionAdvisory: {
        status: "behind_latest",
        currentVersion: "1.0.0",
        latestVersion: "1.1.0",
        updateCommand: null,
        canUpdate: false,
        checkedAt: "2026-06-10T10:00:00.000Z",
        message: "Update available.",
      },
    });

    expect(
      getVisibleProviderUpdateStatuses({
        providers: [providerStatus("codex"), manualOnly],
        serverSettings: serverSettings(),
      }).map((provider) => provider.provider),
    ).toEqual(["codex", "pi"]);
    expect(
      getVisibleProviderUpdateStatuses({
        providers: [providerStatus("codex"), manualOnly],
        serverSettings: serverSettings(),
        oneClickOnly: true,
      }).map((provider) => provider.provider),
    ).toEqual(["codex"]);
  });
});

describe("providerUpdateNotificationKey", () => {
  it("keys by provider/version and ignores ordering", () => {
    const left = providerUpdateNotificationKey([
      providerStatus("pi", {
        versionAdvisory: {
          ...providerStatus("pi").versionAdvisory!,
          latestVersion: "2.0.0",
        },
      }),
      providerStatus("codex"),
    ]);
    const right = providerUpdateNotificationKey([
      providerStatus("codex"),
      providerStatus("pi", {
        versionAdvisory: {
          ...providerStatus("pi").versionAdvisory!,
          latestVersion: "2.0.0",
        },
      }),
    ]);

    expect(left).toBe(right);
  });
});

describe("shouldShowProviderUpdateStatus", () => {
  it("matches the list filter for hidden and server-disabled providers", () => {
    const codex = providerStatus("codex");
    const hiddenPi = providerStatus("pi");
    const settings = serverSettings({
      codex: { enabled: false, binaryPath: "codex", homePath: "", customModels: [] },
    });

    expect(
      shouldShowProviderUpdateStatus({
        provider: codex,
        hiddenProviderSet: new Set(),
        serverSettings: settings,
      }),
    ).toBe(false);
    expect(
      shouldShowProviderUpdateStatus({
        provider: hiddenPi,
        hiddenProviders: ["pi"],
        serverSettings: serverSettings(),
      }),
    ).toBe(false);
  });
});

describe("isProviderUpdateActive", () => {
  it("only treats queued and running provider updates as active", () => {
    const queuedState = {
      status: "queued",
      startedAt: null,
      finishedAt: null,
      message: null,
      output: null,
    } satisfies NonNullable<ServerProviderStatus["updateState"]>;
    const succeededState = {
      ...queuedState,
      status: "succeeded",
    } satisfies NonNullable<ServerProviderStatus["updateState"]>;

    expect(isProviderUpdateActive(providerStatus("codex", { updateState: queuedState }))).toBe(
      true,
    );
    expect(isProviderUpdateActive(providerStatus("codex", { updateState: succeededState }))).toBe(
      false,
    );
  });
});

describe("didProviderUpdateSucceed", () => {
  const finished = (status: "succeeded" | "failed" | "unchanged") =>
    providerStatus("codex", {
      updateState: { status, startedAt: null, finishedAt: null, message: null, output: null },
    });

  it("accepts only an update the server verified", () => {
    expect(didProviderUpdateSucceed(finished("succeeded"))).toBe(true);
    expect(didProviderUpdateSucceed(finished("failed"))).toBe(false);
    expect(didProviderUpdateSucceed(finished("unchanged"))).toBe(false);
  });

  it("treats a missing provider or update state as a failure", () => {
    expect(didProviderUpdateSucceed(undefined)).toBe(false);
    expect(didProviderUpdateSucceed(providerStatus("codex"))).toBe(false);
  });
});
