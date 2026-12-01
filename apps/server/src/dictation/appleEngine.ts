// FILE: appleEngine.ts
// Purpose: Talks to the bundled macOS `djl-dictation-helper` (Apple on-device speech) through its
// NDJSON command-line contract: status, install-assets, transcribe.

import { spawn } from "node:child_process";

import type { DictationAppleStatus } from "@djl/contracts";

import { DictationError } from "./audio";

export interface AppleHelperStatus {
  readonly available: boolean;
  readonly api: "speechTranscriber" | "dictationTranscriber" | "sfSpeech" | null;
  readonly locale: string;
  readonly localeSupported: boolean;
  readonly assetsInstalled: boolean;
  readonly authorization: "authorized" | "denied" | "notDetermined" | "restricted" | "notRequired";
}

type HelperLine =
  | ({ type: "status" } & AppleHelperStatus)
  | { type: "progress"; fraction: number }
  | { type: "result"; text?: string }
  | { type: "error"; code: string; message: string };

function runHelper(input: {
  readonly helperPath: string;
  readonly args: readonly string[];
  readonly signal?: AbortSignal;
  readonly timeoutMs: number;
  readonly onLine?: (line: HelperLine) => void;
}): Promise<HelperLine> {
  return new Promise((resolve, reject) => {
    const child = spawn(input.helperPath, [...input.args], { stdio: ["ignore", "pipe", "ignore"] });
    let buffer = "";
    let last: HelperLine | null = null;
    const timer = setTimeout(() => child.kill("SIGTERM"), input.timeoutMs);
    const onAbort = () => child.kill("SIGTERM");
    input.signal?.addEventListener("abort", onAbort, { once: true });
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      buffer += chunk;
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        const text = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
        if (!text) continue;
        try {
          const line = JSON.parse(text) as HelperLine;
          last = line;
          input.onLine?.(line);
        } catch {
          // Ignore non-JSON noise; the contract's final line decides the outcome.
        }
      }
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(
        new DictationError("engineUnavailable", `Apple speech could not start: ${error.message}`),
      );
    });
    child.on("close", () => {
      clearTimeout(timer);
      input.signal?.removeEventListener("abort", onAbort);
      if (input.signal?.aborted) {
        reject(new DictationError("cancelled", "Cancelled."));
        return;
      }
      if (!last) {
        reject(new DictationError("failed", "Apple speech stopped without an answer."));
        return;
      }
      resolve(last);
    });
  });
}

function toDictationError(line: { code: string; message: string }): DictationError {
  switch (line.code) {
    case "noSpeech":
      return new DictationError("noSpeech", "No speech was heard in the recording.");
    case "badInput":
      return new DictationError("badAudio", line.message);
    case "assetsMissing":
    case "localeUnsupported":
    case "permissionDenied":
    case "unavailable":
      return new DictationError("engineUnavailable", line.message);
    default:
      return new DictationError("failed", line.message);
  }
}

export function appleStatusFromHelper(status: AppleHelperStatus | null): DictationAppleStatus {
  const base = {
    api: status?.api ?? null,
    locale: status?.locale ?? null,
    progress: null,
    error: null,
  };
  if (!status || !status.available || !status.api) return { ...base, state: "unsupported" };
  if (!status.localeSupported) return { ...base, state: "localeUnsupported" };
  if (
    status.api === "sfSpeech" &&
    status.authorization !== "authorized" &&
    status.authorization !== "notRequired"
  ) {
    return { ...base, state: "permissionNeeded" };
  }
  if (!status.assetsInstalled) return { ...base, state: "needsAssets" };
  return { ...base, state: "ready" };
}

export function createAppleEngine(options: {
  readonly helperPath: string | null;
  readonly platform: NodeJS.Platform;
}) {
  const helperPath = options.platform === "darwin" ? options.helperPath : null;
  return {
    supported: helperPath !== null,
    async status(locale: string): Promise<AppleHelperStatus | null> {
      if (!helperPath) return null;
      const line = await runHelper({
        helperPath,
        args: ["status", "--locale", locale],
        timeoutMs: 15_000,
      });
      if (line.type === "error") throw toDictationError(line);
      return line.type === "status" ? line : null;
    },
    async installAssets(
      locale: string,
      onProgress: (fraction: number) => void,
      signal: AbortSignal,
    ): Promise<void> {
      if (!helperPath)
        throw new DictationError("engineUnavailable", "Apple speech is not available here.");
      const line = await runHelper({
        helperPath,
        args: ["install-assets", "--locale", locale],
        signal,
        timeoutMs: 30 * 60_000,
        onLine: (event) => {
          if (event.type === "progress") onProgress(Math.min(1, Math.max(0, event.fraction)));
        },
      });
      if (line.type === "error") throw toDictationError(line);
    },
    async transcribe(wavPath: string, locale: string, signal: AbortSignal): Promise<string> {
      if (!helperPath)
        throw new DictationError("engineUnavailable", "Apple speech is not available here.");
      const line = await runHelper({
        helperPath,
        args: ["transcribe", "--input", wavPath, "--locale", locale, "--timeout-ms", "120000"],
        signal,
        timeoutMs: 130_000,
      });
      if (line.type === "error") throw toDictationError(line);
      const text = line.type === "result" ? (line.text ?? "").trim() : "";
      if (!text) throw new DictationError("noSpeech", "No speech was heard in the recording.");
      return text;
    },
  };
}

export type AppleEngine = ReturnType<typeof createAppleEngine>;
