import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { DictationInstallInput, DictationLanguage } from "./dictation";
import { DEFAULT_SERVER_SETTINGS, ServerSettings } from "./settings";

describe("dictation contracts", () => {
  it("defaults settings to the automatic engine, the base Whisper model and auto language", () => {
    expect(DEFAULT_SERVER_SETTINGS.dictation).toEqual({
      engine: "auto",
      whisperModel: "base",
      language: "auto",
    });
    const decoded = Schema.decodeUnknownSync(ServerSettings)({ dictation: { engine: "apple" } });
    expect(decoded.dictation).toEqual({ engine: "apple", whisperModel: "base", language: "auto" });
  });

  it("accepts auto and BCP-47 languages only", () => {
    const isLanguage = Schema.is(DictationLanguage);
    expect(isLanguage("auto")).toBe(true);
    expect(isLanguage("en-US")).toBe(true);
    expect(isLanguage("zh-Hans")).toBe(true);
    expect(isLanguage("EN")).toBe(false);
    expect(isLanguage("en US")).toBe(false);
    expect(isLanguage("../etc")).toBe(false);
  });

  it("distinguishes Whisper model installs from Apple language-pack installs", () => {
    const decode = Schema.decodeUnknownSync(DictationInstallInput);
    expect(decode({ kind: "whisperModel", modelId: "base" })).toEqual({
      kind: "whisperModel",
      modelId: "base",
    });
    expect(decode({ kind: "appleAssets" })).toEqual({ kind: "appleAssets" });
    expect(() => decode({ kind: "whisperModel", modelId: "huge" })).toThrow();
    expect(() => decode({ kind: "ollama" })).toThrow();
  });
});
