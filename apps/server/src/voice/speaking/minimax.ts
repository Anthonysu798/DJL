// FILE: minimax.ts
// Purpose: MiniMax speech: list voices (yours included), check a key, speak a line.
// API: https://platform.minimax.io/docs/api-reference/voice-management-get.md and
// https://platform.minimax.io/docs/api-reference/speech-t2a-http.md. Works with pay-as-you-go
// and plan keys on both the International and China addresses.

import { defaultSpeakingModel, type MinimaxRegion } from "@djl/contracts";

import {
  type ListedVoice,
  type SpeakingAdapter,
  type SpeakingContext,
  VoiceProviderError,
  errorForStatus,
  send,
} from "./types";

const BASE_URL: Record<MinimaxRegion, string> = {
  international: "https://api.minimax.io",
  china: "https://api.minimax.cn",
};

// base_resp.status_code values from the T2A page: 1004 authentication failed, 2049 invalid key,
// 1008 insufficient balance, 1002/1039 rate limits.
const INVALID_KEY = new Set([1004, 2049]);
const NO_QUOTA = new Set([1008]);
const RATE_LIMITED = new Set([1002, 1039]);

type MinimaxReply = {
  base_resp?: { status_code?: number; status_msg?: string };
  [key: string]: unknown;
};

async function post(context: SpeakingContext, path: string, body: unknown): Promise<Response> {
  const base = BASE_URL[context.region ?? "international"];
  const response = await send(context.fetch, `${base}${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${context.key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const statusError = errorForStatus(response.status);
  if (statusError) throw statusError;
  return response;
}

async function call(context: SpeakingContext, path: string, body: unknown): Promise<MinimaxReply> {
  const response = await post(context, path, body);
  return checked((await response.json().catch(() => null)) as MinimaxReply | null);
}

/**
 * Streamed speech comes back about twice as fast as the whole-file mode (0.5 s against 1.3 s for
 * a sentence, measured). Its last event holds the complete audio; errors still come back as JSON.
 */
async function callStreamed(context: SpeakingContext, body: unknown): Promise<MinimaxReply> {
  const response = await post(context, "/v1/t2a_v2", body);
  const text = await response.text();
  let last: MinimaxReply | null = null;
  for (const line of text.split("\n")) {
    const json = line.replace(/^data:\s*/, "").trim();
    if (!json.startsWith("{")) continue;
    const event = JSON.parse(json) as MinimaxReply;
    checked(event);
    last = event;
    if ((event.data as { status?: unknown } | undefined)?.status === 2) return event;
  }
  return checked(last);
}

function checked(reply: MinimaxReply | null): MinimaxReply {
  if (!reply || typeof reply !== "object") throw new VoiceProviderError("unknown");
  const code = reply.base_resp?.status_code ?? 0;
  if (INVALID_KEY.has(code)) throw new VoiceProviderError("invalid_key");
  if (NO_QUOTA.has(code)) throw new VoiceProviderError("no_quota");
  if (RATE_LIMITED.has(code)) throw new VoiceProviderError("rate_limited");
  if (code !== 0) throw new VoiceProviderError("unknown", reply.base_resp?.status_msg ?? `${code}`);
  return reply;
}

type MinimaxVoice = { voice_id?: unknown; voice_name?: unknown; description?: unknown };

/** System voice ids start with their language, as in "English_Graceful_Lady". */
function languageOf(voiceId: string): string[] {
  const head = voiceId.split("_")[0] ?? "";
  return /^[A-Z][A-Za-z]+( \([A-Za-z ]+\))?$/.test(head) ? [head] : [];
}

function toVoices(list: unknown, kind: ListedVoice["kind"]): ListedVoice[] {
  if (!Array.isArray(list)) return [];
  return (list as MinimaxVoice[]).flatMap((voice) => {
    if (typeof voice.voice_id !== "string" || !voice.voice_id) return [];
    const description = Array.isArray(voice.description)
      ? voice.description.filter((part): part is string => typeof part === "string").join(" ")
      : "";
    return [
      {
        id: voice.voice_id,
        name:
          typeof voice.voice_name === "string" && voice.voice_name
            ? voice.voice_name
            : voice.voice_id,
        languages: kind === "standard" ? languageOf(voice.voice_id) : [],
        ...(description ? { description } : {}),
        kind,
      },
    ];
  });
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]*$/i.test(hex)) throw new VoiceProviderError("unknown");
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1)
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return bytes;
}

export const minimaxSpeaking: SpeakingAdapter = {
  checkKey: async (context) => {
    await call(context, "/v1/get_voice", { voice_type: "system" });
  },
  listVoices: async (context) => {
    const reply = await call(context, "/v1/get_voice", { voice_type: "all" });
    return [
      ...toVoices(reply.system_voice, "standard"),
      ...toVoices(reply.voice_cloning, "mine"),
      ...toVoices(reply.voice_generation, "mine"),
    ];
  },
  synthesize: async (context, request) => {
    const reply = await callStreamed(context, {
      model: request.model || defaultSpeakingModel("minimax"),
      text: request.text,
      stream: true,
      output_format: "hex",
      voice_setting: { voice_id: request.voiceId, speed: request.speed, vol: 1, pitch: 0 },
      audio_setting: { sample_rate: 32000, bitrate: 128000, format: "mp3", channel: 1 },
    });
    const data = reply.data as { audio?: unknown; status?: unknown } | undefined;
    if (typeof data?.audio !== "string" || !data.audio || data.status !== 2)
      throw new VoiceProviderError("unknown", "MiniMax sent no finished audio.");
    return { mimeType: "audio/mpeg", bytes: hexToBytes(data.audio) };
  },
};
