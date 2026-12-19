// FILE: VoiceAgent.ts
// Purpose: The voice agent on the server: keys, voices and samples for its settings page, and the
// call itself. Each call turn hears what was said, answers it (instant command, API brain or CLI
// brain, with tools), keeps the reply short and human, and speaks it. Keys live only in DJL's
// secret store; results carry their last four characters at most.

import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  VOICE_KEY_PROVIDERS,
  type ProviderStartOptions,
  type VoiceApiBrainProvider,
  type VoiceAction,
  type VoiceBrainModelsInput,
  type VoiceBrainModelsResult,
  type VoiceCallState,
  type VoiceEndCallInput,
  type VoiceTurnInput,
  type VoiceHearInput,
  type VoiceTurnEvent,
  type VoiceTurnResult,
  type ServerSettings,
  type VoiceConnectKeyInput,
  type VoiceKeyInput,
  type VoiceKeyProvider,
  type VoiceKeyStatus,
  type VoiceListResult,
  type VoicePreviewInput,
  type VoicePreviewResult,
  type VoiceProviderErrorCode,
  type VoiceProviderInput,
  type VoiceSpeakingProvider,
  type VoiceStatus,
  type VoiceTryItResult,
} from "@djl/contracts";
import { Effect, Layer, ServiceMap } from "effect";

import { ServerSecretStore, type ServerSecretStoreShape } from "../auth/Services/ServerSecretStore";
import { ServerConfig } from "../config";
import { TextGeneration } from "../git/Services/TextGeneration";
import { OrchestrationEngineService } from "../orchestration/Services/OrchestrationEngine";
import { ServerSettingsService } from "../serverSettings";
import { threadsLive } from "./threadsLive";
import { listBrainModels, runApiBrain } from "./brain/apiBrain";
import { callInstructions } from "./brain/instructions";
import { judgeHeard, mainScript, wordCount } from "./call/heardFilter";
import { speechSplitter } from "./call/speechStream";
import { matchInstant } from "./call/instant";
import { type CallSession, callSessions } from "./call/sessions";
import { guardSpeech } from "./call/speechGuard";
import { type Hearing, elevenLabsHearing, openAiHearing } from "./hearing/hearing";
import { type ComputerTools, computerTools } from "./tools/computer";
import { type VoiceMemory, fileMemory } from "./tools/memory";
import { type ThreadsPort, buildVoiceTools, newTurnEffects, toolsMenu } from "./tools/voiceTools";
import { elevenLabsSpeaking } from "./speaking/elevenLabs";
import { minimaxSpeaking } from "./speaking/minimax";
import { systemSpeaking } from "./speaking/systemVoice";
import {
  type FetchLike,
  type ListedVoice,
  type SpeakingAdapter,
  type SpokenAudio,
  VoiceProviderError,
  send,
} from "./speaking/types";

export const voiceKeySecretName = (provider: VoiceKeyProvider) => `voice.${provider}.apiKey`;

const SAMPLE_LINES = {
  en: "Hi! I'm your voice in DJL. What are we working on today?",
  zh: "你好，我是你在 DJL 里的声音。今天我们做点什么？",
};

export interface VoiceAgentShape {
  readonly getStatus: () => Promise<VoiceStatus>;
  readonly connectKey: (input: VoiceConnectKeyInput) => Promise<VoiceKeyStatus>;
  readonly removeKey: (input: VoiceKeyInput) => Promise<VoiceKeyStatus>;
  readonly listVoices: (input: VoiceProviderInput) => Promise<VoiceListResult>;
  readonly preview: (input: VoicePreviewInput) => Promise<VoicePreviewResult>;
  readonly tryIt: () => Promise<VoiceTryItResult>;
  readonly brainModels: (input: VoiceBrainModelsInput) => Promise<VoiceBrainModelsResult>;
  readonly turn: (
    input: VoiceTurnInput,
    extras?: {
      readonly hearOnDevice?: Hearing;
      /** Set for a streamed turn: each sentence comes out with its audio as soon as it is ready. */
      readonly onEvent?: (event: VoiceTurnEvent) => void;
    },
  ) => Promise<VoiceTurnResult>;
  /** Starts hearing a sentence at its first pause; the turn with the same draft id uses it. */
  readonly hear: (
    input: VoiceHearInput,
    extras?: { readonly hearOnDevice?: Hearing },
  ) => Promise<void>;
  readonly endCall: (input: VoiceEndCallInput) => Promise<void>;
}

export class VoiceAgent extends ServiceMap.Service<VoiceAgent, VoiceAgentShape>()(
  "djl/voice/VoiceAgent",
) {}

export interface VoiceAgentOptions {
  readonly fetch?: FetchLike;
  /** Where generated samples are kept, so each one is paid for once. */
  readonly samplesDir: string;
  /** The brain's own folder; it never runs in a project. */
  readonly brainCwd: string;
  readonly getSettings: () => Promise<ServerSettings>;
  /** The picked brain's hello. Throws when the brain fails. */
  readonly writeGreeting: (input: {
    readonly settings: ServerSettings;
    readonly cwd: string;
    readonly localTime: string;
  }) => Promise<string>;
  readonly system?: SpeakingAdapter & { readonly available: boolean };
  /** A CLI brain's reply during a call. Throws when the brain fails. */
  readonly writeReply?: (input: {
    readonly settings: ServerSettings;
    readonly cwd: string;
    readonly localTime: string;
    readonly conversation: string;
    readonly context: string;
    readonly toolsText: string;
  }) => Promise<{ readonly line: string; readonly tool?: string; readonly toolInput?: string }>;
  /** DJL's own dictation engine, for hearing on this computer. */
  readonly hearOnDevice?: Hearing;
  readonly threads?: ThreadsPort;
  readonly computer?: ComputerTools;
  readonly memory?: VoiceMemory;
}

const NO_THREADS: ThreadsPort = {
  list: async () => [],
  lastReply: async () => "",
  send: async () => {
    throw new Error("Threads are not available here.");
  },
  stop: async () => {
    throw new Error("Threads are not available here.");
  },
  start: async () => {
    throw new Error("Threads are not available here.");
  },
};
const NO_MEMORY: VoiceMemory = {
  notes: async () => [],
  remember: async () => false,
  forget: async () => 0,
};

const pick = <T>(lines: readonly T[]): T => lines[Math.floor(Math.random() * lines.length)]!;
const QUIET_LINES = [
  "Okay, going quiet. Say hey DJL when you need me.",
  "Fine, zipping it. Hey DJL wakes me up.",
  "Got it, I'll shush. Just say hey DJL.",
];
const WAKE_LINES = ["I'm here.", "Yep?", "Back. What's up?", "Hey, what do you need?"];
const BYE_LINES = ["Later!", "Catch you later.", "Bye for now."];
const API_KEY_PROVIDERS = ["anthropic", "openai"] as const;
/** Tools that only fetch something for the brain to say; the rest do something. */
const LOOKUP_TOOLS = new Set(["read_thread", "list_threads"]);
/** A streamed reply may say what it's about to do first ("Let me check"), so one more sentence. */
const LIVE_MAX_SENTENCES = 3;
/** How long a new turn waits for the one it replaced to put away what it said. */
const PREVIOUS_TURN_WAIT_MS = 2_000;
/** A sentence heard early is dropped if its turn never comes. */
const DRAFT_TTL_MS = 30_000;

/** Whether DJL's last line was a question, leaving out the [Done: …] marker. */
function lastLineAsked(history: readonly { readonly role: string; readonly text: string }[]) {
  const last = history.at(-1);
  if (last?.role !== "assistant") return false;
  return /[?？]\s*$/.test(last.text.replace(/\s*\[Done: .*\]$/s, ""));
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const errorCode = (error: unknown): VoiceProviderErrorCode =>
  error instanceof VoiceProviderError ? error.code : "unknown";
const toAudio = (audio: SpokenAudio) => ({
  mimeType: audio.mimeType,
  audioBase64: Buffer.from(audio.bytes).toString("base64"),
});
const isKeyProvider = (provider: VoiceSpeakingProvider): provider is "minimax" | "elevenlabs" =>
  provider === "minimax" || provider === "elevenlabs";
const isApiKeyProvider = (provider: VoiceKeyProvider): provider is VoiceApiBrainProvider =>
  (API_KEY_PROVIDERS as readonly string[]).includes(provider);

function localTimeWords(now: Date): string {
  return now.toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit" });
}

export function makeVoiceAgent(
  store: ServerSecretStoreShape,
  options: VoiceAgentOptions,
): VoiceAgentShape {
  const fetch: FetchLike = options.fetch ?? ((url, init) => globalThis.fetch(url, init));
  const system = options.system ?? systemSpeaking();
  const adapters: Record<VoiceSpeakingProvider, SpeakingAdapter> = {
    system,
    minimax: minimaxSpeaking,
    elevenlabs: elevenLabsSpeaking,
  };
  /** Last voice list per provider, so samples can be found without listing again. */
  const listed = new Map<VoiceSpeakingProvider, ListedVoice[]>();

  const readKey = async (provider: VoiceKeyProvider) => {
    const bytes = await Effect.runPromise(store.get(voiceKeySecretName(provider)));
    return bytes ? decoder.decode(bytes) : null;
  };
  const context = async (provider: VoiceSpeakingProvider) => {
    const settings = await options.getSettings();
    const key = isKeyProvider(provider) ? await readKey(provider) : "";
    if (key === null) throw new VoiceProviderError("not_connected");
    return { key, fetch, region: settings.voiceAgent.minimaxRegion };
  };
  const voicesOf = async (provider: VoiceSpeakingProvider) => {
    const voices = await adapters[provider].listVoices(await context(provider));
    listed.set(provider, voices);
    return voices;
  };

  const generatedSample = async (input: VoicePreviewInput, voice: ListedVoice | undefined) => {
    const settings = await options.getSettings();
    const line = voice?.languages.some((language) => /^(zh|chinese)/i.test(language))
      ? SAMPLE_LINES.zh
      : SAMPLE_LINES.en;
    const request = {
      voiceId: input.voiceId,
      text: line,
      model: settings.voiceAgent.speaking.model,
      speed: 1,
    };
    if (input.provider === "system") return system.synthesize(await context("system"), request);
    const name = createHash("sha256")
      .update(
        [
          input.provider,
          settings.voiceAgent.minimaxRegion,
          request.model,
          input.voiceId,
          line,
        ].join("\u0000"),
      )
      .digest("hex");
    const path = join(options.samplesDir, `${name}.mp3`);
    const kept = await readFile(path).catch(() => null);
    if (kept) return { mimeType: "audio/mpeg", bytes: Uint8Array.from(kept) };
    const audio = await adapters[input.provider].synthesize(await context(input.provider), request);
    await mkdir(options.samplesDir, { recursive: true });
    await writeFile(path, audio.bytes);
    return audio;
  };

  /** ElevenLabs hosts a free sample for each voice; fetch it without the key. */
  const hostedSample = async (url: string): Promise<SpokenAudio> => {
    const response = await send(fetch, url, { method: "GET" });
    if (!response.ok) throw new VoiceProviderError("unknown");
    return { mimeType: "audio/mpeg", bytes: new Uint8Array(await response.arrayBuffer()) };
  };

  const speak = async (settings: ServerSettings, text: string) => {
    const { provider, voiceId, model, speed } = settings.voiceAgent.speaking;
    if (provider !== "system" && !voiceId) throw new VoiceProviderError("not_connected");
    return adapters[provider].synthesize(await context(provider), { voiceId, text, model, speed });
  };

  /**
   * Speaks a reply while it is written: every finished sentence is voiced at once, and sentences
   * go out in order as their audio is ready, so the first one plays while the rest is written.
   */
  const liveSpeech = (
    settings: ServerSettings,
    turn: number,
    emit: (event: VoiceTurnEvent) => void,
    stale: () => boolean,
  ) => {
    const splitter = speechSplitter({ maxSentences: LIVE_MAX_SENTENCES });
    const spoken: string[] = [];
    const started = performance.now();
    let firstAudioMs = 0;
    let chain = Promise.resolve();
    let wrote = false;
    const sent: string[] = [];
    let voicedAny = false;
    let failure: unknown;
    const voice = (sentences: readonly string[]) => {
      for (const text of sentences) {
        const index = spoken.length;
        spoken.push(text);
        const audio = speak(settings, text)
          .then((spoken) => {
            voicedAny = true;
            return toAudio(spoken);
          })
          .catch((error: unknown) => {
            failure ??= error;
            return undefined;
          });
        chain = chain.then(async () => {
          const ready = await audio;
          if (stale()) return;
          if (!firstAudioMs) firstAudioMs = Math.round(performance.now() - started);
          sent.push(text);
          emit({ kind: "say", turn, index, text, ...(ready ? { audio: ready } : {}) });
        });
      }
    };
    return {
      write: (text: string) => {
        wrote = true;
        voice(splitter.push(text));
      },
      wrote: () => wrote,
      /** What already went out to be played. */
      sent: () => sent.join(" "),
      /** The whole reply now; `voiced` settles once every sentence went out. */
      finish: () => {
        voice(splitter.finish());
        return { text: spoken.join(" "), voiced: chain.then(() => firstAudioMs) };
      },
      /** Why nothing could be voiced, when no sentence was. */
      failure: () => (voicedAny ? undefined : failure),
    };
  };

  const sessions = callSessions();
  /** Sentences heard at their first pause, by call and draft id, waiting for their turn. */
  const drafts = new Map<string, { readonly heard: Promise<string>; readonly at: number }>();
  const computer = options.computer ?? computerTools();
  const threads = options.threads ?? NO_THREADS;
  const memory = options.memory ?? NO_MEMORY;

  /** Hearing on the person's own key; null when it would be this computer's dictation. */
  const apiHearingFor = async (settings: ServerSettings) => {
    const { hearing, speaking } = settings.voiceAgent;
    if (hearing === "openai") {
      const key = await readKey("openai");
      if (key) return openAiHearing(key, fetch);
    }
    if (hearing === "sameAsSpeaking" && speaking.provider === "elevenlabs") {
      const key = await readKey("elevenlabs");
      if (key) return elevenLabsHearing(key, fetch);
    }
    return null;
  };

  const hearingFor = async (settings: ServerSettings, onDevice: Hearing | undefined) =>
    (await apiHearingFor(settings)) ?? onDevice ?? options.hearOnDevice ?? null;

  /**
   * Opens the connection to the hearing service while the hello plays, so the first question
   * doesn't also wait for it. Sends no key.
   */
  const warmHearing = async (settings: ServerSettings) => {
    const { hearing, speaking } = settings.voiceAgent;
    const url =
      hearing === "openai"
        ? "https://api.openai.com/v1/models"
        : hearing === "sameAsSpeaking" && speaking.provider === "elevenlabs"
          ? "https://api.elevenlabs.io/v1/models"
          : null;
    if (url) await fetch(url, { method: "HEAD" }).catch(() => undefined);
  };

  const persona = async (settings: ServerSettings) => {
    const { character, callMe } = settings.voiceAgent;
    return {
      name: character.name,
      style: character.style,
      callMe,
      instructions: character.instructions,
      localTime: localTimeWords(new Date()),
      memory: await memory.notes(),
    };
  };

  const apiBrainKey = async (settings: ServerSettings) => {
    const apiBrain = settings.voiceAgent.apiBrain;
    if (!apiBrain) return null;
    const key = await readKey(apiBrain.provider);
    if (!key) throw new VoiceProviderError("not_connected", "The brain's key is not connected.");
    return { ...apiBrain, key };
  };

  /** The opening line: the saved hello, or one the brain writes, or a plain one. */
  const hello = async (settings: ServerSettings) => {
    const { greeting, brain, callMe } = settings.voiceAgent;
    let line = greeting.trim();
    let source: VoiceTryItResult["source"] = "fixed";
    let brainError: string | undefined;
    const started = performance.now();
    if (!line) {
      try {
        const api = await apiBrainKey(settings);
        if (api) {
          line = await runApiBrain({
            ...api,
            fetch,
            system: callInstructions(await persona(settings)),
            history: [
              {
                role: "user",
                text: "(The user just opened a call with you. Say your first line: one short spoken sentence, under 14 words, never 'How can I help'.)",
              },
            ],
            tools: [],
            webSearch: false,
          });
        } else if (brain) {
          await mkdir(options.brainCwd, { recursive: true });
          line = await options.writeGreeting({
            settings,
            cwd: options.brainCwd,
            localTime: localTimeWords(new Date()),
          });
        }
        line = guardSpeech(line, []);
        if (line) source = "brain";
      } catch (error) {
        brainError = error instanceof Error ? error.message : "The brain did not answer.";
      }
    }
    if (!line) line = `Hey${callMe ? ` ${callMe}` : ""}! What are we working on?`;
    return { line, source, brainError, brainMs: Math.round(performance.now() - started) };
  };

  const brainTrouble = (error: unknown): string => {
    switch (errorCode(error)) {
      case "invalid_key":
        return "My brain's key isn't working. Check it in Settings.";
      case "no_quota":
        return "My brain is out of credit, so I can't think right now.";
      case "rate_limited":
        return "Too many requests at once. Give me a second.";
      case "network":
        return "I can't reach my brain right now.";
      case "not_connected":
        return "My brain isn't connected yet. Add its key in Settings.";
      default:
        return "Sorry, my brain went blank there.";
    }
  };

  /** Answers what was said with the picked brain and the tools. */
  const think = async (
    settings: ServerSettings,
    history: readonly { readonly role: "user" | "assistant"; readonly text: string }[],
    doneInCall: Set<string>,
    onText?: (text: string) => void,
    signal?: AbortSignal,
  ) => {
    const effects = newTurnEffects({ done: doneInCall, userSaid: history.at(-1)?.text ?? "" });
    const tools = buildVoiceTools({ threads, computer, memory }, effects);
    const started = performance.now();
    const done = (text: string, by: VoiceTurnResult["answeredBy"], errorText?: string) => ({
      text,
      effects,
      by,
      brainMs: Math.round(performance.now() - started),
      ...(errorText ? { errorText } : {}),
    });
    try {
      const api = await apiBrainKey(settings);
      if (api) {
        const text = await runApiBrain({
          ...api,
          fetch,
          system: callInstructions(await persona(settings)),
          history,
          tools,
          webSearch: true,
          onUntrustedContent: () => {
            effects.untrusted = true;
          },
          ...(onText ? { onText } : {}),
          ...(signal ? { signal } : {}),
        });
        return done(text, "brain");
      }
      const brain = settings.voiceAgent.brain;
      if (brain && options.writeReply) {
        const name = settings.voiceAgent.character.name;
        const known = await persona(settings);
        await mkdir(options.brainCwd, { recursive: true });
        const conversation = history
          .map((turn) => `${turn.role === "user" ? "User" : name}: ${turn.text}`)
          .join("\n");
        const context = [
          "[Done: …] after your lines lists what you already did. Act only on the newest User line; never redo a done thing unless they ask for another.",
          ...(known.memory.length ? ["About the user:", ...known.memory.map((n) => `- ${n}`)] : []),
        ].join("\n");
        // Thread titles are outside text, so they come only through list_threads, which marks the
        // turn: a CLI brain picks its one action before it could read them.
        const menu = tools;
        const writeReply = options.writeReply;
        const ask = (extra: string, toolsText: string) =>
          writeReply({
            settings,
            cwd: options.brainCwd,
            localTime: known.localTime,
            conversation: conversation + extra,
            context,
            toolsText,
          });
        const reply = await ask("", toolsMenu(menu));
        let text = reply.line;
        const tool = reply.tool
          ? menu.find((candidate) => candidate.name === reply.tool)
          : undefined;
        if (tool) {
          let toolInput: Record<string, unknown> = {};
          try {
            const parsed = JSON.parse(reply.toolInput ?? "{}") as unknown;
            if (parsed && typeof parsed === "object") toolInput = parsed as Record<string, unknown>;
          } catch {
            // A broken input still runs; the tool explains what is missing.
          }
          const result = await tool
            .run(toolInput)
            .catch((error: unknown) =>
              error instanceof Error ? `Failed: ${error.message}` : "Failed.",
            );
          if (LOOKUP_TOOLS.has(tool.name)) {
            // A CLI brain can't read the answer mid-turn, so it gets one more turn to say it.
            text = (
              await ask(`\n(You looked it up with ${tool.name}: ${result.slice(0, 4_000)})`, "")
            ).line;
          } else if (!text) {
            text = result;
          }
        }
        return done(text, "brain");
      }
      return done("I need a brain first. Pick one in Settings, Voice agent.", "fallback");
    } catch (error) {
      return done(
        brainTrouble(error),
        "fallback",
        error instanceof Error ? error.message.slice(0, 200) : undefined,
      );
    }
  };

  /** One turn of a call; `running` is missing for a turn that was already out of date. */
  const takeTurn = async (
    input: VoiceTurnInput,
    extras: Parameters<VoiceAgentShape["turn"]>[1],
    call: CallSession,
    running: CallSession["running"],
  ): Promise<VoiceTurnResult> => {
    const settings = await options.getSettings();
    const emit = extras?.onEvent;
    const signal = running?.abort.signal;
    const result = (
      fields: Partial<VoiceTurnResult> & Pick<VoiceTurnResult, "heard" | "reply" | "state">,
    ): VoiceTurnResult => ({
      turn: input.turn,
      actions: [],
      hearMs: 0,
      brainMs: 0,
      speechMs: 0,
      answeredBy: "instant",
      ...fields,
    });
    const stateOf = (): VoiceCallState => (call.asleep ? "asleep" : "awake");
    const stale = () => input.turn < call.latestTurn || (signal?.aborted ?? false);
    if (stale() || !running) return result({ heard: "", reply: "", state: stateOf() });
    // The last question lost its answer to an interruption; noise now gets it answered after all.
    const unanswered = call.unanswered;
    call.unanswered = false;

    // The person cut the last reply short: remember only what they heard of it.
    const cut = input.heardOfLastReply;
    const last = call.history.at(-1);
    if (cut !== undefined && cut < 0.98 && last?.role === "assistant") {
      const marker = /\s*\[Done: .*\]$/s.exec(last.text)?.[0] ?? "";
      const words = last.text
        .slice(0, last.text.length - marker.length)
        .replace(/… \(cut off\)$/, "")
        .split(" ");
      const kept = words.slice(0, Math.max(0, Math.round(words.length * cut))).join(" ");
      call.history[call.history.length - 1] = {
        role: "assistant",
        text: `${kept}… (cut off)${marker}`,
      };
    }

    // Hear.
    let heard = (input.text ?? "").trim();
    let hearMs = 0;
    if (!heard && input.clip && input.kind !== "hello") {
      // Heard already at the sentence's first pause: use those words.
      const draftKey = `${input.callId}:${input.draftId ?? ""}`;
      const draft = input.draftId ? drafts.get(draftKey) : undefined;
      drafts.delete(draftKey);
      const waitStarted = performance.now();
      const early = draft ? await draft.heard.catch(() => null) : null;
      if (early !== null) {
        heard = early;
        hearMs = Math.round(performance.now() - waitStarted);
      } else {
        const hearing = await hearingFor(settings, extras?.hearOnDevice);
        if (!hearing) {
          return result({
            heard: "",
            reply: "",
            state: stateOf(),
            error: "not_connected",
            errorText: "Nothing can hear yet. Connect ElevenLabs or OpenAI, or set up dictation.",
          });
        }
        const started = performance.now();
        try {
          const bytes = Uint8Array.from(Buffer.from(input.clip.audioBase64, "base64"));
          heard = (
            await hearing({
              bytes,
              durationMs: input.clip.durationMs,
              sampleRateHz: input.clip.sampleRateHz,
            })
          ).trim();
        } catch (error) {
          return result({
            heard: "",
            reply: "",
            state: stateOf(),
            error: errorCode(error),
            errorText: "I couldn't hear that.",
          });
        }
        hearMs = Math.round(performance.now() - started);
      }
      if (stale()) return result({ heard, reply: "", state: stateOf(), hearMs });
      // Noise the transcriber turned into words goes no further: no reply, no action.
      // While asleep only "Hey DJL" counts, which the wake check below already makes sure of.
      if (!call.asleep && input.kind === "talk") {
        const judged = judgeHeard(heard, {
          voicedMs: input.clip.voicedMs,
          language: input.language,
          spokenScripts: call.spokenScripts,
          djlAsked: lastLineAsked(call.history),
        });
        if (judged.keep) heard = judged.text;
        else if (unanswered && call.history.some((line) => line.role === "user")) {
          // Only noise cut in: answer the question that was interrupted instead.
          if (call.history.at(-1)?.role === "assistant") call.history.pop();
          heard = call.history.pop()?.text ?? "";
        } else return result({ heard: "", reply: "", state: stateOf(), hearMs });
        const script = mainScript(heard);
        // A long real sentence teaches the call the person's alphabet; a short made-up one can't.
        const voiced = input.clip.voicedMs;
        if (script && wordCount(heard) >= 3 && (voiced === undefined || voiced >= 800)) {
          call.spokenScripts.add(script);
        }
      }
    }

    let reply = "";
    let answeredBy: VoiceTurnResult["answeredBy"] = "instant";
    let brainMs = 0;
    let ended = false;
    let errorText: string | undefined;
    const actions: VoiceAction[] = [];
    let talk = input.kind === "talk" ? heard : "";

    if (input.kind === "hello") {
      call.asleep = false;
      void warmHearing(settings);
      const opened = await hello(settings);
      reply = opened.line;
      brainMs = opened.brainMs;
      answeredBy = opened.source === "brain" ? "brain" : "fallback";
      heard = "";
    } else if (call.asleep || input.kind === "wake") {
      const match = matchInstant(heard, { asleep: true });
      if (match?.kind !== "wake") {
        return result({ heard: "", reply: "", state: stateOf(), hearMs });
      }
      call.asleep = false;
      talk = match.rest;
      heard = match.rest;
      if (!talk) reply = pick(WAKE_LINES);
    }

    const live = emit ? liveSpeech(settings, input.turn, emit, stale) : null;
    if (talk && emit) emit({ kind: "heard", turn: input.turn, heard: talk });

    if (talk) {
      const match = matchInstant(talk, { asleep: false });
      if (match?.kind === "sleep") {
        reply = pick(QUIET_LINES);
        call.asleep = true;
      } else if (match?.kind === "end") {
        reply = pick(BYE_LINES);
        ended = true;
      } else if (match?.kind === "stop") {
        reply = "";
      } else if (match?.kind === "openApp" && (await computer.openApp(match.name))) {
        reply = pick([`${match.name}'s open.`, `${match.name} is up.`, `Opened ${match.name}.`]);
        actions.push({ kind: "openedApp", label: match.name });
      } else {
        running.thinking = true;
        const answer = await think(
          settings,
          [...call.history, { role: "user", text: talk }],
          call.done,
          live ? (text) => live.write(text) : undefined,
          signal,
        ).finally(() => {
          running.thinking = false;
        });
        reply = answer.text;
        answeredBy = answer.by;
        brainMs = answer.brainMs;
        errorText = answer.errorText;
        actions.push(...answer.effects.actions);
        if (answer.effects.sleep) call.asleep = true;
        if (answer.effects.end) ended = true;
      }
    }

    if (stale()) {
      // A newer turn took over mid-answer: keep the question and what was already said, so the
      // brain knows both. A brain that could not be stopped in time writes nothing.
      if (signal?.aborted && !running.late && talk) {
        const said = live?.sent() ?? "";
        sessions.record(call, heard, said ? `${said}… (cut off)` : "", actions);
        call.unanswered = true;
      }
      running.release();
      return result({ heard, reply: "", state: stateOf(), hearMs, brainMs });
    }
    let voiced: Promise<number> | null = null;
    if (live) {
      // A brain that wrote as it went is already being spoken; anything else is spoken now.
      if (!live.wrote()) live.write(reply);
      const spoken = live.finish();
      reply = spoken.text;
      voiced = spoken.voiced;
    } else {
      reply = guardSpeech(reply, call.recentLines);
    }
    sessions.record(call, heard, reply, actions);
    // The history is written: a newer turn may go on while this one's voice still goes out.
    running.release();
    const state: VoiceCallState = ended ? "ended" : stateOf();
    if (ended) sessions.end(call.id);
    const base = {
      heard,
      reply,
      state,
      actions,
      hearMs,
      brainMs,
      answeredBy,
      ...(errorText ? { errorText } : {}),
    };
    if (!reply) return result(base);
    // Streamed: the audio goes out sentence by sentence; speechMs is the wait for the first.
    if (voiced && live) {
      const speechMs = await voiced;
      const failure = live.failure();
      return result({ ...base, speechMs, ...(failure ? { error: errorCode(failure) } : {}) });
    }
    const started = performance.now();
    try {
      const audio = await speak(settings, reply);
      return result({
        ...base,
        speechMs: Math.round(performance.now() - started),
        audio: toAudio(audio),
      });
    } catch (error) {
      return result({
        ...base,
        speechMs: Math.round(performance.now() - started),
        error: errorCode(error),
      });
    }
  };

  return {
    getStatus: async () => ({
      keys: await Promise.all(
        VOICE_KEY_PROVIDERS.map(async (provider) => {
          const key = await readKey(provider);
          return { provider, connected: key !== null, ...(key ? { keyHint: key.slice(-4) } : {}) };
        }),
      ),
      systemVoiceAvailable: system.available,
    }),
    connectKey: async ({ provider, apiKey }) => {
      const key = apiKey.trim();
      const settings = await options.getSettings();
      try {
        if (isApiKeyProvider(provider)) {
          await listBrainModels({ provider, key, fetch });
        } else {
          await adapters[provider].checkKey({
            key,
            fetch,
            region: settings.voiceAgent.minimaxRegion,
          });
        }
      } catch (error) {
        return { provider, connected: false, error: errorCode(error) };
      }
      await Effect.runPromise(store.set(voiceKeySecretName(provider), encoder.encode(key)));
      if (!isApiKeyProvider(provider)) listed.delete(provider);
      return { provider, connected: true, keyHint: key.slice(-4) };
    },
    removeKey: async ({ provider }) => {
      await Effect.runPromise(store.remove(voiceKeySecretName(provider)));
      if (!isApiKeyProvider(provider)) listed.delete(provider);
      return { provider, connected: false };
    },
    listVoices: async ({ provider }) => {
      try {
        const voices = await voicesOf(provider);
        return { voices: voices.map(({ sampleUrl: _sampleUrl, ...voice }) => voice) };
      } catch (error) {
        return { voices: [], error: errorCode(error) };
      }
    },
    preview: async (input) => {
      try {
        const voices = listed.get(input.provider) ?? (await voicesOf(input.provider));
        const voice = voices.find((candidate) => candidate.id === input.voiceId);
        const audio = voice?.sampleUrl
          ? await hostedSample(voice.sampleUrl)
          : await generatedSample(input, voice);
        return { audio: toAudio(audio) };
      } catch (error) {
        return { error: errorCode(error) };
      }
    },
    tryIt: async () => {
      const settings = await options.getSettings();
      const { line, source, brainError, brainMs } = await hello(settings);
      const started = performance.now();
      const base = { line, source, ...(brainError ? { brainError } : {}), brainMs };
      try {
        const audio = await speak(settings, line);
        return {
          ...base,
          speechMs: Math.round(performance.now() - started),
          audio: toAudio(audio),
        };
      } catch (error) {
        return {
          ...base,
          speechMs: Math.round(performance.now() - started),
          error: errorCode(error),
        };
      }
    },
    brainModels: async ({ provider }) => {
      const key = await readKey(provider);
      if (!key) return { models: [], error: "not_connected" };
      try {
        return { models: await listBrainModels({ provider, key, fetch }) };
      } catch (error) {
        return { models: [], error: errorCode(error) };
      }
    },
    hear: async (input, extras) => {
      const now = Date.now();
      for (const [key, draft] of drafts) if (now - draft.at > DRAFT_TTL_MS) drafts.delete(key);
      // Kept at once, so a turn that comes right after finds it even while it is still heard.
      // Only on a hearing service: this computer's dictation does one sentence at a time.
      const heard = (async () => {
        const hearing = await apiHearingFor(await options.getSettings());
        if (!hearing) throw new VoiceProviderError("not_connected");
        const text = await hearing({
          bytes: Uint8Array.from(Buffer.from(input.clip.audioBase64, "base64")),
          durationMs: input.clip.durationMs,
          sampleRateHz: input.clip.sampleRateHz,
        });
        return text.trim();
      })();
      heard.catch(() => undefined);
      drafts.set(`${input.callId}:${input.draftId}`, { heard, at: now });
    },
    endCall: async ({ callId }) => {
      sessions.end(callId);
    },
    turn: async (input, extras) => {
      // A newer turn takes over: the one still thinking stops, puts away what it already said,
      // and only then does this one read the call's history.
      const call = sessions.get(input.callId);
      if (input.turn < call.latestTurn) return takeTurn(input, extras, call, undefined);
      call.latestTurn = input.turn;
      const previous = call.running;
      const { promise: settled, resolve: settle } = Promise.withResolvers<void>();
      const running = {
        abort: new AbortController(),
        settled,
        release: settle,
        thinking: false,
        late: false,
      };
      call.running = running;
      if (previous) {
        previous.abort.abort();
        // Only a turn still thinking has words to put away; any other has nothing to wait for.
        if (!previous.thinking) previous.release();
        const waited = await Promise.race([
          previous.settled.then(() => true),
          new Promise<boolean>((resolve) =>
            setTimeout(() => resolve(false), PREVIOUS_TURN_WAIT_MS),
          ),
        ]);
        // A brain that can't be stopped (a CLI) must not write into this turn's history later.
        if (!waited) previous.late = true;
      }
      try {
        return await takeTurn(input, extras, call, running);
      } finally {
        settle();
        if (call.running === running) call.running = undefined;
      }
    },
  };
}

/** Start options for the brain's provider, from the same settings its chats use. */
export function brainProviderOptions(settings: ServerSettings): ProviderStartOptions | undefined {
  const brain = settings.voiceAgent.brain;
  if (!brain) return undefined;
  const providers = settings.providers;
  const nonEmpty = (value: string) => (value.trim() ? value.trim() : undefined);
  const pick = <T extends Record<string, string | undefined>>(values: T) =>
    Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
  switch (brain.provider) {
    case "codex":
      return {
        codex: pick({
          binaryPath: nonEmpty(providers.codex.binaryPath),
          homePath: nonEmpty(providers.codex.homePath),
        }),
      };
    case "cursor":
      return {
        cursor: pick({
          binaryPath: nonEmpty(providers.cursor.binaryPath),
          apiEndpoint: nonEmpty(providers.cursor.apiEndpoint),
        }),
      };
    case "opencode":
      return {
        opencode: pick({
          binaryPath: nonEmpty(providers.opencode.binaryPath),
          serverUrl: nonEmpty(providers.opencode.serverUrl),
          serverPassword: nonEmpty(providers.opencode.serverPassword),
        }),
      };
    case "kilo":
      return {
        kilo: pick({
          binaryPath: nonEmpty(providers.kilo.binaryPath),
          serverUrl: nonEmpty(providers.kilo.serverUrl),
          serverPassword: nonEmpty(providers.kilo.serverPassword),
        }),
      };
    default:
      return undefined;
  }
}

/** CLI brains that can hold a call; the others still answer chats but not calls. */
export const GREETING_BRAINS = ["codex", "cursor", "opencode", "kilo"] as const;

export const VoiceAgentLive = Layer.effect(
  VoiceAgent,
  Effect.gen(function* () {
    const store = yield* ServerSecretStore;
    const config = yield* ServerConfig;
    const serverSettings = yield* ServerSettingsService;
    const textGeneration = yield* TextGeneration;
    const engine = yield* OrchestrationEngineService;
    const getSettings = () => Effect.runPromise(serverSettings.getSettings);
    const cliInput = (settings: ServerSettings) => {
      const brain = settings.voiceAgent.brain;
      if (!brain || !(GREETING_BRAINS as readonly string[]).includes(brain.provider)) {
        throw new Error(
          "This brain can't talk yet. Pick Cursor, Codex, OpenCode, Kilo or an API key.",
        );
      }
      const providerOptions = brainProviderOptions(settings);
      const { character, callMe } = settings.voiceAgent;
      return {
        name: character.name,
        style: character.style,
        callMe,
        instructions: character.instructions,
        model: brain.model,
        modelSelection: brain,
        ...(providerOptions ? { providerOptions } : {}),
      };
    };
    return makeVoiceAgent(store, {
      threads: threadsLive(engine, async () => (await getSettings()).voiceAgent.brain),
      memory: fileMemory(join(config.stateDir, "voice", "memory.json")),
      writeReply: async ({ settings, cwd, localTime, conversation, context, toolsText }) =>
        Effect.runPromise(
          textGeneration
            .generateVoiceGreeting({
              cwd,
              localTime,
              conversation,
              context,
              toolsText,
              ...cliInput(settings),
            })
            .pipe(Effect.mapError((error) => new Error(error.detail))),
        ),
      samplesDir: join(config.stateDir, "voice", "samples"),
      brainCwd: join(config.stateDir, "voice", "brain"),
      getSettings,
      writeGreeting: async ({ settings, cwd, localTime }) => {
        const result = await Effect.runPromise(
          textGeneration
            .generateVoiceGreeting({ cwd, localTime, ...cliInput(settings) })
            .pipe(Effect.mapError((error) => new Error(error.detail))),
        );
        return result.line;
      },
    });
  }),
);
