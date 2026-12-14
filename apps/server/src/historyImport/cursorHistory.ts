// FILE: cursorHistory.ts
// Purpose: Finds the chats the Cursor CLI (`cursor-agent`) saved under ~/.cursor/projects, and
//          reads one into plain messages.
// Layer: Server history import
//
// Layout: ~/.cursor/projects/<slug>/agent-transcripts/<chat-id>/<chat-id>.jsonl, where the slug is
// the folder path with each run of non-alphanumeric characters turned into "-" (ends trimmed).
// Records are `{ role, message: { content } }` with no times and no folder, so a chat belongs to
// the project whose slug it carries, and its file times stand in for when it happened.

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import {
  clampMessages,
  cleanUserText,
  contentText,
  type ExternalChat,
  type ExternalMessage,
  forEachJsonLine,
  historyScanCache,
  isInjectedTurn,
  SUMMARY_MAX_LINE_BYTES,
  titleFrom,
} from "./historyFiles";

export function cursorProjectSlug(folder: string): string {
  return folder.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export async function readCursorTranscript(
  filePath: string,
  at: string,
): Promise<ExternalMessage[]> {
  const messages: ExternalMessage[] = [];
  let answer: ExternalMessage | null = null;
  const flush = () => {
    if (answer) messages.push(answer);
    answer = null;
  };
  await forEachJsonLine(filePath, (record) => {
    const message = record.message as { content?: unknown } | undefined;
    const raw = contentText(message?.content);
    if (record.role === "user") {
      const text = cleanUserText(raw);
      if (!text || isInjectedTurn(text)) return;
      flush();
      messages.push({ role: "user", text, createdAt: at });
    } else if (record.role === "assistant") {
      const text = raw.trim();
      if (text) answer = { role: "assistant", text, createdAt: at };
    }
  });
  flush();
  return clampMessages(messages);
}

/**
 * The folder each Cursor CLI chat ran in, from `~/.cursor/chats/<folder hash>/<chat id>/meta.json`
 * (`cwd`), so a chat in a folder that is not a project (a worktree, say) is found too.
 */
async function readCursorChatFolders(cursorDir: string): Promise<Map<string, string>> {
  const folders = new Map<string, string>();
  const chatsDir = path.join(cursorDir, "chats");
  for (const hash of await readdir(chatsDir).catch(() => [] as string[])) {
    for (const chatId of await readdir(path.join(chatsDir, hash)).catch(() => [] as string[])) {
      try {
        const meta = JSON.parse(
          await readFile(path.join(chatsDir, hash, chatId, "meta.json"), "utf8"),
        ) as { cwd?: unknown };
        if (typeof meta.cwd === "string" && meta.cwd) folders.set(chatId, meta.cwd);
      } catch {
        // No metadata for this chat: its project's slug decides.
      }
    }
  }
  return folders;
}

export async function listCursorChats(input: {
  readonly cursorDir: string;
  /** Project folders, for chats Cursor recorded no folder for (matched by their slug). */
  readonly folders: readonly string[];
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const projectsDir = path.join(input.cursorDir, "projects");
  const folderBySlug = new Map(input.folders.map((folder) => [cursorProjectSlug(folder), folder]));
  const folderByChat = await readCursorChatFolders(input.cursorDir);
  let slugs: string[];
  try {
    slugs = (await readdir(projectsDir, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
  const found: Array<{
    file: string;
    chatId: string;
    folder: string;
    size: number;
    mtime: Date;
    birthtime: Date;
  }> = [];
  for (const slug of slugs) {
    const transcripts = path.join(projectsDir, slug, "agent-transcripts");
    let chatIds: string[];
    try {
      chatIds = (await readdir(transcripts, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name);
    } catch {
      continue;
    }
    for (const chatId of chatIds) {
      const folder = folderByChat.get(chatId) ?? folderBySlug.get(slug);
      if (!folder) continue;
      const file = path.join(transcripts, chatId, `${chatId}.jsonl`);
      const info = await stat(file).catch(() => null);
      if (!info?.isFile() || info.size === 0) continue;
      found.push({
        file,
        chatId,
        folder,
        size: info.size,
        mtime: info.mtime,
        birthtime: info.birthtime,
      });
    }
  }
  const chats: ExternalChat[] = [];
  for (const entry of found
    .toSorted((left, right) => right.mtime.getTime() - left.mtime.getTime())
    .slice(0, input.limit)) {
    const firstQuestion = await historyScanCache.summary(
      "cursor",
      entry.file,
      { size: entry.size, mtimeMs: entry.mtime.getTime() },
      async () => {
        let question: string | null = null;
        await forEachJsonLine(
          entry.file,
          (record) => {
            if (record.role !== "user") return;
            const text = cleanUserText(
              contentText((record.message as { content?: unknown } | undefined)?.content),
            );
            if (text && !isInjectedTurn(text)) {
              question = text;
              return false;
            }
          },
          { maxLineBytes: SUMMARY_MAX_LINE_BYTES },
        );
        return question;
      },
    );
    if (!firstQuestion) continue;
    const updatedAt = entry.mtime.toISOString();
    chats.push({
      provider: "cursor",
      externalId: entry.chatId,
      cwd: entry.folder,
      title: titleFrom(firstQuestion, "Cursor chat"),
      createdAt: entry.birthtime.toISOString(),
      updatedAt,
      source: "Cursor CLI",
      model: null,
      filePath: entry.file,
      readMessages: () => readCursorTranscript(entry.file, updatedAt),
    });
  }
  return chats;
}
