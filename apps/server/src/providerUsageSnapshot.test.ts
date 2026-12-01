// FILE: providerUsageSnapshot.test.ts
// Purpose: Usage archives are read without loading whole (possibly huge) files: Codex sessions
// from the end, past chunk boundaries and multi-byte text; Claude transcripts line by line.

import {
  appendFileSync,
  closeSync,
  ftruncateSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import nodePath from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { loadLocalProviderUsageLines } from "./providerUsageSnapshot";

const dirs: string[] = [];

afterEach(() => {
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

function claudeAssistantLine(id: string, outputTokens: number): string {
  return JSON.stringify({
    type: "assistant",
    sessionId: "session-1",
    requestId: id,
    timestamp: new Date().toISOString(),
    message: {
      model: "claude-sonnet-4-6",
      usage: { input_tokens: 0, output_tokens: outputTokens },
    },
  });
}

describe("loadLocalProviderUsageLines (claudeAgent)", () => {
  const previousConfigDir = process.env.CLAUDE_CONFIG_DIR;
  afterEach(() => {
    if (previousConfigDir === undefined) delete process.env.CLAUDE_CONFIG_DIR;
    else process.env.CLAUDE_CONFIG_DIR = previousConfigDir;
  });

  it("counts a transcript too large to hold in memory, line by line", async () => {
    const configDir = mkdtempSync(nodePath.join(os.tmpdir(), "djl-claude-usage-"));
    dirs.push(configDir);
    process.env.CLAUDE_CONFIG_DIR = configDir;
    const projectDir = nodePath.join(configDir, "projects", "-tmp-project");
    mkdirSync(projectDir, { recursive: true });
    const transcript = nodePath.join(projectDir, "big.jsonl");
    // A multi-byte line across read chunks, then a 600 MB run of zero bytes (sparse, so cheap
    // on disk): bigger than the longest string Node can make, as heavy agent sessions get.
    const filler = JSON.stringify({ type: "user", text: "汉".repeat(700_000) });
    writeFileSync(
      transcript,
      `${filler}\n${claudeAssistantLine("r1", 1_000)}\n${claudeAssistantLine("r2", 500)}\n`,
      "utf8",
    );
    const handle = openSync(transcript, "r+");
    ftruncateSync(handle, 600 * 1024 * 1024);
    closeSync(handle);
    appendFileSync(transcript, `\n${claudeAssistantLine("r3", 25)}\n`, "utf8");

    const lines = await loadLocalProviderUsageLines({
      provider: "claudeAgent",
      homeDir: configDir,
    });

    expect(lines.find((line) => line.label === "24h")?.value).toBe("1.5K tokens");
  }, 30_000);
});
