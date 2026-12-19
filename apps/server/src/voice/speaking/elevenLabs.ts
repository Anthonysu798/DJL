// FILE: elevenLabs.ts
// Purpose: ElevenLabs speech: list voices with their free samples, check a key, speak a line.
// API: https://elevenlabs.io/docs/api-reference/voices/search and
// https://elevenlabs.io/docs/api-reference/text-to-speech/convert.

import { defaultSpeakingModel } from "@djl/contracts";

import {
  type ListedVoice,
  type SpeakingAdapter,
  type SpeakingContext,
  VoiceProviderError,
  errorForStatus,
  send,
} from "./types";

const BASE_URL = "https://api.elevenlabs.io";
/** Enough for any library someone curates by hand, without paging forever. */
const MAX_PAGES = 10;
const VOICE_ID = /^[A-Za-z0-9_-]{1,64}$/;

async function failure(response: Response): Promise<VoiceProviderError | null> {
  if (response.status === 401) {
    const body = (await response.json().catch(() => null)) as {
      detail?: { status?: unknown };
    } | null;
    if (body?.detail?.status === "quota_exceeded") return new VoiceProviderError("no_quota");
  }
  return errorForStatus(response.status);
}

async function voicesPage(context: SpeakingContext, size: number, token?: string) {
  const query = `page_size=${size}${token ? `&next_page_token=${encodeURIComponent(token)}` : ""}`;
  const response = await send(context.fetch, `${BASE_URL}/v2/voices?${query}`, {
    method: "GET",
    headers: { "xi-api-key": context.key },
  });
  const error = await failure(response);
  if (error) throw error;
  const body = (await response.json().catch(() => null)) as {
    voices?: unknown;
    has_more?: unknown;
    next_page_token?: unknown;
  } | null;
  if (!body || !Array.isArray(body.voices)) throw new VoiceProviderError("unknown");
  return {
    voices: body.voices as Array<Record<string, unknown>>,
    next:
      body.has_more === true && typeof body.next_page_token === "string"
        ? body.next_page_token
        : undefined,
  };
}

function toVoice(raw: Record<string, unknown>): ListedVoice[] {
  if (typeof raw.voice_id !== "string" || typeof raw.name !== "string") return [];
  const labels = (raw.labels && typeof raw.labels === "object" ? raw.labels : {}) as Record<
    string,
    unknown
  >;
  const verified = Array.isArray(raw.verified_languages) ? raw.verified_languages : [];
  const languages = [
    ...verified.map((entry) => (entry as { language?: unknown }).language),
    labels.language,
    labels.accent,
  ].filter((value, index, all): value is string => {
    return typeof value === "string" && value.length > 0 && all.indexOf(value) === index;
  });
  const description = typeof labels.description === "string" ? labels.description : "";
  const mine = raw.category === "cloned" || raw.category === "generated";
  const sampleUrl =
    typeof raw.preview_url === "string" && raw.preview_url.startsWith("https://")
      ? raw.preview_url
      : "";
  return [
    {
      id: raw.voice_id,
      name: raw.name,
      languages,
      ...(description ? { description } : {}),
      kind: mine ? "mine" : "standard",
      ...(sampleUrl ? { sampleUrl } : {}),
    },
  ];
}

export const elevenLabsSpeaking: SpeakingAdapter = {
  checkKey: async (context) => {
    await voicesPage(context, 1);
  },
  listVoices: async (context) => {
    const voices: ListedVoice[] = [];
    let token: string | undefined;
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const next = await voicesPage(context, 100, token);
      voices.push(...next.voices.flatMap(toVoice));
      token = next.next;
      if (!token) break;
    }
    return voices;
  },
  synthesize: async (context, request) => {
    if (!VOICE_ID.test(request.voiceId))
      throw new VoiceProviderError("unknown", "That is not an ElevenLabs voice id.");
    const response = await send(
      context.fetch,
      `${BASE_URL}/v1/text-to-speech/${request.voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: { "xi-api-key": context.key, "content-type": "application/json" },
        body: JSON.stringify({
          text: request.text,
          model_id: request.model || defaultSpeakingModel("elevenlabs"),
          voice_settings: { speed: request.speed },
        }),
      },
    );
    const error = await failure(response);
    if (error) throw error;
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length === 0) throw new VoiceProviderError("unknown", "ElevenLabs sent no audio.");
    return { mimeType: "audio/mpeg", bytes };
  },
};
