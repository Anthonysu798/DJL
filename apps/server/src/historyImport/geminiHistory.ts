// FILE: geminiHistory.ts
// Purpose: Finds the chats Gemini CLI saved and reads one into plain messages. They continue on
//          DJL's Gemini provider, which loads the session or, failing that, starts one with the
//          transcript.
// Layer: Server history import
//
// Layout: ~/.gemini/tmp/<project>/chats/session-*.json(l). Older chats are one JSON document
// `{ sessionId, startTime, lastUpdated, messages: [{ id, type: "user" | "gemini", content,
// timestamp }] }`; newer ones are JSONL: a header line, one line per message (rewritten under
// the same id as it progresses) and `$set` lines. The project folder is a SHA-256 of the
// project path, and newer chats also name it in the first turn's `<session_context>`.

import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import {
  clampMessages,
  cleanUserText,
  contentText,
  type ExternalChat,
  type ExternalMessage,
  historyScanCache,
  isInjectedTurn,
  isoOr,
  titleFrom,
} from "./historyFiles";

export function geminiProjectHash(folder: string): string {
  return createHash("sha256").update(folder).digest("hex");
}

const WORKSPACE_LINE = /\*\*Workspace Directories:\*\*\s*\n\s*- (.+)/;

interface GeminiSession {
  readonly id: string | null;
  readonly cwd: string | null;
  readonly createdAt: string | null;
  readonly messages: ExternalMessage[];
}

function geminiText(content: unknown): string {
  return contentText(content).trim();
}

export function parseGeminiSession(raw: string): GeminiSession {
  const records: Record<string, unknown>[] = [];
  let id: string | null = null;
  let createdAt: string | null = null;
  const trimmed = raw.trimStart();
  if (trimmed.startsWith("{") && !trimmed.includes("\n{")) {
    // One JSON document (older Gemini CLI).
    try {
      const document = JSON.parse(raw) as Record<string, unknown>;
      id = typeof document.sessionId === "string" ? document.sessionId : null;
      createdAt = typeof document.startTime === "string" ? document.startTime : null;
      for (const message of Array.isArray(document.messages) ? document.messages : []) {
        if (message && typeof message === "object")
          records.push(message as Record<string, unknown>);
      }
    } catch {
      // Not one document after all: read it as lines below.
    }
  }
  if (records.length === 0) {
    // JSONL: later lines with the same id replace earlier ones.
    const byId = new Map<string, number>();
    for (const line of raw.split("\n")) {
      if (!line.trim()) continue;
      let record: Record<string, unknown>;
      try {
        record = JSON.parse(line) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (record.$set) continue;
      if (typeof record.sessionId === "string") id ??= record.sessionId;
      if (typeof record.startTime === "string") createdAt ??= record.startTime;
      if (record.type !== "user" && record.type !== "gemini") continue;
      const key = typeof record.id === "string" ? record.id : null;
      const existing = key ? byId.get(key) : undefined;
      if (existing !== undefined) records[existing] = record;
      else {
        if (key) byId.set(key, records.length);
        records.push(record);
      }
    }
  }
  let cwd: string | null = null;
  const messages: ExternalMessage[] = [];
  for (const record of records) {
    const text = geminiText(record.content);
    const at = isoOr(record.timestamp, createdAt ?? new Date(0).toISOString());
    if (record.type === "user") {
      if (text.startsWith("<session_context>")) {
        cwd ??= WORKSPACE_LINE.exec(text)?.[1]?.trim() ?? null;
        continue;
      }
      const words = cleanUserText(text);
      if (words && !isInjectedTurn(words))
        messages.push({ role: "user", text: words, createdAt: at });
    } else if (record.type === "gemini" && text) {
      if (messages.at(-1)?.role === "assistant")
        messages[messages.length - 1] = { role: "assistant", text, createdAt: at };
      else messages.push({ role: "assistant", text, createdAt: at });
    }
  }
  return { id, cwd, createdAt, messages: clampMessages(messages) };
}

export async function listGeminiChats(input: {
  readonly geminiDir: string;
  /** Project folders, for chats that name their project only by its hash. */
  readonly folders: readonly string[];
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const tmp = path.join(input.geminiDir, "tmp");
  const folderByHash = new Map(input.folders.map((folder) => [geminiProjectHash(folder), folder]));
  const found: Array<{
    file: string;
    project: string;
    size: number;
    mtime: Date;
    birthtime: Date;
  }> = [];
  for (const project of await readdir(tmp).catch(() => [] as string[])) {
    const chatsDir = path.join(tmp, project, "chats");
    for (const name of await readdir(chatsDir).catch(() => [] as string[])) {
      if (!/\.jsonl?$/.test(name)) continue;
      const file = path.join(chatsDir, name);
      const info = await stat(file).catch(() => null);
      if (info?.isFile() && info.size > 0) {
        found.push({
          file,
          project,
          size: info.size,
          mtime: info.mtime,
          birthtime: info.birthtime,
        });
      }
    }
  }
  const chats: ExternalChat[] = [];
  for (const entry of found
    .toSorted((left, right) => right.mtime.getTime() - left.mtime.getTime())
    .slice(0, input.limit)) {
    const summary = await historyScanCache.summary(
      "gemini",
      entry.file,
      { size: entry.size, mtimeMs: entry.mtime.getTime() },
      async () => {
        const session = parseGeminiSession(await readFile(entry.file, "utf8").catch(() => ""));
        const question = session.messages.find((message) => message.role === "user")?.text;
        return question
          ? { id: session.id, cwd: session.cwd, createdAt: session.createdAt, question }
          : null;
      },
    );
    const cwd = summary?.cwd ?? folderByHash.get(entry.project) ?? null;
    if (!summary || !cwd) continue;
    const id = summary.id ?? path.basename(entry.file).replace(/\.jsonl?$/, "");
    chats.push({
      provider: "gemini",
      externalId: id,
      cwd,
      title: titleFrom(summary.question, "Gemini chat"),
      createdAt: summary.createdAt
        ? isoOr(summary.createdAt, entry.birthtime.toISOString())
        : entry.birthtime.toISOString(),
      updatedAt: entry.mtime.toISOString(),
      source: "Gemini CLI",
      model: null,
      filePath: entry.file,
      readMessages: async () =>
        parseGeminiSession(await readFile(entry.file, "utf8").catch(() => "")).messages,
    });
  }
  return chats;
}
