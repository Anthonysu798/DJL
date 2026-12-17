// FILE: systemVoice.ts
// Purpose: The free voice built into the computer, used with no key and when a provider fails.
// macOS only for now (`say`); other systems report it as unsupported.

import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { ListedVoice, SpeakingAdapter } from "./types";
import { VoiceProviderError } from "./types";

/** `say`'s normal pace in words per minute; speed 1.5 becomes 263. */
const BASE_WORDS_PER_MINUTE = 175;

/** Each installed voice once; the Mac lists some twice (its own and Siri's sample line). */
export function parseSayVoices(listing: string): ListedVoice[] {
  const seen = new Set<string>();
  return listing.split("\n").flatMap((line) => {
    const match = /^(.+?)\s+([a-z]{2,3}_[A-Za-z0-9]{2,4})\s+#/.exec(line);
    const name = match?.[1]?.trim();
    if (!match || !name || seen.has(name)) return [];
    seen.add(name);
    return [{ id: name, name, languages: [match[2]!], kind: "standard" as const }];
  });
}

export interface SystemSpeakingOptions {
  readonly platform: NodeJS.Platform;
  /** Runs `say` with these arguments and returns its output. */
  readonly run: (args: string[]) => Promise<string>;
  readonly readOutput: (path: string) => Promise<Uint8Array>;
}

const runSay = (args: string[]) =>
  new Promise<string>((resolve, reject) => {
    execFile("/usr/bin/say", args, { timeout: 30_000, maxBuffer: 4 * 1024 * 1024 }, (error, out) =>
      error ? reject(error) : resolve(String(out)),
    );
  });

export function systemSpeaking(
  options: SystemSpeakingOptions = {
    platform: process.platform,
    run: runSay,
    readOutput: async (path) => Uint8Array.from(await readFile(path)),
  },
): SpeakingAdapter & { readonly available: boolean } {
  const available = options.platform === "darwin";
  // Listing takes about 3 s, so it is read once and kept (tried again after a failure).
  let installed: Promise<ListedVoice[]> | null = null;
  const listVoices = async () => {
    if (!available) throw new VoiceProviderError("unsupported");
    installed ??= options.run(["-v", "?"]).then(parseSayVoices);
    return installed.catch((error: unknown) => {
      installed = null;
      throw error;
    });
  };
  return {
    available,
    checkKey: async () => undefined,
    listVoices,
    synthesize: async (_context, request) => {
      const voices = await listVoices();
      if (request.voiceId && !voices.some((voice) => voice.id === request.voiceId))
        throw new VoiceProviderError("unknown", "This computer does not have that voice.");
      const base = join(tmpdir(), `djl-voice-${randomUUID()}`);
      const textPath = `${base}.txt`;
      const outputPath = `${base}.wav`;
      try {
        await writeFile(textPath, request.text, { mode: 0o600 });
        await options.run([
          ...(request.voiceId ? ["-v", request.voiceId] : []),
          "-r",
          String(Math.round(BASE_WORDS_PER_MINUTE * request.speed)),
          "-o",
          outputPath,
          "--file-format=WAVE",
          "--data-format=LEI16@22050",
          "-f",
          textPath,
        ]);
        return { mimeType: "audio/wav", bytes: await options.readOutput(outputPath) };
      } catch (error) {
        if (error instanceof VoiceProviderError) throw error;
        throw new VoiceProviderError("unknown", "The system voice could not speak.");
      } finally {
        await Promise.all([rm(textPath, { force: true }), rm(outputPath, { force: true })]);
      }
    },
  };
}
