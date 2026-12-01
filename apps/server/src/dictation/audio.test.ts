import { Buffer } from "node:buffer";
import { mkdtempSync, rmSync, statSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { DictationError, decodeDictationAudio, wavPeakAmplitude, writeTempClip } from "./audio";

function wav(samples: number[], sampleRate = 24_000): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((value, index) => data.writeInt16LE(value, index * 2));
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

const input = (bytes: Buffer, durationMs = 1_000) => ({
  mimeType: "audio/wav",
  sampleRateHz: 24_000,
  durationMs,
  audioBase64: bytes.toString("base64"),
});

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("dictation audio", () => {
  it("decodes a valid WAV clip within the duration limit", () => {
    const bytes = wav([0, 1000, -1000]);
    expect(decodeDictationAudio(input(bytes), { maxDurationMs: 120_000 }).equals(bytes)).toBe(true);
  });

  it("rejects non-WAV, overlong and undecodable clips with a typed error", () => {
    const bytes = wav([0, 1000]);
    expect(() =>
      decodeDictationAudio({ ...input(bytes), mimeType: "audio/webm" }, { maxDurationMs: 1 }),
    ).toThrow(DictationError);
    expect(() => decodeDictationAudio(input(bytes, 130_000), { maxDurationMs: 120_000 })).toThrow(
      /120 seconds/,
    );
    expect(() =>
      decodeDictationAudio(
        { ...input(bytes), audioBase64: "not base64!!" },
        { maxDurationMs: 120_000 },
      ),
    ).toThrow(DictationError);
    expect(() =>
      decodeDictationAudio(input(Buffer.from("hello world, not a wav")), {
        maxDurationMs: 120_000,
      }),
    ).toThrow(DictationError);
  });

  it("measures the loudest sample so silence can be reported as no speech", () => {
    expect(wavPeakAmplitude(wav([0, 0, 0]))).toBe(0);
    expect(wavPeakAmplitude(wav([0, 16_384, -8_192]))).toBeCloseTo(0.5, 2);
  });

  it("writes clips to a private temp file and removes it on cleanup", async () => {
    const dir = mkdtempSync(join(tmpdir(), "djl-dictation-audio-"));
    dirs.push(dir);
    const clip = await writeTempClip(join(dir, "tmp"), wav([0, 1]));
    expect((statSync(clip.path).mode & 0o777).toString(8)).toBe("600");
    await clip.cleanup();
    expect(existsSync(clip.path)).toBe(false);
  });
});
