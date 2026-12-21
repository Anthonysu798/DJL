// FILE: voice.ts
// Purpose: The voice agent's settings and the messages its settings page sends: keys, voices,
// samples and "Try it". Keys go in, only their last four characters ever come back out.

import { Schema } from "effect";
import { ThreadId, TrimmedNonEmptyString } from "./baseSchemas";
import { ModelSelection } from "./orchestration";

export const VOICE_SPEAKING_PROVIDERS = ["system", "minimax", "elevenlabs"] as const;
export const VoiceSpeakingProvider = Schema.Literals(VOICE_SPEAKING_PROVIDERS);
export type VoiceSpeakingProvider = typeof VoiceSpeakingProvider.Type;

/** Keys for speaking (MiniMax, ElevenLabs) and for an API brain (Claude, OpenAI). */
export const VOICE_KEY_PROVIDERS = ["minimax", "elevenlabs", "anthropic", "openai"] as const;
export const VoiceKeyProvider = Schema.Literals(VOICE_KEY_PROVIDERS);
export type VoiceKeyProvider = typeof VoiceKeyProvider.Type;

export const MinimaxRegion = Schema.Literals(["international", "china"]);
export type MinimaxRegion = typeof MinimaxRegion.Type;

export const VoiceCharacterStyle = Schema.Literals(["friendly", "dryWit", "hype", "calm"]);
export type VoiceCharacterStyle = typeof VoiceCharacterStyle.Type;

/**
 * sameAsSpeaking: ElevenLabs hears when it speaks, otherwise this computer. onDevice: DJL's own
 * dictation engine. openai: OpenAI's transcription with the OpenAI key.
 */
export const VoiceHearingSource = Schema.Literals(["sameAsSpeaking", "onDevice", "openai"]);
export type VoiceHearingSource = typeof VoiceHearingSource.Type;

/** MiniMax and ElevenLabs both accept 0.5 to 2. */
const VoiceSpeed = Schema.Number.check(Schema.isBetween({ minimum: 0.5, maximum: 2 }));
const ShortText = Schema.String.check(Schema.isMaxLength(200));
const LongText = Schema.String.check(Schema.isMaxLength(2000));

export const VOICE_API_BRAIN_PROVIDERS = ["anthropic", "openai"] as const;
export const VoiceApiBrainProvider = Schema.Literals(VOICE_API_BRAIN_PROVIDERS);
export type VoiceApiBrainProvider = typeof VoiceApiBrainProvider.Type;

/** A brain that runs on the person's own API key: no program to start, so it answers fast. */
export const VoiceApiBrain = Schema.Struct({
  provider: VoiceApiBrainProvider,
  model: TrimmedNonEmptyString.check(Schema.isMaxLength(200)),
});
export type VoiceApiBrain = typeof VoiceApiBrain.Type;

const API_BRAIN_MODELS: Record<VoiceApiBrainProvider, string> = {
  anthropic: "claude-opus-5-5",
  openai: "gpt-6.1-terra",
};
export const defaultApiBrainModel = (provider: VoiceApiBrainProvider): string =>
  API_BRAIN_MODELS[provider];

const SPEAKING_MODELS: Record<VoiceSpeakingProvider, string> = {
  system: "",
  // https://platform.minimax.io/docs/api-reference/speech-t2a-http.md
  minimax: "speech-2.8-turbo",
  // https://elevenlabs.io/docs/overview/models: the low-latency pick for agents.
  elevenlabs: "eleven_v4_turbo",
};
export const defaultSpeakingModel = (provider: VoiceSpeakingProvider): string =>
  SPEAKING_MODELS[provider];

export const VoiceSpeakingSettings = Schema.Struct({
  provider: VoiceSpeakingProvider.pipe(Schema.withDecodingDefault(() => "system" as const)),
  voiceId: ShortText.pipe(Schema.withDecodingDefault(() => "")),
  voiceName: ShortText.pipe(Schema.withDecodingDefault(() => "")),
  /** Empty means the provider's fast model. */
  model: ShortText.pipe(Schema.withDecodingDefault(() => "")),
  speed: VoiceSpeed.pipe(Schema.withDecodingDefault(() => 1)),
});
export type VoiceSpeakingSettings = typeof VoiceSpeakingSettings.Type;

export const VoiceAgentSettings = Schema.Struct({
  enabled: Schema.Boolean.pipe(Schema.withDecodingDefault(() => false)),
  speaking: VoiceSpeakingSettings.pipe(Schema.withDecodingDefault(() => ({}))),
  minimaxRegion: MinimaxRegion.pipe(Schema.withDecodingDefault(() => "international" as const)),
  hearing: VoiceHearingSource.pipe(Schema.withDecodingDefault(() => "sameAsSpeaking" as const)),
  /** Who runs the conversation. Unset until the person picks one. */
  brain: Schema.optionalKey(ModelSelection),
  /** An API-key brain; when set it answers instead of `brain`. */
  apiBrain: Schema.optionalKey(VoiceApiBrain),
  /** Show the small floating widget when DJL is minimised. */
  widget: Schema.Boolean.pipe(Schema.withDecodingDefault(() => true)),
  /** Listen for "Hey DJL" while asleep during a call or in the widget. */
  wakeWord: Schema.Boolean.pipe(Schema.withDecodingDefault(() => true)),
  character: Schema.Struct({
    name: ShortText.pipe(Schema.withDecodingDefault(() => "DJL")),
    style: VoiceCharacterStyle.pipe(Schema.withDecodingDefault(() => "friendly" as const)),
    instructions: LongText.pipe(Schema.withDecodingDefault(() => "")),
  }).pipe(Schema.withDecodingDefault(() => ({}))),
  /** Empty lets the brain write its own hello. */
  greeting: ShortText.pipe(Schema.withDecodingDefault(() => "")),
  callMe: ShortText.pipe(Schema.withDecodingDefault(() => "")),
});
export type VoiceAgentSettings = typeof VoiceAgentSettings.Type;

export const VoiceAgentSettingsPatch = Schema.Struct({
  enabled: Schema.optionalKey(Schema.Boolean),
  speaking: Schema.optionalKey(
    Schema.Struct({
      provider: Schema.optionalKey(VoiceSpeakingProvider),
      voiceId: Schema.optionalKey(ShortText),
      voiceName: Schema.optionalKey(ShortText),
      model: Schema.optionalKey(ShortText),
      speed: Schema.optionalKey(VoiceSpeed),
    }),
  ),
  minimaxRegion: Schema.optionalKey(MinimaxRegion),
  hearing: Schema.optionalKey(VoiceHearingSource),
  /** Replaces the brain whole; null turns it off. */
  brain: Schema.optionalKey(Schema.NullOr(ModelSelection)),
  /** Replaces the API brain whole; null turns it off. */
  apiBrain: Schema.optionalKey(Schema.NullOr(VoiceApiBrain)),
  widget: Schema.optionalKey(Schema.Boolean),
  wakeWord: Schema.optionalKey(Schema.Boolean),
  character: Schema.optionalKey(
    Schema.Struct({
      name: Schema.optionalKey(ShortText),
      style: Schema.optionalKey(VoiceCharacterStyle),
      instructions: Schema.optionalKey(LongText),
    }),
  ),
  greeting: Schema.optionalKey(ShortText),
  callMe: Schema.optionalKey(ShortText),
});
export type VoiceAgentSettingsPatch = typeof VoiceAgentSettingsPatch.Type;

/** What went wrong with a provider, in words the settings page can explain. */
export const VoiceProviderErrorCode = Schema.Literals([
  "invalid_key",
  "no_quota",
  "rate_limited",
  "not_connected",
  "network",
  "unsupported",
  "unknown",
]);
export type VoiceProviderErrorCode = typeof VoiceProviderErrorCode.Type;

export const VoiceKeyStatus = Schema.Struct({
  provider: VoiceKeyProvider,
  connected: Schema.Boolean,
  /** Last four characters of the saved key; the key itself never leaves the server. */
  keyHint: Schema.optional(Schema.String),
  error: Schema.optional(VoiceProviderErrorCode),
});
export type VoiceKeyStatus = typeof VoiceKeyStatus.Type;

export const VoiceStatus = Schema.Struct({
  keys: Schema.Array(VoiceKeyStatus),
  systemVoiceAvailable: Schema.Boolean,
});
export type VoiceStatus = typeof VoiceStatus.Type;

export const VoiceConnectKeyInput = Schema.Struct({
  provider: VoiceKeyProvider,
  apiKey: TrimmedNonEmptyString.check(Schema.isMaxLength(16_384)),
});
export type VoiceConnectKeyInput = typeof VoiceConnectKeyInput.Type;

export const VoiceKeyInput = Schema.Struct({ provider: VoiceKeyProvider });
export type VoiceKeyInput = typeof VoiceKeyInput.Type;

export const VoiceProviderInput = Schema.Struct({ provider: VoiceSpeakingProvider });
export type VoiceProviderInput = typeof VoiceProviderInput.Type;

export const VoiceInfo = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  /** Language or accent words from the provider, for search and the language filter. */
  languages: Schema.Array(Schema.String),
  description: Schema.optional(Schema.String),
  /** "mine" marks voices the person cloned or designed. */
  kind: Schema.Literals(["standard", "mine"]),
});
export type VoiceInfo = typeof VoiceInfo.Type;

export const VoiceListResult = Schema.Struct({
  voices: Schema.Array(VoiceInfo),
  error: Schema.optional(VoiceProviderErrorCode),
});
export type VoiceListResult = typeof VoiceListResult.Type;

export const VoicePreviewInput = Schema.Struct({
  provider: VoiceSpeakingProvider,
  voiceId: TrimmedNonEmptyString.check(Schema.isMaxLength(200)),
});
export type VoicePreviewInput = typeof VoicePreviewInput.Type;

export const VoiceAudio = Schema.Struct({
  mimeType: Schema.String,
  audioBase64: Schema.String,
});
export type VoiceAudio = typeof VoiceAudio.Type;

export const VoicePreviewResult = Schema.Struct({
  audio: Schema.optional(VoiceAudio),
  error: Schema.optional(VoiceProviderErrorCode),
});
export type VoicePreviewResult = typeof VoicePreviewResult.Type;

export const VoiceTryItResult = Schema.Struct({
  line: Schema.String,
  /** "brain" when the picked brain wrote the line, "fixed" for the saved or built-in greeting. */
  source: Schema.Literals(["brain", "fixed"]),
  /** Why the brain was not used, when it was picked but failed. */
  brainError: Schema.optional(Schema.String),
  brainMs: Schema.Number,
  speechMs: Schema.Number,
  audio: Schema.optional(VoiceAudio),
  error: Schema.optional(VoiceProviderErrorCode),
});
export type VoiceTryItResult = typeof VoiceTryItResult.Type;

export const VoiceBrainModelsInput = Schema.Struct({ provider: VoiceApiBrainProvider });
export type VoiceBrainModelsInput = typeof VoiceBrainModelsInput.Type;

export const VoiceBrainModelsResult = Schema.Struct({
  models: Schema.Array(Schema.String),
  error: Schema.optional(VoiceProviderErrorCode),
});
export type VoiceBrainModelsResult = typeof VoiceBrainModelsResult.Type;

/** One recorded utterance: mono 16-bit WAV, as the composer's dictation records it. */
export const VoiceClip = Schema.Struct({
  mimeType: Schema.Literal("audio/wav"),
  audioBase64: Schema.String.check(Schema.isMaxLength(24 * 1024 * 1024)),
  durationMs: Schema.Number,
  sampleRateHz: Schema.Number,
  /** How much of the clip the app's speech detector measured as voice. */
  voicedMs: Schema.optional(Schema.Number),
});
export type VoiceClip = typeof VoiceClip.Type;

const CallId = TrimmedNonEmptyString.check(Schema.isMaxLength(64));

/**
 * One turn of a call. "hello" opens it, "talk" carries what was said (a clip or typed text),
 * "wake" checks a clip heard while asleep for "Hey DJL".
 */
export const VoiceTurnInput = Schema.Struct({
  callId: CallId,
  turn: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  kind: Schema.Literals(["hello", "talk", "wake"]),
  clip: Schema.optional(VoiceClip),
  text: Schema.optional(LongText),
  /** How much of the last reply was heard before the person cut in, 0 to 1. */
  heardOfLastReply: Schema.optional(Schema.Number),
  /** The app's language (like "en" or "zh-Hans"), to spot words made up from noise. */
  language: Schema.optional(TrimmedNonEmptyString.check(Schema.isMaxLength(16))),
  /** The clip was already sent to `voice.hear` at a pause with this id; reuse what it heard. */
  draftId: Schema.optional(CallId),
});
export type VoiceTurnInput = typeof VoiceTurnInput.Type;

/**
 * Starts hearing a sentence at its first pause, before the person is surely done, so the words
 * are ready when the turn comes. A turn with the same `draftId` uses them.
 */
export const VoiceHearInput = Schema.Struct({
  callId: CallId,
  draftId: CallId,
  clip: VoiceClip,
});
export type VoiceHearInput = typeof VoiceHearInput.Type;

export const VoiceCallState = Schema.Literals(["awake", "asleep", "ended"]);
export type VoiceCallState = typeof VoiceCallState.Type;

/** Something the agent did, shown as a small card under the captions. */
export const VoiceAction = Schema.Struct({
  kind: Schema.Literals(["openedApp", "openedSite", "searched", "thread", "note", "failed"]),
  label: Schema.String,
  url: Schema.optional(Schema.String),
});
export type VoiceAction = typeof VoiceAction.Type;

export const VoiceTurnResult = Schema.Struct({
  turn: Schema.Number,
  /** What it heard; empty when it heard nothing worth answering. */
  heard: Schema.String,
  /** What it says back; empty means stay quiet. */
  reply: Schema.String,
  state: VoiceCallState,
  actions: Schema.Array(VoiceAction),
  audio: Schema.optional(VoiceAudio),
  hearMs: Schema.Number,
  brainMs: Schema.Number,
  speechMs: Schema.Number,
  /** "brain", "instant" (no model needed) or "fallback" (no brain picked or it failed). */
  answeredBy: Schema.Literals(["brain", "instant", "fallback"]),
  error: Schema.optional(VoiceProviderErrorCode),
  /** A short reason for a failure, safe to show. */
  errorText: Schema.optional(Schema.String),
});
export type VoiceTurnResult = typeof VoiceTurnResult.Type;

/**
 * A turn as it happens, so the app can speak the first sentence while the rest is still being
 * written: what was heard, then each sentence with its audio in order, then the whole result.
 */
export const VoiceTurnEvent = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("heard"), turn: Schema.Number, heard: Schema.String }),
  Schema.Struct({
    kind: Schema.Literal("say"),
    turn: Schema.Number,
    /** 0, 1, 2… in the order to play them. */
    index: Schema.Number,
    text: Schema.String,
    /** Missing when that sentence could not be voiced; the text still shows. */
    audio: Schema.optional(VoiceAudio),
  }),
  Schema.Struct({ kind: Schema.Literal("done"), result: VoiceTurnResult }),
]);
export type VoiceTurnEvent = typeof VoiceTurnEvent.Type;

export const VoiceEndCallInput = Schema.Struct({ callId: CallId });
export type VoiceEndCallInput = typeof VoiceEndCallInput.Type;

/**
 * A call with Claude itself: Claude Code's own `/voice call`, run by DJL in the chat's Claude
 * session. Claude Code hears and speaks; DJL shows what was said and lets you mute or hang up.
 */
export const ClaudeCallInput = Schema.Struct({ threadId: ThreadId });
export type ClaudeCallInput = typeof ClaudeCallInput.Type;

export const CLAUDE_CALL_STATUSES = [
  "starting",
  "connecting",
  "listening",
  "working",
  /** Claude Code asks something only its own screen can answer (a permission, a choice). */
  "asking",
  "finishing",
  "ended",
] as const;
export const ClaudeCallStatus = Schema.Literals(CLAUDE_CALL_STATUSES);
export type ClaudeCallStatus = typeof ClaudeCallStatus.Type;

export const ClaudeCallEvent = Schema.Union([
  /** `message` explains an end that was not a plain hang-up (no microphone, service busy…). */
  Schema.Struct({
    kind: Schema.Literal("status"),
    status: ClaudeCallStatus,
    message: Schema.optional(Schema.String),
  }),
  Schema.Struct({
    kind: Schema.Literal("line"),
    who: Schema.Literals(["you", "claude"]),
    text: Schema.String,
    at: Schema.String,
    /** Claude's written reply in the session (work the call asked for), not something said. */
    written: Schema.optional(Schema.Boolean),
  }),
  /** Claude Code's own terminal, for anything it asks that only its screen can answer. */
  Schema.Struct({ kind: Schema.Literal("output"), data: Schema.String }),
]);
export type ClaudeCallEvent = typeof ClaudeCallEvent.Type;

export const ClaudeCallControlInput = Schema.Struct({
  threadId: ThreadId,
  action: Schema.Literals(["hangup", "mute", "unmute", "type", "keys"]),
  /** "type": a message typed during the call. "keys": raw keys for Claude Code's terminal. */
  text: Schema.optional(Schema.String),
});
export type ClaudeCallControlInput = typeof ClaudeCallControlInput.Type;
