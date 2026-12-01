import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { downloadVerifiedFile, isTrustedDictationHost } from "./download";

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "djl-dictation-download-"));
  dirs.push(dir);
  return dir;
}
const body = Buffer.from("whisper model bytes");
const sha256 = createHash("sha256").update(body).digest("hex");
const okFetch = (async () => new Response(body, { status: 200 })) as unknown as typeof fetch;

describe("downloadVerifiedFile", () => {
  it("writes the file only after its size and hash match", async () => {
    const destination = join(tempDir(), "models", "ggml-base.bin");
    let progress = 0;
    await downloadVerifiedFile({
      urls: ["https://huggingface.co/x/ggml-base.bin"],
      destination,
      sizeBytes: body.length,
      sha256,
      signal: new AbortController().signal,
      onProgress: (bytes) => (progress = bytes),
      fetchImpl: okFetch,
    });
    expect(readFileSync(destination).equals(body)).toBe(true);
    expect(progress).toBe(body.length);
  });

  it("rejects a bad hash and leaves no file behind", async () => {
    const destination = join(tempDir(), "ggml-base.bin");
    await expect(
      downloadVerifiedFile({
        urls: ["https://huggingface.co/x/ggml-base.bin"],
        destination,
        sizeBytes: body.length,
        sha256: "0".repeat(64),
        signal: new AbortController().signal,
        onProgress: () => {},
        fetchImpl: okFetch,
      }),
    ).rejects.toThrow(/integrity/);
    expect(existsSync(destination)).toBe(false);
    expect(existsSync(`${destination}.partial`)).toBe(false);
  });

  it("falls back to the mirror when the first host fails", async () => {
    const destination = join(tempDir(), "ggml-base.bin");
    const calls: string[] = [];
    const fetchImpl = (async (url: URL) => {
      calls.push(url.hostname);
      return url.hostname === "huggingface.co"
        ? new Response("nope", { status: 503 })
        : new Response(body, { status: 200 });
    }) as unknown as typeof fetch;
    await downloadVerifiedFile({
      urls: ["https://huggingface.co/x/ggml-base.bin", "https://hf-mirror.com/x/ggml-base.bin"],
      destination,
      sizeBytes: body.length,
      sha256,
      signal: new AbortController().signal,
      onProgress: () => {},
      fetchImpl,
    });
    expect(calls).toEqual(["huggingface.co", "hf-mirror.com"]);
    expect(existsSync(destination)).toBe(true);
  });

  it("refuses untrusted hosts, including through redirects", async () => {
    expect(isTrustedDictationHost("evil.example.com")).toBe(false);
    expect(isTrustedDictationHost("cdn-lfs.huggingface.co")).toBe(true);
    const redirecting = (async () =>
      new Response(null, {
        status: 302,
        headers: { location: "https://evil.example.com/file" },
      })) as unknown as typeof fetch;
    await expect(
      downloadVerifiedFile({
        urls: ["https://github.com/x/file.zip"],
        destination: join(tempDir(), "file.zip"),
        sizeBytes: body.length,
        sha256,
        signal: new AbortController().signal,
        onProgress: () => {},
        fetchImpl: redirecting,
      }),
    ).rejects.toThrow(/not trusted/);
  });
});
