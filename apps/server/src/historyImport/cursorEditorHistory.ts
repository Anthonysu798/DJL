// FILE: cursorEditorHistory.ts
// Purpose: Finds the chats in the Cursor editor (its Agent / Composer panel) and reads one into
//          plain messages. They continue on DJL's Cursor provider with their transcript.
// Layer: Server history import
//
// Layout (Cursor's user folder, e.g. ~/Library/Application Support/Cursor/User):
// globalStorage/state.vscdb holds `composerHeaders` (composerId, createdAt, lastUpdatedAt,
// isArchived, isSubagent, value JSON with workspaceIdentifier.id) and `cursorDiskKV` rows:
// "composerData:<id>" (name, fullConversationHeadersOnly: [{ bubbleId, type }]) and
// "bubbleId:<composer>:<bubble>" ({ type: 1 user | 2 assistant, text }). A chat's folder comes
// from workspaceStorage/<workspace id>/workspace.json; a chat in an empty window has none.

import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  clampMessages,
  cleanUserText,
  type ExternalChat,
  type ExternalMessage,
  isInjectedTurn,
  isoOr,
  titleFrom,
} from "./historyFiles";
import { cellText, readSqliteRows } from "./readOnlySqlite";

/** Cursor's user folder on this platform. */
export function cursorUserDir(platform: NodeJS.Platform = process.platform): string {
  if (platform === "darwin")
    return path.join(homedir(), "Library", "Application Support", "Cursor", "User");
  if (platform === "win32")
    return path.join(
      process.env.APPDATA ?? path.join(homedir(), "AppData", "Roaming"),
      "Cursor",
      "User",
    );
  return path.join(
    process.env.XDG_CONFIG_HOME ?? path.join(homedir(), ".config"),
    "Cursor",
    "User",
  );
}

async function workspaceFolder(userDir: string, workspaceId: string): Promise<string | null> {
  try {
    const raw = await readFile(
      path.join(userDir, "workspaceStorage", workspaceId, "workspace.json"),
      "utf8",
    );
    const folder = (JSON.parse(raw) as { folder?: unknown }).folder;
    return typeof folder === "string" && folder.startsWith("file://")
      ? fileURLToPath(folder)
      : null;
  } catch {
    return null;
  }
}

function parseJson(value: unknown): Record<string, unknown> | null {
  const text = cellText(value);
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function readCursorComposer(
  dbPath: string,
  composerId: string,
  at: string,
): Promise<{ readonly name: string | null; readonly messages: ExternalMessage[] }> {
  const [composerRow] = await readSqliteRows<{ value: unknown }>(
    dbPath,
    "SELECT value FROM cursorDiskKV WHERE key = ?",
    [`composerData:${composerId}`],
  );
  const composer = parseJson(composerRow?.value);
  if (!composer) return { name: null, messages: [] };
  const order = Array.isArray(composer.fullConversationHeadersOnly)
    ? (composer.fullConversationHeadersOnly as Array<{ bubbleId?: unknown }>)
    : [];
  const bubbleRows = await readSqliteRows<{ key: string; value: unknown }>(
    dbPath,
    "SELECT key, value FROM cursorDiskKV WHERE key LIKE ?",
    [`bubbleId:${composerId}:%`],
  );
  const bubbles = new Map(
    bubbleRows.map((row) => [row.key.slice(`bubbleId:${composerId}:`.length), row.value]),
  );
  const messages: ExternalMessage[] = [];
  for (const header of order) {
    if (typeof header.bubbleId !== "string") continue;
    const bubble = parseJson(bubbles.get(header.bubbleId));
    if (!bubble || typeof bubble.text !== "string") continue;
    const createdAt = isoOr(bubble.createdAt, at);
    if (bubble.type === 1) {
      const text = cleanUserText(bubble.text);
      if (text && !isInjectedTurn(text)) messages.push({ role: "user", text, createdAt });
    } else if (bubble.type === 2) {
      const text = bubble.text.trim();
      if (!text) continue;
      if (messages.at(-1)?.role === "assistant")
        messages[messages.length - 1] = { role: "assistant", text, createdAt };
      else messages.push({ role: "assistant", text, createdAt });
    }
  }
  return {
    name: typeof composer.name === "string" && composer.name.trim() ? composer.name : null,
    messages: clampMessages(messages),
  };
}

export async function listCursorEditorChats(input: {
  readonly userDir: string;
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const dbPath = path.join(input.userDir, "globalStorage", "state.vscdb");
  const headers = await readSqliteRows<{
    composerId: string;
    createdAt: number;
    lastUpdatedAt: number;
    value: unknown;
  }>(
    dbPath,
    `SELECT composerId, createdAt, lastUpdatedAt, value FROM composerHeaders
     WHERE COALESCE(isArchived, 0) = 0 AND COALESCE(isSubagent, 0) = 0
     ORDER BY lastUpdatedAt DESC LIMIT ?`,
    [input.limit],
  );
  const chats: ExternalChat[] = [];
  for (const header of headers) {
    const workspaceId = (
      parseJson(header.value)?.workspaceIdentifier as { id?: unknown } | undefined
    )?.id;
    const cwd =
      typeof workspaceId === "string" ? await workspaceFolder(input.userDir, workspaceId) : null;
    if (!cwd) continue;
    const updatedAt = isoOr(header.lastUpdatedAt, new Date(0).toISOString());
    const composer = await readCursorComposer(dbPath, header.composerId, updatedAt);
    const firstQuestion = composer.messages.find((message) => message.role === "user")?.text;
    if (!firstQuestion) continue;
    chats.push({
      provider: "cursor",
      externalId: header.composerId,
      cwd,
      title: titleFrom(composer.name ?? firstQuestion, "Cursor chat"),
      createdAt: isoOr(header.createdAt, updatedAt),
      updatedAt,
      source: "Cursor",
      model: null,
      filePath: dbPath,
      readMessages: async () => composer.messages,
    });
  }
  return chats;
}
