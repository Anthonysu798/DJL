import { describe, expect, it } from "vitest";

import {
  WHISPER_MODELS,
  WHISPER_MODELS_REVISION,
  WHISPER_RUNTIMES,
  whisperRuntimePlatform,
} from "./whisperCatalog";

const SHA256 = /^[0-9a-f]{64}$/;

describe("whisper model catalog", () => {
  it("pins every model URL to the Hugging Face revision", () => {
    expect(WHISPER_MODELS_REVISION).toMatch(/^[0-9a-f]{40}$/);
    for (const entry of WHISPER_MODELS) {
      expect(entry.url).toBe(
        `https://huggingface.co/ggerganov/whisper.cpp/resolve/${WHISPER_MODELS_REVISION}/${entry.fileName}`,
      );
    }
  });

  it("serves the same path from hf-mirror.com", () => {
    for (const entry of WHISPER_MODELS) {
      const url = new URL(entry.url);
      const mirror = new URL(entry.mirrorUrl);
      expect(mirror.protocol).toBe("https:");
      expect(mirror.host).toBe("hf-mirror.com");
      expect(mirror.pathname).toBe(url.pathname);
    }
  });

  it("has exact checksums, positive sizes and unique ids", () => {
    for (const entry of WHISPER_MODELS) {
      expect(entry.sha256).toMatch(SHA256);
      expect(Number.isInteger(entry.sizeBytes)).toBe(true);
      expect(entry.sizeBytes).toBeGreaterThan(0);
      expect(entry.fileName).not.toMatch(/\.en\./);
    }
    const ids = WHISPER_MODELS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("whisper runtime catalog", () => {
  it("maps supported platforms and rejects the rest", () => {
    expect(whisperRuntimePlatform("darwin", "arm64")).toBe("darwin-arm64");
    expect(whisperRuntimePlatform("darwin", "x64")).toBe("darwin-x64");
    expect(whisperRuntimePlatform("win32", "x64")).toBe("win32-x64");
    expect(whisperRuntimePlatform("win32", "arm64")).toBeNull();
    expect(whisperRuntimePlatform("linux", "x64")).toBeNull();
    expect(whisperRuntimePlatform("linux", "arm64")).toBeNull();
  });

  it("keys every runtime by its own platform and keeps its executable", () => {
    for (const [platform, entry] of Object.entries(WHISPER_RUNTIMES)) {
      expect(entry.platform).toBe(platform);
      expect(entry.keepFiles).toContain(entry.executable);
      if (entry.sha256 !== null) expect(entry.sha256).toMatch(SHA256);
    }
  });

  it("publishes a verified runtime for every platform", () => {
    for (const entry of Object.values(WHISPER_RUNTIMES)) {
      expect(entry.sha256).toMatch(SHA256);
      expect(entry.sizeBytes).toBeGreaterThan(0);
    }
  });
});
