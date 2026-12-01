import type { DictationStatus } from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { resolveDictationEngine } from "./resolveEngine";

type Engines = DictationStatus["engines"];

function engines(overrides: {
  codex?: Engines["codex"]["state"];
  apple?: Engines["apple"]["state"];
  whisper?: Engines["whisper"]["state"];
}): Engines {
  return {
    codex: { state: overrides.codex ?? "signedOut" },
    apple: {
      state: overrides.apple ?? "unsupported",
      api: null,
      locale: null,
      progress: null,
      error: null,
    },
    whisper: {
      state: overrides.whisper ?? "noModel",
      selectedModel: "base",
      runtimeAvailable: true,
      runtimeInstalled: false,
      runtimeSizeBytes: null,
      runtimeJob: null,
      models: [],
    },
  };
}

describe("resolveDictationEngine", () => {
  it("auto prefers Codex, then Apple, then an installed Whisper model", () => {
    expect(resolveDictationEngine("auto", engines({ codex: "ready", apple: "ready" }))).toBe(
      "codex",
    );
    expect(resolveDictationEngine("auto", engines({ apple: "ready", whisper: "ready" }))).toBe(
      "apple",
    );
    expect(
      resolveDictationEngine("auto", engines({ apple: "needsAssets", whisper: "ready" })),
    ).toBe("whisper");
    expect(resolveDictationEngine("auto", engines({ codex: "apiKeyOnly" }))).toBeNull();
  });

  it("uses an explicitly chosen engine only when it is ready", () => {
    expect(resolveDictationEngine("whisper", engines({ codex: "ready", whisper: "ready" }))).toBe(
      "whisper",
    );
    expect(resolveDictationEngine("apple", engines({ codex: "ready", apple: "needsAssets" }))).toBe(
      null,
    );
    expect(resolveDictationEngine("codex", engines({ codex: "signedOut", apple: "ready" }))).toBe(
      null,
    );
  });
});
