// FILE: DictationManager.ts
// Purpose: Owns composer dictation: reports each engine's readiness, picks the engine for a clip,
// transcribes it, and runs Apple language-pack / Whisper runtime+model installs in the background.

import { join } from "node:path";

import type {
  DictationAppleStatus,
  DictationCodexStatus,
  DictationEngineId,
  DictationInstallInput,
  DictationInstallJob,
  DictationRemoveModelInput,
  DictationServerSettings,
  DictationStatus,
  DictationTranscribeInput,
  DictationTranscribeResult,
  DictationWhisperStatus,
  WhisperModelId,
} from "@djl/contracts";

import { appleStatusFromHelper, createAppleEngine, type AppleEngine } from "./appleEngine";
import { DictationError, decodeDictationAudio, wavPeakAmplitude, writeTempClip } from "./audio";
import { resolveDictationEngine } from "./resolveEngine";
import { createWhisperEngine, type WhisperEngine } from "./whisperEngine";

const CODEX_MAX_DURATION_MS = 120_000;
const LOCAL_MAX_DURATION_MS = 300_000;
/** Below this peak level (of full scale) a clip is treated as silence. */
const SILENCE_PEAK = 0.008;
const APPLE_STATUS_TTL_MS = 30_000;
const PROGRESS_EMIT_INTERVAL_MS = 200;

export interface DictationContext {
  readonly settings: DictationServerSettings;
  readonly codex: DictationCodexStatus;
}

/** Sends a validated 24 kHz WAV clip to Codex's ChatGPT transcription and returns the text. */
export type CodexTranscriber = (clip: DictationTranscribeInput) => Promise<string>;

type Job = { readonly controller: AbortController; job: DictationInstallJob };

const DEFAULT_CONTEXT: DictationContext = {
  settings: { engine: "auto", whisperModel: "base", language: "auto" },
  codex: { state: "unavailable" },
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message.slice(0, 2_000) : "Something went wrong.";
}

export class DictationManager {
  private context: DictationContext = DEFAULT_CONTEXT;
  private appleCache: { locale: string; at: number; value: DictationAppleStatus } | null = null;
  private appleInstall: Job | null = null;
  private readonly whisperJobs = new Map<"runtime" | WhisperModelId, Job>();
  private readonly busy = new Set<DictationEngineId>();
  private lastProgressEmit = 0;
  private readonly apple: AppleEngine;
  private readonly whisper: WhisperEngine;

  constructor(
    private readonly options: {
      readonly stateDir: string;
      readonly platform: NodeJS.Platform;
      readonly arch: string;
      readonly helperPath: string | null;
      readonly systemLocale: string;
      readonly onStatus: (status: DictationStatus) => void | Promise<void>;
      readonly apple?: AppleEngine;
      readonly whisper?: WhisperEngine;
    },
  ) {
    this.apple =
      options.apple ??
      createAppleEngine({ helperPath: options.helperPath, platform: options.platform });
    this.whisper =
      options.whisper ??
      createWhisperEngine({
        rootDir: join(options.stateDir, "dictation", "whisper"),
        platform: options.platform,
        arch: options.arch,
      });
  }

  private appleLocale(settings: DictationServerSettings): string {
    return settings.language === "auto" ? this.options.systemLocale : settings.language;
  }

  private async appleStatus(settings: DictationServerSettings): Promise<DictationAppleStatus> {
    if (this.appleInstall) {
      const { job } = this.appleInstall;
      const progress = job.totalBytes > 0 ? job.downloadedBytes / job.totalBytes : 0;
      return {
        state: "installing",
        api: this.appleCache?.value.api ?? null,
        locale: this.appleLocale(settings),
        progress,
        error: null,
      };
    }
    const locale = this.appleLocale(settings);
    const cached = this.appleCache;
    if (cached && cached.locale === locale && Date.now() - cached.at < APPLE_STATUS_TTL_MS) {
      return cached.value;
    }
    let value: DictationAppleStatus;
    try {
      value = appleStatusFromHelper(await this.apple.status(locale));
    } catch (error) {
      value = {
        state: "unavailable",
        api: null,
        locale,
        progress: null,
        error: errorMessage(error),
      };
    }
    this.appleCache = { locale, at: Date.now(), value };
    return value;
  }

  private whisperStatus(settings: DictationServerSettings): DictationWhisperStatus {
    const runtimeInstalled = this.whisper.isRuntimeInstalled();
    const models = this.whisper.models.map((model) => ({
      id: model.id,
      sizeBytes: model.sizeBytes,
      installed: this.whisper.isModelInstalled(model.id),
      job: this.whisperJobs.get(model.id)?.job ?? null,
    }));
    const selectedInstalled = models.some(
      (model) => model.id === settings.whisperModel && model.installed,
    );
    return {
      state: !this.whisper.supported
        ? "unsupported"
        : !runtimeInstalled
          ? "runtimeMissing"
          : selectedInstalled
            ? "ready"
            : "noModel",
      selectedModel: settings.whisperModel,
      runtimeAvailable: this.whisper.runtimeAvailable,
      runtimeInstalled,
      runtimeSizeBytes: this.whisper.runtimeSizeBytes,
      runtimeJob: this.whisperJobs.get("runtime")?.job ?? null,
      models,
    };
  }

  async getStatus(context: DictationContext = this.context): Promise<DictationStatus> {
    this.context = context;
    const engines = {
      codex: context.codex,
      apple: await this.appleStatus(context.settings),
      whisper: this.whisperStatus(context.settings),
    };
    return {
      preference: context.settings.engine,
      resolvedEngine: resolveDictationEngine(context.settings.engine, engines),
      language: context.settings.language,
      engines,
    };
  }

  private async emit(force = false): Promise<void> {
    const now = Date.now();
    if (!force && now - this.lastProgressEmit < PROGRESS_EMIT_INTERVAL_MS) return;
    this.lastProgressEmit = now;
    await this.options.onStatus(await this.getStatus());
  }

  async transcribe(
    input: DictationTranscribeInput,
    context: DictationContext,
    codexTranscribe: CodexTranscriber,
    signal: AbortSignal = new AbortController().signal,
  ): Promise<DictationTranscribeResult> {
    const status = await this.getStatus(context);
    const engine = input.engine ?? status.resolvedEngine;
    if (!engine || status.engines[engine].state !== "ready") {
      throw new DictationError(
        "engineUnavailable",
        "Dictation isn't set up yet. Choose an engine in Settings › Dictation.",
      );
    }
    const audio = decodeDictationAudio(input, {
      maxDurationMs: engine === "codex" ? CODEX_MAX_DURATION_MS : LOCAL_MAX_DURATION_MS,
    });
    if (wavPeakAmplitude(audio) < SILENCE_PEAK) {
      throw new DictationError("noSpeech", "No speech was heard in the recording.");
    }
    if (engine === "codex") {
      return { text: (await codexTranscribe(input)).trim(), engine };
    }
    if (this.busy.has(engine)) {
      throw new DictationError("busy", "Another voice note is still being transcribed.");
    }
    this.busy.add(engine);
    const clip = await writeTempClip(join(this.options.stateDir, "dictation", "tmp"), audio);
    try {
      const text =
        engine === "apple"
          ? await this.apple.transcribe(clip.path, this.appleLocale(context.settings), signal)
          : await this.whisper.transcribe({
              wavPath: clip.path,
              modelId: context.settings.whisperModel,
              language: context.settings.language,
              signal,
              durationMs: input.durationMs,
            });
      return { text, engine };
    } finally {
      this.busy.delete(engine);
      await clip.cleanup();
    }
  }

  async install(input: DictationInstallInput, context: DictationContext): Promise<DictationStatus> {
    this.context = context;
    if (input.kind === "appleAssets") this.startAppleInstall(context.settings);
    else this.startWhisperInstall(input.modelId ?? context.settings.whisperModel);
    return this.getStatus(context);
  }

  async cancelInstall(
    input: DictationInstallInput,
    context: DictationContext,
  ): Promise<DictationStatus> {
    if (input.kind === "appleAssets") this.appleInstall?.controller.abort();
    else {
      this.whisperJobs.get(input.modelId ?? context.settings.whisperModel)?.controller.abort();
      this.whisperJobs.get("runtime")?.controller.abort();
    }
    return this.getStatus(context);
  }

  async removeModel(
    input: DictationRemoveModelInput,
    context: DictationContext,
  ): Promise<DictationStatus> {
    if (this.busy.has("whisper") && context.settings.whisperModel === input.modelId) {
      throw new DictationError("busy", "This model is transcribing a voice note right now.");
    }
    this.whisperJobs.get(input.modelId)?.controller.abort();
    await this.whisper.removeModel(input.modelId);
    return this.getStatus(context);
  }

  private startAppleInstall(settings: DictationServerSettings): void {
    if (this.appleInstall) return;
    const controller = new AbortController();
    const job: Job = {
      controller,
      job: { state: "downloading", downloadedBytes: 0, totalBytes: 1_000, error: null },
    };
    this.appleInstall = job;
    void this.apple
      .installAssets(
        this.appleLocale(settings),
        (fraction) => {
          job.job = { ...job.job, downloadedBytes: Math.round(fraction * 1_000) };
          void this.emit();
        },
        controller.signal,
      )
      .catch(() => undefined)
      .finally(() => {
        this.appleInstall = null;
        this.appleCache = null;
        void this.emit(true);
      });
    void this.emit(true);
  }

  private startWhisperInstall(modelId: WhisperModelId): void {
    if (this.whisperJobs.has(modelId)) return;
    const model = this.whisper.models.find((entry) => entry.id === modelId);
    if (!model) return;
    const controller = new AbortController();
    const modelJob: Job = {
      controller,
      job: { state: "downloading", downloadedBytes: 0, totalBytes: model.sizeBytes, error: null },
    };
    this.whisperJobs.set(modelId, modelJob);
    const run = async () => {
      if (!this.whisper.isRuntimeInstalled()) {
        const runtimeJob: Job = {
          controller,
          job: {
            state: "downloading",
            downloadedBytes: 0,
            totalBytes: this.whisper.runtimeSizeBytes ?? 0,
            error: null,
          },
        };
        this.whisperJobs.set("runtime", runtimeJob);
        try {
          await this.whisper.installRuntime(controller.signal, (bytes) => {
            runtimeJob.job = { ...runtimeJob.job, downloadedBytes: bytes };
            void this.emit();
          });
        } finally {
          this.whisperJobs.delete("runtime");
        }
      }
      if (!this.whisper.isModelInstalled(modelId)) {
        await this.whisper.installModel(modelId, controller.signal, (bytes) => {
          modelJob.job = { ...modelJob.job, downloadedBytes: bytes };
          void this.emit();
        });
      }
    };
    void run()
      .then(() => this.whisperJobs.delete(modelId))
      .catch((error: unknown) => {
        if (controller.signal.aborted) this.whisperJobs.delete(modelId);
        else modelJob.job = { ...modelJob.job, state: "error", error: errorMessage(error) };
      })
      .finally(() => void this.emit(true));
    void this.emit(true);
  }
}
