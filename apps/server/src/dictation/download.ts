// FILE: download.ts
// Purpose: Downloads a pinned dictation file (Whisper model or speech runtime) over HTTPS from a
// trusted host, streaming it to a staging path while enforcing its exact size and SHA-256.

import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { dirname } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const MAX_REDIRECTS = 8;
const TRUSTED_HOSTS = [
  "huggingface.co",
  "hf.co",
  "hf-mirror.com",
  "github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
];

export function isTrustedDictationHost(hostname: string): boolean {
  return TRUSTED_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
}

async function fetchTrusted(
  rawUrl: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch,
  redirects = 0,
): Promise<Response> {
  if (redirects > MAX_REDIRECTS) throw new Error("The download was redirected too many times.");
  const url = new URL(rawUrl);
  if (url.protocol !== "https:" || !isTrustedDictationHost(url.hostname)) {
    throw new Error(`The download address is not trusted: ${url.origin}`);
  }
  const response = await fetchImpl(url, { redirect: "manual", signal });
  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (!location) throw new Error("The download redirect had no destination.");
    return fetchTrusted(new URL(location, url).toString(), signal, fetchImpl, redirects + 1);
  }
  if (!response.ok || !response.body) {
    throw new Error(`The download failed with HTTP ${response.status}.`);
  }
  return response;
}

/**
 * Downloads `urls` in order (first that works wins) into `destination`. The file only appears at
 * `destination` after its size and SHA-256 match; partial files are removed.
 */
export async function downloadVerifiedFile(input: {
  readonly urls: readonly string[];
  readonly destination: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly signal: AbortSignal;
  readonly onProgress: (downloadedBytes: number) => void;
  readonly fetchImpl?: typeof fetch;
}): Promise<void> {
  const fetchImpl = input.fetchImpl ?? globalThis.fetch;
  const partial = `${input.destination}.partial`;
  await mkdir(dirname(input.destination), { recursive: true, mode: 0o700 });
  let lastError: unknown = null;
  for (const url of input.urls) {
    input.signal.throwIfAborted();
    await rm(partial, { force: true });
    try {
      const response = await fetchTrusted(url, input.signal, fetchImpl);
      const contentLength = Number(response.headers.get("content-length"));
      if (Number.isFinite(contentLength) && contentLength > input.sizeBytes) {
        throw new Error("The downloaded file is larger than expected.");
      }
      const hash = createHash("sha256");
      let bytes = 0;
      const source = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
      source.on("data", (chunk: Buffer) => {
        bytes += chunk.byteLength;
        if (bytes > input.sizeBytes) {
          source.destroy(new Error("The downloaded file is larger than expected."));
          return;
        }
        hash.update(chunk);
        input.onProgress(bytes);
      });
      await pipeline(source, createWriteStream(partial, { flags: "wx", mode: 0o600 }), {
        signal: input.signal,
      });
      if (bytes !== input.sizeBytes) {
        throw new Error(`The download stopped early (${bytes} of ${input.sizeBytes} bytes).`);
      }
      if (hash.digest("hex") !== input.sha256) {
        throw new Error("The downloaded file failed its integrity check.");
      }
      await rename(partial, input.destination);
      return;
    } catch (error) {
      await rm(partial, { force: true });
      if (input.signal.aborted) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("The download failed.");
}
