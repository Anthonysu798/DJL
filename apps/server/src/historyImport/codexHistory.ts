// FILE: codexHistory.ts
// Purpose: Finds the chats Codex (desktop app and CLI) saved under its home folder, and reads one
//          into plain messages. Codex resumes a chat by its thread id, the one DJL's own Codex
//          driver uses, so a found chat continues where it left off.
// Layer: Server history import
//
// Layout: <CODEX_HOME>/sessions/YYYY/MM/DD/rollout-<time>-<uuid>.jsonl. The first line is the
// chat's `session_meta` (id, cwd, source); `session_index.jsonl` holds the names Codex shows.
// Newer chats keep their messages as `item_completed` events (history_mode "paginated"); older
// ones as `response_item` messages.

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import {
  branchName,
  clampMessages,
  cleanUserText,
  contentText,
  type ExternalChat,
  type ExternalImage,
  type ExternalMessage,
  fileStamp,
  type FileStamp,
  historyScanCache,
  forEachJsonLine,
  imageFromDataUrl,
  isInjectedTurn,
  isoOr,
  mapLimit,
  SCAN_CONCURRENCY,
  SUMMARY_MAX_LINE_BYTES,
  titleFrom,
} from "./historyFiles";

/** Codex's own housekeeping threads, never the person's chats. */
const NON_USER_THREAD_SOURCES = new Set(["subagent", "guardian_review", "memory_consolidation"]);

async function subdirectories(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  } catch {
    return [];
  }
}

/** Rollout files, newest first, at most `limit`. */
export async function listCodexRolloutFiles(
  home: string,
  limit: number,
): Promise<Array<{ file: string } & FileStamp>> {
  const root = path.join(home, "sessions");
  const found: Array<{ file: string } & FileStamp> = [];
  const years = (await subdirectories(root)).toSorted().toReversed();
  for (const year of years) {
    for (const month of (await subdirectories(path.join(root, year))).toSorted().toReversed()) {
      for (const day of (await subdirectories(path.join(root, year, month)))
        .toSorted()
        .toReversed()) {
        const dir = path.join(root, year, month, day);
        let names: string[];
        try {
          names = await readdir(dir);
        } catch {
          continue;
        }
        for (const name of names) {
          if (!/^rollout-.*\.jsonl$/.test(name)) continue;
          const file = path.join(dir, name);
          const stamp = await fileStamp(file);
          if (stamp) found.push({ file, ...stamp });
        }
      }
      // Folders are by date, newest first: once enough are found, older ones can't be newer.
      if (found.length >= limit * 2) break;
    }
    if (found.length >= limit * 2) break;
  }
  return found.toSorted((left, right) => right.mtimeMs - left.mtimeMs).slice(0, limit);
}

/** The names Codex shows for its chats, by id. */
export async function readCodexSessionNames(home: string): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const file = path.join(home, "session_index.jsonl");
  const exists = await stat(file).catch(() => null);
  if (!exists) return names;
  await forEachJsonLine(file, (record) => {
    if (typeof record.id === "string" && typeof record.thread_name === "string") {
      const name = record.thread_name.trim();
      if (name) names.set(record.id, name);
    }
  });
  return names;
}

interface RolloutHead {
  readonly id: string;
  readonly cwd: string;
  readonly createdAt: string;
  readonly originator: string;
  readonly userThread: boolean;
  readonly gitBranch: string | null;
}

function readHead(record: Record<string, unknown>): RolloutHead | null {
  if (record.type !== "session_meta") return null;
  const payload = record.payload as Record<string, unknown> | undefined;
  if (!payload || typeof payload.id !== "string" || typeof payload.cwd !== "string") return null;
  const source = payload.source;
  const threadSource = typeof payload.thread_source === "string" ? payload.thread_source : "";
  const userThread =
    (typeof source === "string" || source === undefined) &&
    source !== "internal" &&
    !NON_USER_THREAD_SOURCES.has(threadSource) &&
    !payload.parent_thread_id;
  return {
    id: payload.id,
    cwd: payload.cwd,
    createdAt: isoOr(payload.timestamp ?? record.timestamp, new Date(0).toISOString()),
    originator: typeof payload.originator === "string" ? payload.originator : "",
    userThread,
    gitBranch: branchName((payload.git as { branch?: unknown } | undefined)?.branch),
  };
}

/** The chat's messages: what the person asked and the agent's answer to each turn. */
/** The images in a Codex message's content: `input_image` data URLs. */
function inputImages(content: unknown): ExternalImage[] {
  if (!Array.isArray(content)) return [];
  return content.flatMap((part, index) => {
    const image =
      part && typeof part === "object" && (part as { type?: unknown }).type === "input_image"
        ? imageFromDataUrl((part as { image_url?: unknown }).image_url, index)
        : null;
    return image ? [image] : [];
  });
}

/** The image files a paginated `UserMessage` points at (often temporary, so maybe gone). */
async function localImages(content: unknown): Promise<{ found: ExternalImage[]; count: number }> {
  if (!Array.isArray(content)) return { found: [], count: 0 };
  const paths = content.flatMap((part) =>
    part && typeof part === "object" && (part as { type?: unknown }).type === "local_image"
      ? [String((part as { path?: unknown }).path ?? "")]
      : [],
  );
  const found: ExternalImage[] = [];
  for (const imagePath of paths) {
    const mimeType = IMAGE_MIME_BY_EXTENSION[path.extname(imagePath).toLowerCase()];
    const data = mimeType ? await readFile(imagePath).catch(() => null) : null;
    if (mimeType && data && data.byteLength > 0) {
      found.push({ name: path.basename(imagePath), mimeType, data });
    }
  }
  return { found, count: paths.length };
}

const IMAGE_MIME_BY_EXTENSION: Readonly<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};

export async function readCodexRolloutMessages(filePath: string): Promise<ExternalMessage[]> {
  const messages: ExternalMessage[] = [];
  let paginated = false;
  // In paginated chats an agent turn has running commentary and one final answer; the final
  // answer stands for the turn, or the last commentary when it was cut short.
  let pendingCommentary: ExternalMessage | null = null;
  const flushCommentary = () => {
    if (pendingCommentary) messages.push(pendingCommentary);
    pendingCommentary = null;
  };
  // A paginated chat's `UserMessage` points at image files, which Codex keeps only for a while;
  // the same turn's request item holds the images themselves. Those are read first, in order.
  const requestImages: ExternalImage[][] = [];
  await forEachJsonLine(filePath, (record) => {
    const payload = record.payload as Record<string, unknown> | undefined;
    if (record.type !== "response_item" || payload?.type !== "message" || payload.role !== "user")
      return;
    const images = inputImages(payload.content);
    if (images.length > 0) requestImages.push(images);
  });
  const pendingUsers: Array<{ content: unknown; at: string; text: string }> = [];
  await forEachJsonLine(filePath, (record) => {
    const payload = record.payload as Record<string, unknown> | undefined;
    if (!payload) return;
    const at = isoOr(record.timestamp, new Date(0).toISOString());
    if (record.type === "session_meta") {
      paginated = payload.history_mode === "paginated";
      return;
    }
    if (paginated) {
      if (record.type !== "event_msg" || payload.type !== "item_completed") return;
      const item = payload.item as Record<string, unknown> | undefined;
      if (!item) return;
      if (item.type === "UserMessage") {
        flushCommentary();
        const text = cleanUserText(contentText(item.content));
        if (text && !isInjectedTurn(text)) {
          messages.push({ role: "user", text, createdAt: at });
          pendingUsers.push({ content: item.content, at, text });
        }
      } else if (item.type === "AgentMessage") {
        const text = contentText(item.content).trim();
        if (!text) return;
        if (item.phase === "final_answer") {
          pendingCommentary = null;
          messages.push({ role: "assistant", text, createdAt: at });
        } else {
          pendingCommentary = { role: "assistant", text, createdAt: at };
        }
      }
      return;
    }
    if (record.type !== "response_item" || payload.type !== "message") return;
    const role =
      payload.role === "user" ? "user" : payload.role === "assistant" ? "assistant" : null;
    if (!role) return;
    const raw = contentText(payload.content);
    const text = role === "user" ? cleanUserText(raw) : raw.trim();
    const images = role === "user" ? inputImages(payload.content) : [];
    if ((text || images.length > 0) && !(role === "user" && isInjectedTurn(text))) {
      messages.push({ role, text, createdAt: at, ...(images.length > 0 ? { images } : {}) });
    }
  });
  flushCommentary();
  if (paginated) {
    // Each user turn with images takes its own files, or else its request item's images.
    let nextRequest = 0;
    for (const user of pendingUsers) {
      const local = await localImages(user.content);
      if (local.count === 0) continue;
      const fromRequest = requestImages[nextRequest++] ?? [];
      const images = local.found.length === local.count ? local.found : fromRequest;
      if (images.length === 0) continue;
      const index = messages.findIndex(
        (message) =>
          message.role === "user" &&
          message.createdAt === user.at &&
          message.text === user.text &&
          !message.images,
      );
      if (index >= 0) messages[index] = { ...messages[index]!, images };
    }
  }
  return clampMessages(messages);
}

/** The person's chats among the newest rollouts: Codex's own threads and DJL's are left out. */
/** What a rollout says about its chat, or null for one that is not a person's chat. */
interface CodexChatSummary {
  readonly id: string;
  readonly cwd: string;
  readonly createdAt: string;
  readonly originator: string;
  readonly gitBranch: string | null;
  readonly question: string;
  readonly model: string | null;
}

async function readCodexChatSummary(filePath: string): Promise<CodexChatSummary | null> {
  let head: RolloutHead | null = null;
  let firstUserText: string | undefined;
  let model: string | undefined;
  let lines = 0;
  let rejected = false;
  // The head is the first line; the first question is usually within the next few hundred.
  await forEachJsonLine(
    filePath,
    (record) => {
      lines += 1;
      if (!head) {
        head = readHead(record);
        // A subagent, internal or DJL thread is decided by its head: no need to read on.
        if (head && (!head.userThread || head.originator === "djl_native")) {
          rejected = true;
          return false;
        }
      }
      if (record.type === "turn_context") {
        const turnModel = (record.payload as { model?: unknown } | undefined)?.model;
        if (typeof turnModel === "string" && turnModel.trim()) model = turnModel.trim();
      }
      if (!firstUserText) {
        const payload = record.payload as Record<string, unknown> | undefined;
        const item = payload?.item as Record<string, unknown> | undefined;
        const raw =
          record.type === "event_msg" &&
          payload?.type === "item_completed" &&
          item?.type === "UserMessage"
            ? contentText(item.content)
            : record.type === "response_item" &&
                payload?.type === "message" &&
                payload.role === "user"
              ? contentText(payload.content)
              : record.type === "event_msg" && payload?.type === "user_message"
                ? String(payload.message ?? "")
                : "";
        const text = cleanUserText(raw);
        if (text && !isInjectedTurn(text)) firstUserText = text;
      }
      return !(head && firstUserText && model) && lines < 600;
    },
    { maxLineBytes: SUMMARY_MAX_LINE_BYTES },
  );
  // Assigned inside the callback above, which narrowing can't follow.
  const found = head as RolloutHead | null;
  const question = firstUserText as string | undefined;
  // A chat nobody wrote in is not worth bringing over.
  if (rejected || !found || !question) return null;
  return {
    id: found.id,
    cwd: found.cwd,
    createdAt: found.createdAt,
    originator: found.originator,
    gitBranch: found.gitBranch,
    question,
    model: (model as string | undefined) ?? null,
  };
}

export async function listCodexChats(input: {
  readonly home: string;
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const [files, names] = await Promise.all([
    listCodexRolloutFiles(input.home, input.limit),
    readCodexSessionNames(input.home),
  ]);
  const summaries = await mapLimit(files, SCAN_CONCURRENCY, (entry) =>
    historyScanCache.summary("codex", entry.file, entry, () => readCodexChatSummary(entry.file)),
  );
  const chats: ExternalChat[] = [];
  for (const [index, summary] of summaries.entries()) {
    if (!summary) continue;
    const entry = files[index]!;
    const filePath = entry.file;
    chats.push({
      provider: "codex",
      externalId: summary.id,
      cwd: summary.cwd,
      title: names.get(summary.id) ?? titleFrom(summary.question, "Codex chat"),
      createdAt: summary.createdAt,
      updatedAt: new Date(entry.mtimeMs).toISOString(),
      source: /desktop/i.test(summary.originator) ? "Codex Desktop" : "Codex CLI",
      model: summary.model,
      gitBranch: summary.gitBranch,
      filePath,
      readMessages: () => readCodexRolloutMessages(filePath),
    });
  }
  return chats;
}
