// FILE: audio.ts
// Purpose: Validates dictation WAV clips, measures their loudness, and stages them as private
// temp files for local engines (Apple helper, whisper-cli).

import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;

export type DictationErrorCode =
  | "badAudio"
  | "noSpeech"
  | "engineUnavailable"
  | "busy"
  | "failed"
  | "cancelled";

/** Messages are fixed, user-facing text; they never carry tokens, paths or transcript text. */
export class DictationError extends Error {
  constructor(
    readonly code: DictationErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "DictationError";
  }
}

export function decodeDictationAudio(
  input: {
    readonly mimeType: string;
    readonly durationMs: number;
    readonly audioBase64: string;
  },
  limits: { readonly maxDurationMs: number },
): Buffer {
  if (input.mimeType !== "audio/wav") {
    throw new DictationError("badAudio", "Only WAV audio can be transcribed.");
  }
  if (input.durationMs <= 0) {
    throw new DictationError("badAudio", "The recording is empty.");
  }
  if (input.durationMs > limits.maxDurationMs) {
    const seconds = Math.round(limits.maxDurationMs / 1000);
    throw new DictationError("badAudio", `Voice notes are limited to ${seconds} seconds.`);
  }
  const base64 = input.audioBase64.replace(/\s+/g, "");
  const bytes = /^[A-Za-z0-9+/]+={0,2}$/.test(base64) ? Buffer.from(base64, "base64") : null;
  if (!bytes || bytes.length === 0 || bytes.toString("base64") !== base64) {
    throw new DictationError("badAudio", "The recorded audio could not be decoded.");
  }
  if (bytes.length > MAX_AUDIO_BYTES) {
    throw new DictationError("badAudio", "The recording is too large to transcribe.");
  }
  if (
    bytes.length < 44 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.toString("ascii", 8, 12) !== "WAVE"
  ) {
    throw new DictationError("badAudio", "The recorded audio is not a valid WAV file.");
  }
  return bytes;
}

/** Peak absolute level of a 16-bit PCM WAV's data chunk, from 0 (silence) to 1. */
export function wavPeakAmplitude(bytes: Buffer): number {
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const id = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (id === "data") {
      const end = Math.min(bytes.length, start + size);
      let peak = 0;
      for (let index = start; index + 1 < end; index += 2) {
        peak = Math.max(peak, Math.abs(bytes.readInt16LE(index)));
      }
      return peak / 32_768;
    }
    offset = start + size + (size % 2);
  }
  return 0;
}

export async function writeTempClip(
  directory: string,
  bytes: Buffer,
): Promise<{ readonly path: string; readonly cleanup: () => Promise<void> }> {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const path = join(directory, `clip-${randomUUID()}.wav`);
  await writeFile(path, bytes, { mode: 0o600 });
  return { path, cleanup: () => rm(path, { force: true }) };
}
