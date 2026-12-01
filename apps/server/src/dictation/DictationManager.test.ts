import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DictationStatus } from "@djl/contracts";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { AppleEngine } from "./appleEngine";
import { DictationError } from "./audio";
import { DictationManager, type DictationContext } from "./DictationManager";
import type { WhisperEngine } from "./whisperEngine";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function wavBase64(level: number): string {
  const samples = 2_400;
  const data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++)
    data.writeInt16LE(Math.round(Math.sin(i / 5) * level * 32_000), i * 2);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(24_000, 24);
  header.writeUInt32LE(48_000, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]).toString("base64");
}

const clip = (level = 0.5) => ({
  mimeType: "audio/wav",
  sampleRateHz: 24_000,
  durationMs: 100,
  audioBase64: wavBase64(level),
});

function fakeApple(state: "ready" | "missing" = "ready"): AppleEngine {
  return {
    supported: true,
    status: vi.fn(async () => ({
      available: true,
      api: "speechTranscriber" as const,
      locale: "en-US",
      localeSupported: true,
      assetsInstalled: state === "ready",
      authorization: "notRequired" as const,
    })),
    installAssets: vi.fn(async (_locale: string, onProgress: (fraction: number) => void) =>
      onProgress(1),
    ),
    transcribe: vi.fn(async () => "apple text"),
  };
}

function fakeWhisper(installed: { runtime: boolean; models: string[] }): WhisperEngine {
  return {
    supported: true,
    runtimeAvailable: true,
    runtimeSizeBytes: 10,
    models: [
      { id: "tiny", fileName: "ggml-tiny.bin", url: "", mirrorUrl: "", sizeBytes: 5, sha256: "" },
      { id: "base", fileName: "ggml-base.bin", url: "", mirrorUrl: "", sizeBytes: 7, sha256: "" },
    ],
    isRuntimeInstalled: () => installed.runtime,
    isModelInstalled: (id: string) => installed.models.includes(id),
    installRuntime: vi.fn(async () => {
      installed.runtime = true;
    }),
    installModel: vi.fn(async (id: string) => {
      installed.models.push(id);
    }),
    removeModel: vi.fn(async (id: string) => {
      installed.models = installed.models.filter((model) => model !== id);
    }),
    transcribe: vi.fn(async () => "whisper text"),
  } as unknown as WhisperEngine;
}

function manager(apple: AppleEngine, whisper: WhisperEngine, statuses: DictationStatus[] = []) {
  const stateDir = mkdtempSync(join(tmpdir(), "djl-dictation-manager-"));
  dirs.push(stateDir);
  return new DictationManager({
    stateDir,
    platform: "darwin",
    arch: "arm64",
    helperPath: null,
    systemLocale: "en-US",
    onStatus: (status) => void statuses.push(status),
    apple,
    whisper,
  });
}

const context = (
  overrides: Partial<DictationContext["settings"]> = {},
  codex: DictationContext["codex"]["state"] = "signedOut",
): DictationContext => ({
  settings: { engine: "auto", whisperModel: "base", language: "auto", ...overrides },
  codex: { state: codex },
});

describe("DictationManager", () => {
  it("reports engine states and resolves auto to the first ready engine", async () => {
    const status = await manager(
      fakeApple(),
      fakeWhisper({ runtime: false, models: [] }),
    ).getStatus(context());
    expect(status.engines.apple.state).toBe("ready");
    expect(status.engines.whisper.state).toBe("runtimeMissing");
    expect(status.resolvedEngine).toBe("apple");
    const withCodex = await manager(
      fakeApple(),
      fakeWhisper({ runtime: false, models: [] }),
    ).getStatus(context({}, "ready"));
    expect(withCodex.resolvedEngine).toBe("codex");
  });

  it("sends Codex clips to the Codex transcriber and local clips to the local engine", async () => {
    const apple = fakeApple();
    const whisper = fakeWhisper({ runtime: true, models: ["base"] });
    const subject = manager(apple, whisper);
    const codex = vi.fn(async () => " codex text ");
    expect(await subject.transcribe(clip(), context({}, "ready"), codex)).toEqual({
      text: "codex text",
      engine: "codex",
    });
    expect(await subject.transcribe(clip(), context({ engine: "whisper" }), codex)).toEqual({
      text: "whisper text",
      engine: "whisper",
    });
    expect(await subject.transcribe(clip(), context({ engine: "apple" }), codex)).toEqual({
      text: "apple text",
      engine: "apple",
    });
    expect(codex).toHaveBeenCalledOnce();
  });

  it("treats a silent clip as no speech before calling any engine", async () => {
    const apple = fakeApple();
    const subject = manager(apple, fakeWhisper({ runtime: false, models: [] }));
    await expect(subject.transcribe(clip(0), context(), vi.fn())).rejects.toMatchObject({
      code: "noSpeech",
    });
    expect(apple.transcribe).not.toHaveBeenCalled();
  });

  it("asks the user to set dictation up when no engine is ready", async () => {
    const subject = manager(fakeApple("missing"), fakeWhisper({ runtime: false, models: [] }));
    const error = await subject
      .transcribe(clip(), context(), vi.fn())
      .catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(DictationError);
    expect((error as DictationError).code).toBe("engineUnavailable");
  });

  it("downloads the Whisper runtime together with the first model and reports when done", async () => {
    const statuses: DictationStatus[] = [];
    const whisper = fakeWhisper({ runtime: false, models: [] });
    const subject = manager(fakeApple("missing"), whisper, statuses);
    await subject.install(
      { kind: "whisperModel", modelId: "base" },
      context({ engine: "whisper" }),
    );
    await vi.waitFor(() => expect(statuses.at(-1)?.engines.whisper.state).toBe("ready"));
    expect(whisper.installRuntime).toHaveBeenCalledOnce();
    expect(whisper.installModel).toHaveBeenCalledWith(
      "base",
      expect.anything(),
      expect.any(Function),
    );
    expect(statuses.at(-1)?.resolvedEngine).toBe("whisper");
  });

  it("removes a model", async () => {
    const whisper = fakeWhisper({ runtime: true, models: ["base"] });
    const status = await manager(fakeApple(), whisper).removeModel(
      { modelId: "base" },
      context({ engine: "whisper" }),
    );
    expect(status.engines.whisper.state).toBe("noModel");
  });
});
