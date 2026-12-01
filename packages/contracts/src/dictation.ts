// FILE: dictation.ts
// Purpose: Schema-only contracts for composer voice dictation and its engines
// (Codex/ChatGPT transcription, Apple on-device speech, local Whisper models).

import { Schema } from "effect";

import { NonNegativeInt, ThreadId, TrimmedNonEmptyString } from "./baseSchemas";

const DICTATION_MAX_AUDIO_BASE64_CHARS = 14_000_000;
const BoundedMessage = Schema.String.check(Schema.isMaxLength(2_000));
const Fraction = Schema.Number.check(Schema.isBetween({ minimum: 0, maximum: 1 }));

export const DictationEngineId = Schema.Literals(["codex", "apple", "whisper"]);
export type DictationEngineId = typeof DictationEngineId.Type;

export const DictationEnginePreference = Schema.Literals(["auto", "codex", "apple", "whisper"]);
export type DictationEnginePreference = typeof DictationEnginePreference.Type;

export const WhisperModelId = Schema.Literals([
  "tiny",
  "base",
  "small",
  "large-v3-turbo-q5_0",
  "large-v3-turbo",
]);
export type WhisperModelId = typeof WhisperModelId.Type;

/** "auto" or a BCP-47 tag such as "en-US" or "zh-Hans". */
export const DictationLanguage = Schema.String.check(
  Schema.isPattern(/^(auto|[a-z]{2,3}(-[A-Za-z0-9]{2,8})*)$/),
  Schema.isMaxLength(35),
);
export type DictationLanguage = typeof DictationLanguage.Type;

export const DictationInstallJob = Schema.Struct({
  state: Schema.Literals(["downloading", "verifying", "installing", "error"]),
  downloadedBytes: NonNegativeInt,
  totalBytes: NonNegativeInt,
  error: Schema.NullOr(BoundedMessage),
});
export type DictationInstallJob = typeof DictationInstallJob.Type;

export const DictationCodexStatus = Schema.Struct({
  state: Schema.Literals(["ready", "signedOut", "apiKeyOnly", "unavailable"]),
});
export type DictationCodexStatus = typeof DictationCodexStatus.Type;

export const DictationAppleApi = Schema.Literals([
  "speechTranscriber",
  "dictationTranscriber",
  "sfSpeech",
]);
export type DictationAppleApi = typeof DictationAppleApi.Type;

export const DictationAppleStatus = Schema.Struct({
  state: Schema.Literals([
    "ready",
    "needsAssets",
    "installing",
    "permissionNeeded",
    "localeUnsupported",
    "unsupported",
    "unavailable",
  ]),
  api: Schema.NullOr(DictationAppleApi),
  locale: Schema.NullOr(TrimmedNonEmptyString.check(Schema.isMaxLength(35))),
  progress: Schema.NullOr(Fraction),
  error: Schema.NullOr(BoundedMessage),
});
export type DictationAppleStatus = typeof DictationAppleStatus.Type;

export const DictationWhisperModelStatus = Schema.Struct({
  id: WhisperModelId,
  sizeBytes: NonNegativeInt,
  installed: Schema.Boolean,
  job: Schema.NullOr(DictationInstallJob),
});
export type DictationWhisperModelStatus = typeof DictationWhisperModelStatus.Type;

export const DictationWhisperStatus = Schema.Struct({
  state: Schema.Literals(["ready", "noModel", "runtimeMissing", "unsupported"]),
  selectedModel: WhisperModelId,
  /** The speech engine for this platform is published and can be downloaded. */
  runtimeAvailable: Schema.Boolean,
  runtimeInstalled: Schema.Boolean,
  runtimeSizeBytes: Schema.NullOr(NonNegativeInt),
  runtimeJob: Schema.NullOr(DictationInstallJob),
  models: Schema.Array(DictationWhisperModelStatus).check(Schema.isMaxLength(16)),
});
export type DictationWhisperStatus = typeof DictationWhisperStatus.Type;

export const DictationStatus = Schema.Struct({
  preference: DictationEnginePreference,
  /** The engine a recording would use right now, or null when none is ready. */
  resolvedEngine: Schema.NullOr(DictationEngineId),
  language: DictationLanguage,
  engines: Schema.Struct({
    codex: DictationCodexStatus,
    apple: DictationAppleStatus,
    whisper: DictationWhisperStatus,
  }),
});
export type DictationStatus = typeof DictationStatus.Type;

export const DictationTranscribeInput = Schema.Struct({
  /** Overrides the resolved engine for this clip (the engine chosen when recording began). */
  engine: Schema.optional(DictationEngineId),
  threadId: Schema.optional(ThreadId),
  cwd: Schema.optional(TrimmedNonEmptyString),
  mimeType: TrimmedNonEmptyString.check(Schema.isMaxLength(100)),
  sampleRateHz: NonNegativeInt,
  durationMs: NonNegativeInt,
  audioBase64: TrimmedNonEmptyString.check(Schema.isMaxLength(DICTATION_MAX_AUDIO_BASE64_CHARS)),
});
export type DictationTranscribeInput = typeof DictationTranscribeInput.Type;

export const DictationTranscribeResult = Schema.Struct({
  text: TrimmedNonEmptyString,
  engine: DictationEngineId,
});
export type DictationTranscribeResult = typeof DictationTranscribeResult.Type;

/** `whisperModel` downloads `modelId` (and the Whisper runtime if missing); `appleAssets` the
 * Apple on-device language pack for the dictation language. */
export const DictationInstallInput = Schema.Struct({
  kind: Schema.Literals(["whisperModel", "appleAssets"]),
  modelId: Schema.optional(WhisperModelId),
});
export type DictationInstallInput = typeof DictationInstallInput.Type;

export const DictationRemoveModelInput = Schema.Struct({ modelId: WhisperModelId });
export type DictationRemoveModelInput = typeof DictationRemoveModelInput.Type;

export const DictationEvent = Schema.Struct({
  type: Schema.Literal("status.updated"),
  status: DictationStatus,
});
export type DictationEvent = typeof DictationEvent.Type;
