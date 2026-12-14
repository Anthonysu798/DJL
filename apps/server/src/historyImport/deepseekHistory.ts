// FILE: deepseekHistory.ts
// Purpose: Finds the chats the DeepSeek harness (`dsh`, also behind the DeepSeek desktop app)
//          saved, and reads one into plain messages. They continue on DJL's DeepSeek provider,
//          which starts a new session and hands it the transcript.
// Layer: Server history import
//
// Layout: $DSH_HOME/sessions (default ~/.dsh/sessions)/<folder>/session-<id>/session.vN.jsonl(.zstd);
// the highest N is the current file. Line one is the header `{ type: "session", id, cwd,
// createdAt, delegationDepth }`; then `{ type, time, data }` records: "user/message"
// (data.content), "assistant/message" (data.message.content) and "session/title".

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";

import {
  clampMessages,
  cleanUserText,
  contentText,
  type ExternalChat,
  type ExternalMessage,
  fileStamp,
  historyScanCache,
  isInjectedTurn,
  isoOr,
  mapLimit,
  SCAN_CONCURRENCY,
  titleFrom,
} from "./historyFiles";

type ZstdDecompress = (input: Buffer) => Buffer;

function zstdDecompressor(): ZstdDecompress {
  const nodeZstd = (zlib as { zstdDecompressSync?: ZstdDecompress }).zstdDecompressSync;
  if (nodeZstd) return nodeZstd;
  const bun = (globalThis as { Bun?: { zstdDecompressSync?: (input: Uint8Array) => Uint8Array } })
    .Bun;
  if (bun?.zstdDecompressSync) {
    const bunZstd = bun.zstdDecompressSync;
    return (input) => Buffer.from(bunZstd(input));
  }
  throw new Error("zstd is not available in this runtime");
}

const ZSTD_MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);

/**
 * DeepSeek appends one zstd frame per write. Node decodes every frame; Bun stops after the
 * first, so frames are decoded one by one: a segment runs from one frame mark to the next,
 * and grows past a mark that turns out to sit inside compressed data.
 */
export function decompressZstdFrames(data: Buffer, decompress = zstdDecompressor()): Buffer {
  const whole = decompress(data);
  const marks: number[] = [];
  for (let at = data.indexOf(ZSTD_MAGIC); at !== -1; at = data.indexOf(ZSTD_MAGIC, at + 1)) {
    marks.push(at);
  }
  if (marks.length <= 1) return whole;
  const parts: Buffer[] = [];
  let start = marks[0]!;
  for (let index = 1; index <= marks.length; index += 1) {
    const end = index < marks.length ? marks[index]! : data.length;
    try {
      parts.push(decompress(data.subarray(start, end)));
      start = end;
    } catch {
      // A false mark inside a frame: keep growing this segment.
    }
  }
  const joined = Buffer.concat(parts);
  // Whichever reading got further is the complete one.
  return joined.length > whole.length ? joined : whole;
}

async function readLines(file: string): Promise<string[]> {
  const raw = await readFile(file);
  const text = (
    file.endsWith(".zstd") || file.endsWith(".zst") ? decompressZstdFrames(raw) : raw
  ).toString("utf8");
  return text.split("\n");
}

function parse(line: string): Record<string, unknown> | null {
  if (!line || line.length > 4 * 1024 * 1024) return null;
  try {
    const value = JSON.parse(line) as unknown;
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** The current file of a session folder: the highest `session.vN` version. */
async function currentSessionFile(dir: string): Promise<string | null> {
  const names = await readdir(dir).catch(() => [] as string[]);
  let best: { name: string; version: number } | null = null;
  for (const name of names) {
    const match = /^session(?:\.v(\d+))?\.jsonl(?:\.zstd|\.zst)?$/.exec(name);
    if (!match) continue;
    const version = Number(match[1] ?? 0);
    if (!best || version > best.version) best = { name, version };
  }
  return best ? path.join(dir, best.name) : null;
}

interface DshSession {
  readonly id: string;
  readonly cwd: string;
  readonly createdAt: string;
  readonly title: string | null;
  readonly messages: ExternalMessage[];
  readonly model: string | null;
}

export async function readDshSession(file: string): Promise<DshSession | null> {
  const lines = await readLines(file);
  let header: Record<string, unknown> | null = null;
  let title: string | null = null;
  let fallbackTitle: string | null = null;
  let model: string | null = null;
  const messages: ExternalMessage[] = [];
  for (const line of lines) {
    const record = parse(line);
    if (!record) continue;
    if (!header) {
      if (record.type !== "session") return null;
      // A subagent's own session: its parent chat is the one to bring over.
      if (
        record.origin === "subagent" ||
        (typeof record.delegationDepth === "number" && record.delegationDepth > 0)
      ) {
        return null;
      }
      header = record;
      continue;
    }
    const data = (record.data ?? {}) as Record<string, unknown>;
    const at = isoOr(record.time, isoOr(header.createdAt, new Date(0).toISOString()));
    if (record.type === "session/title" && typeof data.title === "string") {
      const kind = (data.source as { kind?: unknown } | undefined)?.kind;
      if (kind === "fallback") fallbackTitle ??= data.title;
      else title = data.title;
    } else if (record.type === "user/message") {
      const kind = (data.source as { kind?: unknown } | undefined)?.kind;
      if (kind !== undefined && kind !== null && kind !== "user") continue;
      const text = cleanUserText(contentText(data.content));
      if (text && !isInjectedTurn(text)) messages.push({ role: "user", text, createdAt: at });
    } else if (record.type === "assistant/message") {
      const message = (data.message ?? {}) as { content?: unknown; source?: unknown };
      const text = contentText(message.content).trim();
      const source = message.source as { model?: unknown } | undefined;
      if (typeof source?.model === "string") model = source.model;
      if (!text) continue;
      // A turn keeps the agent's last answer.
      if (messages.at(-1)?.role === "assistant")
        messages[messages.length - 1] = { role: "assistant", text, createdAt: at };
      else messages.push({ role: "assistant", text, createdAt: at });
    }
  }
  if (!header || typeof header.id !== "string" || typeof header.cwd !== "string") return null;
  return {
    id: header.id,
    cwd: header.cwd,
    createdAt: isoOr(header.createdAt, new Date(0).toISOString()),
    title: title ?? fallbackTitle,
    messages: clampMessages(messages),
    model,
  };
}

export async function listDeepseekChats(input: {
  readonly dshHome: string;
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const root = path.join(input.dshHome, "sessions");
  const found: Array<{ file: string; size: number; mtimeMs: number }> = [];
  for (const folder of await readdir(root).catch(() => [] as string[])) {
    for (const session of await readdir(path.join(root, folder)).catch(() => [] as string[])) {
      if (!session.startsWith("session-")) continue;
      const file = await currentSessionFile(path.join(root, folder, session));
      if (!file) continue;
      const stamp = await fileStamp(file);
      if (stamp) found.push({ file, ...stamp });
    }
  }
  const newest = found
    .toSorted((left, right) => right.mtimeMs - left.mtimeMs)
    .slice(0, input.limit);
  // Decompressing a session is the slow part: only changed sessions are read again.
  const summaries = await mapLimit(newest, SCAN_CONCURRENCY, (entry) =>
    historyScanCache.summary("deepseek", entry.file, entry, async () => {
      const session = await readDshSession(entry.file).catch(() => null);
      const question = session?.messages.find((message) => message.role === "user")?.text;
      return session && question
        ? {
            id: session.id,
            cwd: session.cwd,
            createdAt: session.createdAt,
            title: session.title,
            question,
          }
        : null;
    }),
  );
  const chats: ExternalChat[] = [];
  for (const [index, summary] of summaries.entries()) {
    if (!summary) continue;
    const entry = newest[index]!;
    chats.push({
      provider: "deepseek",
      externalId: summary.id,
      cwd: summary.cwd,
      title: titleFrom(summary.title ?? summary.question, "DeepSeek chat"),
      createdAt: summary.createdAt,
      updatedAt: new Date(entry.mtimeMs).toISOString(),
      source: "DeepSeek",
      model: null,
      filePath: entry.file,
      readMessages: async () => (await readDshSession(entry.file))?.messages ?? [],
    });
  }
  return chats;
}
