// FILE: providerUsageSnapshot.test.ts
// Purpose: Usage archives are read without loading whole (possibly huge) files. Codex session
// archives are read from the end, so the final token_count is found past chunk boundaries and
// multi-byte text. Claude transcripts are scanned in fixed-size reads, so a multi-GB archive
// cannot run the server out of memory.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import nodePath from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { loadLocalProviderUsageLines, readClaudeUsageSamples } from "./providerUsageSnapshot";

const dirs: string[] = [];

afterEach(() => {
  vi.restoreAllMocks();
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tokenCount(totalTokens: number): string {
  return JSON.stringify({
    type: "event_msg",
    timestamp: new Date().toISOString(),
    payload: { type: "token_count", info: { total_token_usage: { total_tokens: totalTokens } } },
  });
}

function writeSession(homePath: string, name: string, lines: string[]): void {
  const now = new Date();
  const dayDir = nodePath.join(
    homePath,
    "sessions",
    `${now.getFullYear()}`,
    `${String(now.getMonth() + 1).padStart(2, "0")}`,
    `${String(now.getDate()).padStart(2, "0")}`,
  );
  mkdirSync(dayDir, { recursive: true });
  writeFileSync(nodePath.join(dayDir, name), `${lines.join("\n")}\n`, "utf8");
}

describe("loadLocalProviderUsageLines (codex)", () => {
  it("finds the last token_count behind chunk boundaries and multi-byte filler", async () => {
    const homePath = mkdtempSync(nodePath.join(os.tmpdir(), "djl-codex-usage-"));
    dirs.push(homePath);
    // ~900 KB of 3-byte characters after the final token_count spans several 256 KB chunks.
    const filler = JSON.stringify({ type: "response_item", text: "汉".repeat(150_000) });
    writeSession(homePath, "a.jsonl", [tokenCount(10), tokenCount(1_200), filler, filler]);
    writeSession(homePath, "b.jsonl", [tokenCount(300)]);

    const lines = await loadLocalProviderUsageLines({
      provider: "codex",
      homeDir: homePath,
      homePath,
    });

    const day = lines.find((line) => line.label === "24h");
    expect(day?.value).toBe("1.5K tokens");
    expect(day?.subtitle).toBe("2 recent sessions");
  });
});

function makeTranscript(lines: string[]): string {
  const dir = mkdtempSync(nodePath.join(os.tmpdir(), "djl-claude-usage-"));
  dirs.push(dir);
  const file = nodePath.join(dir, "transcript.jsonl");
  writeFileSync(file, lines.join("\n"), "utf8");
  return file;
}

function assistantLine(input: {
  timestamp: string;
  totalTokens: number;
  sessionId?: string;
  messageId?: string;
}): string {
  return JSON.stringify({
    type: "assistant",
    timestamp: input.timestamp,
    ...(input.sessionId ? { sessionId: input.sessionId } : {}),
    message: {
      ...(input.messageId ? { id: input.messageId } : {}),
      model: "claude-opus-4-5",
      usage: { input_tokens: input.totalTokens, output_tokens: 0 },
    },
  });
}

describe("readClaudeUsageSamples", () => {
  it("reads samples from the transcript in pieces, never the whole file at once", async () => {
    // A record carrying no session or message id falls back to its line number, so the
    // blank line has to keep its place in the count for that key to stay stable.
    const file = makeTranscript([
      JSON.stringify({ type: "user", timestamp: "2026-08-14T09:00:00.000Z" }),
      "",
      assistantLine({ timestamp: "2026-08-14T10:00:00.000Z", totalTokens: 40 }),
      assistantLine({
        timestamp: "2026-08-14T11:00:00.000Z",
        totalTokens: 60,
        sessionId: "session-a",
        messageId: "message-a",
      }),
      "not-json",
    ]);
    const readFile = vi.spyOn(fs, "readFile");

    await expect(readClaudeUsageSamples(file)).resolves.toEqual([
      {
        sessionId: `${file}:2`,
        timestampMs: Date.parse("2026-08-14T10:00:00.000Z"),
        totalTokens: 40,
        model: "claude-opus-4-5",
      },
      {
        sessionId: "session-a",
        timestampMs: Date.parse("2026-08-14T11:00:00.000Z"),
        totalTokens: 60,
        model: "claude-opus-4-5",
      },
    ]);
    expect(readFile).not.toHaveBeenCalled();
  });

  it("parses only the records that carry a usage key", async () => {
    const file = makeTranscript([
      JSON.stringify({
        type: "user",
        timestamp: "2026-08-14T09:00:00.000Z",
        message: { content: "x".repeat(64 * 1024) },
      }),
      assistantLine({ timestamp: "2026-08-14T10:00:00.000Z", totalTokens: 40 }),
      JSON.stringify({
        type: "user",
        timestamp: "2026-08-14T10:30:00.000Z",
        toolUseResult: { usage: { input_tokens: 5, output_tokens: 7 } },
      }),
    ]);
    const parse = vi.spyOn(JSON, "parse");

    await expect(readClaudeUsageSamples(file)).resolves.toEqual([
      {
        sessionId: `${file}:1`,
        timestampMs: Date.parse("2026-08-14T10:00:00.000Z"),
        totalTokens: 40,
        model: "claude-opus-4-5",
      },
      {
        sessionId: `${file}:2`,
        timestampMs: Date.parse("2026-08-14T10:30:00.000Z"),
        totalTokens: 12,
        model: null,
      },
    ]);
    // The 64 KiB prompt record has no usage key, so it is never decoded or parsed.
    const transcriptParses = parse.mock.calls.filter(
      ([text]) => typeof text === "string" && text.includes("2026-08-14T"),
    );
    expect(transcriptParses).toHaveLength(2);
  });

  it("parses records that span two reads", async () => {
    // The first record ends just before the 64 KiB read boundary, so each assistant
    // record that follows starts in one read and ends in the next.
    const filler = JSON.stringify({ type: "user", message: { content: "" } });
    const first = filler.replace('""', `"${"x".repeat(65_500 - filler.length)}"`);
    const assistant = (index: number) =>
      assistantLine({
        timestamp: "2026-08-14T10:00:00.000Z",
        totalTokens: 10 + index,
        sessionId: "session-a",
        messageId: `message-${index}`,
      });
    const file = makeTranscript([
      first,
      ...Array.from({ length: 800 }, (_, index) => assistant(index)),
    ]);

    const samples = await readClaudeUsageSamples(file);
    expect(samples.map((sample) => sample.totalTokens)).toEqual(
      Array.from({ length: 800 }, (_, index) => 10 + index),
    );
  });

  it("still dedupes a repeated message within one transcript", async () => {
    const repeated = assistantLine({
      timestamp: "2026-08-14T10:00:00.000Z",
      totalTokens: 40,
      sessionId: "session-a",
      messageId: "message-a",
    });
    const file = makeTranscript([repeated, repeated]);

    await expect(readClaudeUsageSamples(file)).resolves.toHaveLength(1);
  });

  it("returns no samples for a missing transcript", async () => {
    const file = makeTranscript([]);

    await expect(readClaudeUsageSamples(`${file}.absent`)).resolves.toEqual([]);
  });

  it("skips an oversized record and resumes at the next line", async () => {
    const oversizedAssistantLine = JSON.stringify({
      type: "assistant",
      timestamp: "2026-08-14T10:30:00.000Z",
      message: {
        model: "claude-opus-4-5",
        content: "x".repeat(2 * 1024 * 1024),
        usage: { input_tokens: 50, output_tokens: 0 },
      },
    });
    const file = makeTranscript([
      assistantLine({ timestamp: "2026-08-14T10:00:00.000Z", totalTokens: 40 }),
      oversizedAssistantLine,
      assistantLine({ timestamp: "2026-08-14T11:00:00.000Z", totalTokens: 60 }),
    ]);

    await expect(readClaudeUsageSamples(file)).resolves.toEqual([
      {
        sessionId: `${file}:0`,
        timestampMs: Date.parse("2026-08-14T10:00:00.000Z"),
        totalTokens: 40,
        model: "claude-opus-4-5",
      },
      {
        sessionId: `${file}:2`,
        timestampMs: Date.parse("2026-08-14T11:00:00.000Z"),
        totalTokens: 60,
        model: "claude-opus-4-5",
      },
    ]);
  });
});
