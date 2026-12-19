// FILE: hearing.ts
// Purpose: Turns one recorded utterance (WAV) into text: ElevenLabs Scribe or OpenAI on their own
// keys, or DJL's own dictation engine on this computer. Sound tags like "(laughs)" are dropped.

import { type FetchLike, VoiceProviderError, errorForStatus, send } from "../speaking/types";

export interface HeardClip {
  readonly bytes: Uint8Array;
  readonly durationMs: number;
  readonly sampleRateHz: number;
}

export type Hearing = (clip: HeardClip) => Promise<string>;

/** Drops "(laughs)", "[music]" and similar, which the providers add for non-speech sound. */
export function cleanHeard(text: string): string {
  return text
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function transcribe(
  fetch: FetchLike,
  url: string,
  headers: Record<string, string>,
  fields: Record<string, string>,
  clip: HeardClip,
): Promise<string> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.append(name, value);
  form.append("file", new Blob([clip.bytes], { type: "audio/wav" }), "speech.wav");
  const response = await send(fetch, url, { method: "POST", headers, body: form }, 30_000);
  if (!response.ok) {
    throw errorForStatus(response.status) ?? new VoiceProviderError("unknown");
  }
  const body = (await response.json()) as { text?: string };
  return cleanHeard(body.text ?? "");
}

export const elevenLabsHearing =
  (key: string, fetch: FetchLike): Hearing =>
  (clip) =>
    transcribe(
      fetch,
      "https://api.elevenlabs.io/v1/speech-to-text",
      { "xi-api-key": key },
      { model_id: "scribe_v2", tag_audio_events: "false" },
      clip,
    );

export const openAiHearing =
  (key: string, fetch: FetchLike): Hearing =>
  (clip) =>
    transcribe(
      fetch,
      "https://api.openai.com/v1/audio/transcriptions",
      { authorization: `Bearer ${key}` },
      { model: "gpt-4o-mini-transcribe" },
      clip,
    );
