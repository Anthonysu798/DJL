// FILE: claudeHistory.ts
// Purpose: Finds the chats Claude Code (CLI and desktop) saved under ~/.claude/projects, and reads
//          one into plain messages. DJL's Claude driver resumes a chat by its session id, so a
//          found chat continues where it left off when it runs in the same folder.
// Layer: Server history import
//
// Layout: <config>/projects/<bucket>/<session-id>.jsonl, where the bucket is the folder path
// with every character that isn't a letter or digit turned into "-". The real folder comes from
// the records (`cwd`), never from decoding the bucket. Records are one per content block, with
// tool calls and results in between; a turn's last text is the answer.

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
  forEachJsonLine,
  historyScanCache,
  imageFromDataUrl,
  isInjectedTurn,
  isoOr,
  mapLimit,
  SCAN_CONCURRENCY,
  SUMMARY_MAX_LINE_BYTES,
  titleFrom,
} from "./historyFiles";

/** Claude Code's folder name for a path. */
export function claudeBucketName(folder: string): string {
  return folder.replace(/[^a-zA-Z0-9]/g, "-");
}

/** Buckets for these folders and everything inside them (worktrees and subfolders). */
export function matchesClaudeBucket(bucket: string, folders: readonly string[]): boolean {
  return folders.some((folder) => {
    const name = claudeBucketName(folder);
    return bucket === name || bucket.startsWith(`${name}-`);
  });
}

/** The person's words in a user record: plain text, not a tool result or an injected block. */
/** Images the person pasted into a Claude Code message: base64 `image` parts. */
function claudeImages(content: unknown): ExternalImage[] {
  if (!Array.isArray(content)) return [];
  return content.flatMap((part, index) => {
    const source = (part as { type?: unknown; source?: Record<string, unknown> } | null)?.source;
    if ((part as { type?: unknown } | null)?.type !== "image" || source?.type !== "base64")
      return [];
    const image = imageFromDataUrl(
      `data:${String(source.media_type)};base64,${String(source.data)}`,
      index,
    );
    return image ? [image] : [];
  });
}

function userWords(record: Record<string, unknown>): string | null {
  const message = record.message as { content?: unknown } | undefined;
  const content = message?.content;
  // A user record that only carries tool results is the agent's work, not a question.
  if (
    Array.isArray(content) &&
    content.every(
      (part) =>
        part && typeof part === "object" && (part as { type?: unknown }).type === "tool_result",
    )
  ) {
    return null;
  }
  const text = cleanUserText(contentText(content));
  return text && !isInjectedTurn(text) ? text : null;
}

function isChatRecord(record: Record<string, unknown>): boolean {
  return (
    (record.type === "user" || record.type === "assistant") &&
    record.isSidechain !== true &&
    record.isMeta !== true
  );
}

export async function readClaudeSessionMessages(filePath: string): Promise<ExternalMessage[]> {
  const messages: ExternalMessage[] = [];
  let answer: ExternalMessage | null = null;
  const flush = () => {
    if (answer) messages.push(answer);
    answer = null;
  };
  await forEachJsonLine(filePath, (record) => {
    if (!isChatRecord(record)) return;
    const at = isoOr(record.timestamp, new Date(0).toISOString());
    if (record.type === "user") {
      const text = userWords(record);
      if (!text) return;
      flush();
      const images = claudeImages((record.message as { content?: unknown } | undefined)?.content);
      messages.push({
        role: "user",
        text,
        createdAt: at,
        ...(images.length > 0 ? { images } : {}),
      });
      return;
    }
    const message = record.message as { content?: unknown; model?: unknown } | undefined;
    if (message?.model === "<synthetic>") return;
    const text = contentText(message?.content).trim();
    if (text) answer = { role: "assistant", text, createdAt: at };
  });
  flush();
  return clampMessages(messages);
}

async function readCustomTitle(bucketDir: string, sessionId: string): Promise<string | null> {
  try {
    const raw = await readFile(path.join(bucketDir, sessionId, "custom-title.json"), "utf8");
    const parsed = JSON.parse(raw) as { customTitle?: unknown };
    return typeof parsed.customTitle === "string" && parsed.customTitle.trim()
      ? parsed.customTitle.trim()
      : null;
  } catch {
    return null;
  }
}

export async function listClaudeChats(input: {
  readonly configDir: string;
  /** Project folders to look in, or null for every folder Claude Code has chats for. */
  readonly folders: readonly string[] | null;
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const projectsDir = path.join(input.configDir, "projects");
  let buckets: string[];
  try {
    buckets = (await readdir(projectsDir, { withFileTypes: true }))
      .filter(
        (entry) =>
          entry.isDirectory() &&
          (input.folders === null || matchesClaudeBucket(entry.name, input.folders)),
      )
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  const files: Array<{
    file: string;
    bucketDir: string;
    sessionId: string;
    size: number;
    mtime: Date;
    birthtime: Date;
  }> = [];
  for (const bucket of buckets) {
    const bucketDir = path.join(projectsDir, bucket);
    let names: string[];
    try {
      names = await readdir(bucketDir);
    } catch {
      continue;
    }
    for (const name of names) {
      if (!name.endsWith(".jsonl")) continue;
      const file = path.join(bucketDir, name);
      const info = await stat(file).catch(() => null);
      if (!info?.isFile() || info.size === 0) continue;
      files.push({
        file,
        bucketDir,
        sessionId: name.slice(0, -".jsonl".length),
        size: info.size,
        mtime: info.mtime,
        birthtime: info.birthtime,
      });
    }
  }
  const newest = files
    .toSorted((left, right) => right.mtime.getTime() - left.mtime.getTime())
    .slice(0, input.limit);

  const summaries = await mapLimit(newest, SCAN_CONCURRENCY, (entry) =>
    historyScanCache.summary(
      "claude",
      entry.file,
      { size: entry.size, mtimeMs: entry.mtime.getTime() },
      () => readClaudeChatSummary(entry),
    ),
  );
  const chats: ExternalChat[] = [];
  for (const [index, summary] of summaries.entries()) {
    if (!summary) continue;
    const entry = newest[index]!;
    const customTitle = await readCustomTitle(entry.bucketDir, entry.sessionId);
    chats.push({
      provider: "claudeAgent",
      externalId: summary.id,
      cwd: summary.cwd,
      title: customTitle ?? titleFrom(summary.title ?? summary.question, "Claude Code chat"),
      createdAt: summary.createdAt,
      updatedAt: entry.mtime.toISOString(),
      source: "Claude Code",
      model: summary.model,
      gitBranch: summary.gitBranch,
      filePath: entry.file,
      readMessages: () => readClaudeSessionMessages(entry.file),
    });
  }
  return chats;
}

/** What a Claude Code session file says about its chat, or null when nobody asked anything. */
interface ClaudeChatSummary {
  readonly id: string;
  readonly cwd: string;
  readonly createdAt: string;
  readonly title: string | null;
  readonly question: string;
  readonly model: string | null;
  readonly gitBranch: string | null;
}

async function readClaudeChatSummary(entry: {
  readonly file: string;
  readonly bucketDir: string;
  readonly sessionId: string;
  readonly birthtime: Date;
}): Promise<ClaudeChatSummary | null> {
  let cwd: string | undefined;
  let sessionId: string | undefined;
  let createdAt: string | undefined;
  let title: string | undefined;
  let firstQuestion: string | undefined;
  let model: string | undefined;
  let lines = 0;
  // Claude Code files a session under the folder it resumes from. A chat that moved (into a
  // worktree, say) lists other folders first, so the folder matching its bucket wins.
  const bucketName = path.basename(entry.bucketDir);
  let bucketCwd: string | undefined;
  // The branch each folder was last seen on (Claude Code records it with every message).
  const branchByCwd = new Map<string, string>();
  await forEachJsonLine(
    entry.file,
    (record) => {
      lines += 1;
      if (typeof record.customTitle === "string") title ??= record.customTitle;
      if (record.type === "ai-title" && typeof record.aiTitle === "string")
        title ??= record.aiTitle;
      if (record.type === "summary" && typeof record.summary === "string") title ??= record.summary;
      if (typeof record.cwd === "string") {
        cwd ??= record.cwd;
        const branch = branchName(record.gitBranch);
        if (branch) branchByCwd.set(record.cwd, branch);
        if (!bucketCwd && claudeBucketName(record.cwd) === bucketName) bucketCwd = record.cwd;
        if (typeof record.sessionId === "string") sessionId ??= record.sessionId;
        createdAt ??= isoOr(record.timestamp, entry.birthtime.toISOString());
      }
      if (!model && isChatRecord(record) && record.type === "assistant") {
        const used = (record.message as { model?: unknown } | undefined)?.model;
        if (typeof used === "string" && used.trim() && used !== "<synthetic>") model = used.trim();
      }
      if (!firstQuestion && isChatRecord(record) && record.type === "user") {
        firstQuestion = userWords(record) ?? undefined;
      }
      const done = Boolean(cwd && firstQuestion && title && model);
      // Past the first lines, keep reading only to find the bucket's folder.
      return lines < 400 ? !(done && bucketCwd) : !bucketCwd && lines < 5000;
    },
    { maxLineBytes: SUMMARY_MAX_LINE_BYTES },
  );
  const folder = (bucketCwd as string | undefined) ?? (cwd as string | undefined);
  const question = firstQuestion as string | undefined;
  if (!folder || !question) return null;
  return {
    id: (sessionId as string | undefined) ?? entry.sessionId,
    cwd: folder,
    createdAt: (createdAt as string | undefined) ?? entry.birthtime.toISOString(),
    title: (title as string | undefined) ?? null,
    question,
    model: (model as string | undefined) ?? null,
    gitBranch: branchByCwd.get(folder) ?? null,
  };
}
