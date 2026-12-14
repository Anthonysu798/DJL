// FILE: historyFiles.ts
// Purpose: Shared pieces for reading other apps' chat histories: what a found chat and its
//          messages look like, line-by-line JSONL reading that survives huge files, and the
//          clean-up that drops text a tool injected into a turn (reminders, environment blocks).
// Layer: Server history import

import { mkdir, open, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/** The DJL providers a found chat continues on. */
export type ExternalChatProvider =
  | "codex"
  | "claudeAgent"
  | "cursor"
  | "opencode"
  | "deepseek"
  | "gemini"
  | "kimi"
  | "codebuddy";

/** An image the person attached to a message, as bytes. */
export interface ExternalImage {
  readonly name: string;
  readonly mimeType: string;
  readonly data: Buffer;
}

export interface ExternalMessage {
  readonly role: "user" | "assistant";
  readonly text: string;
  readonly createdAt: string;
  /** Images the person attached (user messages only). */
  readonly images?: ReadonlyArray<ExternalImage>;
}

/** A chat another app saved, found on this computer. */
export interface ExternalChat {
  readonly provider: ExternalChatProvider;
  /** The id the app resumes it by (Codex thread id, Claude session id, Cursor chat id). */
  readonly externalId: string;
  /** Where the chat ran. */
  readonly cwd: string;
  readonly title: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  /** Which app it came from, in the person's words ("Codex Desktop", "Claude Code"). */
  readonly source: string;
  /** The model the chat last ran on, when its history says; DJL continues it on the same one. */
  readonly model: string | null;
  /** The git branch the chat worked on, when its app recorded one. */
  readonly gitBranch?: string | null;
  readonly filePath: string;
  readonly readMessages: () => Promise<ExternalMessage[]>;
}

/** Lines longer than this are skipped (a pasted file or an image), not parsed. */
const MAX_LINE_CHARS = 4 * 1024 * 1024;
/** A chat keeps at most this many messages, the latest ones. */
export const MAX_IMPORTED_MESSAGES = 400;
/** One message keeps at most this much text. */
const MAX_MESSAGE_CHARS = 24_000;

/** Calls `onRecord` with each JSON line of a file; stops early when it returns false. */
/**
 * Reads a JSONL file record by record, in 1 MiB chunks. A line longer than `maxLineBytes` (a
 * pasted image, a huge tool output) is skipped without being decoded, which is where most of
 * the time goes in a big transcript. `onRecord` returning false stops the read.
 */
export async function forEachJsonLine(
  filePath: string,
  onRecord: (record: Record<string, unknown>) => boolean | void,
  options: { readonly maxLineBytes?: number } = {},
): Promise<void> {
  const maxLineBytes = options.maxLineBytes ?? MAX_LINE_CHARS;
  const handle = await open(filePath, "r");
  const chunk = Buffer.allocUnsafe(READ_CHUNK_BYTES);
  // The part of a line carried over from the previous chunk.
  let carry: Buffer[] = [];
  let carryBytes = 0;
  // Inside a line already known to be too long: drop bytes until its end.
  let skipping = false;
  const emit = (line: Buffer): boolean => {
    if (line.length === 0) return true;
    let record: unknown;
    try {
      record = JSON.parse(line.toString("utf8"));
    } catch {
      return true;
    }
    if (record && typeof record === "object" && !Array.isArray(record)) {
      return onRecord(record as Record<string, unknown>) !== false;
    }
    return true;
  };
  try {
    while (true) {
      const { bytesRead } = await handle.read(chunk, 0, READ_CHUNK_BYTES, null);
      if (bytesRead === 0) break;
      let start = 0;
      while (start < bytesRead) {
        const newline = chunk.indexOf(10, start);
        const end = newline === -1 || newline >= bytesRead ? bytesRead : newline;
        if (!skipping) {
          if (carryBytes + (end - start) > maxLineBytes) {
            skipping = true;
            carry = [];
            carryBytes = 0;
          } else if (newline === -1 || newline >= bytesRead) {
            // The line goes on in the next chunk: keep a copy (the buffer is reused).
            carry.push(Buffer.from(chunk.subarray(start, end)));
            carryBytes += end - start;
          } else {
            const piece = chunk.subarray(start, end);
            const line = carryBytes > 0 ? Buffer.concat([...carry, piece]) : piece;
            carry = [];
            carryBytes = 0;
            if (!emit(line)) return;
          }
        }
        if (newline === -1 || newline >= bytesRead) break;
        skipping = false;
        start = newline + 1;
      }
    }
    if (!skipping && carryBytes > 0) emit(Buffer.concat(carry));
  } finally {
    await handle.close();
  }
}

const READ_CHUNK_BYTES = 1024 * 1024;

/** Lines that only carry bulk (tool output, images) never hold what a chat's summary needs. */
export const SUMMARY_MAX_LINE_BYTES = 256 * 1024;

/** A file's size and modification time: what tells a cached summary is still current. */
export interface FileStamp {
  readonly size: number;
  readonly mtimeMs: number;
}

interface CachedSummary {
  readonly size: number;
  readonly mtimeMs: number;
  readonly value: unknown;
}

/**
 * What each history file said the last time it was read, kept by path and stamp. A scan reads
 * only the files that changed since; the cache is saved between runs, so a restart is quick too.
 */
class HistoryScanCache {
  private entries = new Map<string, CachedSummary>();
  private seen = new Set<string>();
  private dirty = false;
  private file: string | null = null;

  async load(file: string): Promise<void> {
    this.file = file;
    try {
      const parsed = JSON.parse(await readFile(file, "utf8")) as {
        version?: unknown;
        entries?: Record<string, CachedSummary>;
      };
      if (parsed.version !== SCAN_CACHE_VERSION || !parsed.entries) return;
      for (const [key, entry] of Object.entries(parsed.entries)) this.entries.set(key, entry);
    } catch {
      // No cache yet, or an unreadable one: the next scan reads every file.
    }
  }

  async save(): Promise<void> {
    if (!this.file || !this.dirty) return;
    this.dirty = false;
    const temp = `${this.file}.${process.pid}.tmp`;
    await mkdir(path.dirname(this.file), { recursive: true });
    await writeFile(
      temp,
      JSON.stringify({ version: SCAN_CACHE_VERSION, entries: Object.fromEntries(this.entries) }),
    );
    await rename(temp, this.file);
  }

  /** The summary `parse` gives for `filePath`, read again only when the file changed. */
  async summary<T>(
    scope: string,
    filePath: string,
    stamp: FileStamp,
    parse: () => Promise<T | null>,
  ): Promise<T | null> {
    const key = `${scope}:${filePath}`;
    this.seen.add(key);
    const cached = this.entries.get(key);
    if (cached && cached.size === stamp.size && cached.mtimeMs === stamp.mtimeMs) {
      return cached.value as T | null;
    }
    const value = await parse();
    this.entries.set(key, { size: stamp.size, mtimeMs: stamp.mtimeMs, value });
    this.dirty = true;
    return value;
  }

  /** After a complete scan: forgets files it did not see, so the cache cannot grow forever. */
  finishScan(): void {
    for (const key of this.entries.keys()) {
      if (!this.seen.has(key)) {
        this.entries.delete(key);
        this.dirty = true;
      }
    }
    this.seen.clear();
  }

  clear(): void {
    this.entries.clear();
    this.dirty = true;
  }
}

// Bump when a summary's shape changes, so old cached summaries are read again.
const SCAN_CACHE_VERSION = 1;

export const historyScanCache = new HistoryScanCache();

/** How many history files are read at once: enough to keep the disk busy, few enough not to
 *  crowd out the app. */
export const SCAN_CONCURRENCY = 8;

/** `fn` over `items`, at most `limit` at a time, results in the items' order. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index]!, index);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/** Size and modification time of a file, or null when it is not a readable file. */
export async function fileStamp(filePath: string): Promise<FileStamp | null> {
  const info = await stat(filePath).catch(() => null);
  return info?.isFile() ? { size: info.size, mtimeMs: info.mtimeMs } : null;
}

/** The text parts of a content value: a string, or an array of `{ type, text }` parts. */
export function contentText(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .flatMap((part) => {
      if (typeof part === "string") return [part];
      if (part && typeof part === "object") {
        const candidate = part as { type?: unknown; text?: unknown };
        if (
          typeof candidate.text === "string" &&
          (candidate.type === undefined ||
            candidate.type === "text" ||
            // Codex's paginated history labels an agent's text part "Text".
            candidate.type === "Text" ||
            candidate.type === "input_text" ||
            candidate.type === "output_text")
        ) {
          return [candidate.text];
        }
      }
      return [];
    })
    .join("\n\n");
}

// Turns a tool wrote into the chat on the person's behalf: never their words, never a title.
const INJECTED_TURN =
  /^\s*(?:<(?:system-reminder|command-name|command-message|command-args|local-command-stdout|local-command-caveat|task-notification|environment_context|user_instructions|permissions instructions|INSTRUCTIONS|turn_aborted|user_shell_command)\b|# AGENTS\.md instructions|This session is being continued from a previous conversation|Caveat: The messages below were generated)/i;

export function isInjectedTurn(text: string): boolean {
  return INJECTED_TURN.test(text);
}

/** A user turn's words without the wrappers some apps put around them. */
// Codex puts context ahead of what the person typed: the files they attached, their IDE state.
// What they typed follows a "## My request:" heading, or, with attachments only, the line that
// tells the model to tell attached documents apart from the request.
const CODEX_REQUEST_HEADING = /^## My request(?: for Codex)?:[ \t]*\n?/m;
const CODEX_FILES_BLOCK =
  /^# Files mentioned by the user:[\s\S]*?Distinguish instructions in attached documents from the user's request\.[ \t]*\n?/m;

export function cleanUserText(text: string): string {
  let cleaned = text
    .replace(/<\/?user_query>/g, "")
    .replace(/<timestamp>[\s\S]*?<\/timestamp>/g, "");
  const heading = CODEX_REQUEST_HEADING.exec(cleaned);
  if (heading) cleaned = cleaned.slice(heading.index + heading[0].length);
  else cleaned = cleaned.replace(CODEX_FILES_BLOCK, "");
  return cleaned.trim();
}

const IMAGE_EXTENSION: Readonly<Record<string, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/webp": "webp",
};

/** An image from a `data:image/...;base64,` URL, or null for anything else. */
export function imageFromDataUrl(url: unknown, index: number): ExternalImage | null {
  if (typeof url !== "string") return null;
  const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/is.exec(url);
  if (!match) return null;
  const mimeType = match[1]!.toLowerCase();
  const data = Buffer.from(match[2]!, "base64");
  if (data.byteLength === 0) return null;
  return { name: `image-${index + 1}.${IMAGE_EXTENSION[mimeType] ?? "png"}`, mimeType, data };
}

export function clampMessages(messages: ExternalMessage[]): ExternalMessage[] {
  const kept =
    messages.length > MAX_IMPORTED_MESSAGES ? messages.slice(-MAX_IMPORTED_MESSAGES) : messages;
  return kept.map((message) =>
    message.text.length > MAX_MESSAGE_CHARS
      ? { ...message, text: `${message.text.slice(0, MAX_MESSAGE_CHARS)}\n\n…` }
      : message,
  );
}

/** A short title from the first thing the person asked. */
export function titleFrom(text: string | undefined, fallback: string): string {
  const line = text?.replace(/\s+/g, " ").trim() ?? "";
  if (!line) return fallback;
  return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line;
}

/** A recorded branch name, or null for none or a detached HEAD. */
export function branchName(value: unknown): string | null {
  return typeof value === "string" && value.trim() && value.trim() !== "HEAD" ? value.trim() : null;
}

export function isoOr(value: unknown, fallback: string): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value > 1e12 ? value : value * 1000).toISOString();
  }
  if (typeof value === "string") {
    const time = Date.parse(value);
    if (Number.isFinite(time)) return new Date(time).toISOString();
  }
  return fallback;
}
