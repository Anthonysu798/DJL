// FILE: whisperEngine.ts
// Purpose: Local Whisper dictation: downloads the pinned whisper.cpp runtime and models on first
// use (verified by size + SHA-256), and transcribes WAV clips with `whisper-cli`.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { dirname, isAbsolute, join, normalize, sep } from "node:path";

import type { WhisperModelId } from "@djl/contracts";
import JSZip from "jszip";

import { DictationError } from "./audio";
import { downloadVerifiedFile } from "./download";
import {
  WHISPER_CPP_VERSION,
  WHISPER_MODELS,
  WHISPER_RUNTIMES,
  whisperRuntimePlatform,
  type WhisperModelEntry,
  type WhisperRuntimeEntry,
} from "./whisperCatalog";

/** whisper-cli takes a bare language code ("en", "zh") or "auto". */
export function whisperLanguageArg(language: string): string {
  if (language === "auto") return "auto";
  return language.split("-")[0]?.toLowerCase() || "auto";
}

/**
 * Whisper writes Chinese in Traditional characters unless nudged; a Simplified prompt keeps
 * Simplified output for zh / zh-Hans / zh-CN (Traditional variants are left alone).
 */
export function whisperPromptArgs(language: string): string[] {
  const lower = language.toLowerCase();
  if (!lower.startsWith("zh") || /^zh-(hant|tw|hk|mo)/.test(lower)) return [];
  return ["--prompt", "以下是普通话的句子，使用简体中文。"];
}

export function whisperThreadCount(cpus = availableParallelism()): number {
  return Math.min(8, Math.max(2, cpus - 2));
}

/** Writes the archive entries listed in `keepFiles` under `destination`, refusing unsafe paths. */
export async function extractRuntimeArchive(
  archive: Uint8Array,
  entry: Pick<WhisperRuntimeEntry, "keepFiles" | "executable">,
  destination: string,
): Promise<void> {
  const zip = await JSZip.loadAsync(archive);
  const keep = new Set(entry.keepFiles);
  let wroteExecutable = false;
  for (const file of Object.values(zip.files)) {
    if (file.dir || !keep.has(file.name)) continue;
    const relative = normalize(file.name);
    if (isAbsolute(relative) || relative.split(sep).includes("..")) {
      throw new Error("The speech engine archive contains an unsafe path.");
    }
    const target = join(destination, relative);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, await file.async("uint8array"));
    if (file.name === entry.executable) wroteExecutable = true;
  }
  if (!wroteExecutable) throw new Error("The speech engine archive is missing whisper-cli.");
}

export function createWhisperEngine(options: {
  readonly rootDir: string;
  readonly platform: NodeJS.Platform;
  readonly arch: string;
  readonly fetchImpl?: typeof fetch;
  /** Test hook: the runtime catalog entry for this machine. */
  readonly runtimeOverride?: WhisperRuntimeEntry | null;
}) {
  const platformKey = whisperRuntimePlatform(options.platform, options.arch);
  const runtime =
    options.runtimeOverride !== undefined
      ? options.runtimeOverride
      : platformKey
        ? WHISPER_RUNTIMES[platformKey]
        : null;
  const runtimeDir = join(options.rootDir, "runtime", WHISPER_CPP_VERSION, platformKey ?? "none");
  const modelsDir = join(options.rootDir, "models");
  const executablePath = runtime ? join(runtimeDir, runtime.executable) : null;
  const modelEntry = (id: WhisperModelId): WhisperModelEntry => {
    const entry = WHISPER_MODELS.find((candidate) => candidate.id === id);
    if (!entry) throw new DictationError("failed", `Unknown Whisper model: ${id}`);
    return entry;
  };
  const modelPath = (id: WhisperModelId) => join(modelsDir, modelEntry(id).fileName);

  return {
    supported: runtime !== null,
    /** The runtime for this machine is published (has a pinned hash) and can be downloaded. */
    runtimeAvailable: runtime !== null && runtime.sha256 !== null && runtime.sizeBytes !== null,
    runtimeSizeBytes: runtime?.sizeBytes ?? null,
    models: WHISPER_MODELS,
    isRuntimeInstalled: () => executablePath !== null && existsSync(executablePath),
    isModelInstalled: (id: WhisperModelId) => existsSync(modelPath(id)),

    async installRuntime(signal: AbortSignal, onProgress: (bytes: number) => void): Promise<void> {
      if (!runtime || runtime.sha256 === null || runtime.sizeBytes === null) {
        throw new DictationError(
          "engineUnavailable",
          "The Whisper speech engine isn't available for this computer yet.",
        );
      }
      const archivePath = join(options.rootDir, "downloads", `whisper-${WHISPER_CPP_VERSION}.zip`);
      await downloadVerifiedFile({
        urls: [runtime.url],
        destination: archivePath,
        sizeBytes: runtime.sizeBytes,
        sha256: runtime.sha256,
        signal,
        onProgress,
        ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
      });
      const staging = `${runtimeDir}.staging`;
      await rm(staging, { recursive: true, force: true });
      try {
        await extractRuntimeArchive(await readFile(archivePath), runtime, staging);
        if (options.platform !== "win32") await chmod(join(staging, runtime.executable), 0o755);
        await rm(runtimeDir, { recursive: true, force: true });
        await mkdir(dirname(runtimeDir), { recursive: true });
        await rename(staging, runtimeDir);
      } finally {
        await rm(staging, { recursive: true, force: true });
        await rm(archivePath, { force: true });
      }
    },

    async installModel(
      id: WhisperModelId,
      signal: AbortSignal,
      onProgress: (bytes: number) => void,
    ): Promise<void> {
      const entry = modelEntry(id);
      await downloadVerifiedFile({
        urls: [entry.url, entry.mirrorUrl],
        destination: modelPath(id),
        sizeBytes: entry.sizeBytes,
        sha256: entry.sha256,
        signal,
        onProgress,
        ...(options.fetchImpl ? { fetchImpl: options.fetchImpl } : {}),
      });
    },

    removeModel: (id: WhisperModelId) => rm(modelPath(id), { force: true }),

    async transcribe(input: {
      readonly wavPath: string;
      readonly modelId: WhisperModelId;
      readonly language: string;
      readonly signal: AbortSignal;
      readonly durationMs: number;
    }): Promise<string> {
      if (!executablePath || !existsSync(executablePath)) {
        throw new DictationError("engineUnavailable", "Download the Whisper speech engine first.");
      }
      const model = modelPath(input.modelId);
      if (!existsSync(model)) {
        throw new DictationError("engineUnavailable", "Download the selected Whisper model first.");
      }
      const outputBase = input.wavPath.replace(/\.wav$/i, "");
      const args = [
        "-m",
        model,
        "-f",
        input.wavPath,
        "-l",
        whisperLanguageArg(input.language),
        ...whisperPromptArgs(input.language),
        "-t",
        String(whisperThreadCount()),
        "-np",
        "-nt",
        "-otxt",
        "-of",
        outputBase,
      ];
      const timeoutMs = Math.max(60_000, input.durationMs * 3);
      await new Promise<void>((resolve, reject) => {
        const child = spawn(executablePath, args, { stdio: "ignore", windowsHide: true });
        const timer = setTimeout(() => child.kill(), timeoutMs);
        const onAbort = () => child.kill();
        input.signal.addEventListener("abort", onAbort, { once: true });
        child.on("error", (error) => {
          clearTimeout(timer);
          reject(
            new DictationError("engineUnavailable", `Whisper could not start: ${error.message}`),
          );
        });
        child.on("close", (code) => {
          clearTimeout(timer);
          input.signal.removeEventListener("abort", onAbort);
          if (input.signal.aborted) reject(new DictationError("cancelled", "Cancelled."));
          else if (code === 0) resolve();
          else reject(new DictationError("failed", `Whisper stopped with exit code ${code}.`));
        });
      });
      const textPath = `${outputBase}.txt`;
      try {
        const text = (await readFile(textPath, "utf8")).replace(/\s+/g, " ").trim();
        if (!text || /^\[(BLANK_AUDIO|SILENCE)\]$/i.test(text)) {
          throw new DictationError("noSpeech", "No speech was heard in the recording.");
        }
        return text;
      } finally {
        await rm(textPath, { force: true });
      }
    },
  };
}

export type WhisperEngine = ReturnType<typeof createWhisperEngine>;
