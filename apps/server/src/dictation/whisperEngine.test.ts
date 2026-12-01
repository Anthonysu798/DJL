import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import JSZip from "jszip";
import { afterEach, describe, expect, it } from "vitest";

import { WHISPER_MODELS } from "./whisperCatalog";
import {
  createWhisperEngine,
  extractRuntimeArchive,
  whisperLanguageArg,
  whisperPromptArgs,
  whisperThreadCount,
} from "./whisperEngine";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "djl-whisper-engine-"));
  dirs.push(dir);
  return dir;
}

async function zipOf(files: Record<string, string>): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [name, contents] of Object.entries(files)) zip.file(name, contents);
  return zip.generateAsync({ type: "uint8array" });
}

describe("whisper engine helpers", () => {
  it("maps languages and thread counts for whisper-cli", () => {
    expect(whisperLanguageArg("auto")).toBe("auto");
    expect(whisperLanguageArg("zh-Hans")).toBe("zh");
    expect(whisperLanguageArg("en-US")).toBe("en");
    expect(whisperPromptArgs("zh-Hans")[0]).toBe("--prompt");
    expect(whisperPromptArgs("zh-CN")).toHaveLength(2);
    expect(whisperPromptArgs("zh-Hant")).toEqual([]);
    expect(whisperPromptArgs("en")).toEqual([]);
    expect(whisperThreadCount(4)).toBe(2);
    expect(whisperThreadCount(10)).toBe(8);
    expect(whisperThreadCount(64)).toBe(8);
  });

  it("extracts only the kept runtime files and requires the CLI", async () => {
    const dir = tempDir();
    const archive = await zipOf({
      "Release/whisper-cli.exe": "cli",
      "Release/ggml.dll": "dll",
      "Release/whisper-bench.exe": "extra",
    });
    await extractRuntimeArchive(
      archive,
      {
        executable: "Release/whisper-cli.exe",
        keepFiles: ["Release/whisper-cli.exe", "Release/ggml.dll"],
      },
      dir,
    );
    expect(existsSync(join(dir, "Release/whisper-cli.exe"))).toBe(true);
    expect(existsSync(join(dir, "Release/ggml.dll"))).toBe(true);
    expect(existsSync(join(dir, "Release/whisper-bench.exe"))).toBe(false);
    await expect(
      extractRuntimeArchive(
        await zipOf({ "other.txt": "x" }),
        { executable: "whisper-cli", keepFiles: ["whisper-cli"] },
        tempDir(),
      ),
    ).rejects.toThrow(/missing whisper-cli/);
  });
});

describe.skipIf(process.platform === "win32")("whisper engine install + transcribe", () => {
  it("downloads and unpacks the runtime, downloads a model, and transcribes with whisper-cli", async () => {
    const root = tempDir();
    // A fake whisper-cli that writes "<-of>.txt" like the real one.
    const cli = `#!${process.execPath}\nconst a=process.argv;const of=a[a.indexOf("-of")+1];require("fs").writeFileSync(of+".txt"," hello from whisper \\n");\n`;
    const archive = await zipOf({ "whisper-cli": cli });
    const archiveSha = createHash("sha256").update(archive).digest("hex");
    const modelBytes = Buffer.from("tiny model");
    const tiny = WHISPER_MODELS.find((model) => model.id === "tiny")!;
    const fetchImpl = (async (url: URL) =>
      new Response(url.hostname === "github.com" ? archive : modelBytes, {
        status: 200,
      })) as unknown as typeof fetch;
    const engine = createWhisperEngine({
      rootDir: root,
      platform: "darwin",
      arch: "arm64",
      fetchImpl,
      runtimeOverride: {
        platform: "darwin-arm64",
        url: "https://github.com/x/whisper-cli-darwin-arm64.zip",
        sha256: archiveSha,
        sizeBytes: archive.length,
        archive: "zip",
        executable: "whisper-cli",
        keepFiles: ["whisper-cli"],
      },
    });
    expect(engine.runtimeAvailable).toBe(true);
    expect(engine.isRuntimeInstalled()).toBe(false);
    await engine.installRuntime(new AbortController().signal, () => {});
    expect(engine.isRuntimeInstalled()).toBe(true);

    // Stand in for a verified model download: place a file with the catalog's name.
    mkdirSync(join(root, "models"), { recursive: true });
    writeFileSync(join(root, "models", tiny.fileName), modelBytes);
    expect(engine.isModelInstalled("tiny")).toBe(true);

    const wavPath = join(root, "clip.wav");
    writeFileSync(wavPath, "RIFF....WAVE");
    const text = await engine.transcribe({
      wavPath,
      modelId: "tiny",
      language: "auto",
      signal: new AbortController().signal,
      durationMs: 1_000,
    });
    expect(text).toBe("hello from whisper");
    expect(existsSync(join(root, "clip.txt"))).toBe(false);
    await engine.removeModel("tiny");
    expect(engine.isModelInstalled("tiny")).toBe(false);
    expect(
      readFileSync(join(root, "runtime", "v1.9.5", "darwin-arm64", "whisper-cli"), "utf8"),
    ).toContain("hello");
  });

  it("is unavailable until the runtime for this computer is published", () => {
    const engine = createWhisperEngine({ rootDir: tempDir(), platform: "linux", arch: "x64" });
    expect(engine.supported).toBe(false);
    expect(engine.runtimeAvailable).toBe(false);
    const unpublished = createWhisperEngine({
      rootDir: tempDir(),
      platform: "darwin",
      arch: "arm64",
      runtimeOverride: {
        platform: "darwin-arm64",
        url: "https://github.com/x.zip",
        sha256: null,
        sizeBytes: null,
        archive: "zip",
        executable: "whisper-cli",
        keepFiles: ["whisper-cli"],
      },
    });
    expect(unpublished.runtimeAvailable).toBe(false);
  });
});
