// FILE: opencodeHistory.ts
// Purpose: Finds the chats OpenCode saved in its database and reads one into plain messages.
//          DJL's OpenCode driver resumes a chat by its OpenCode session id.
// Layer: Server history import
//
// Layout: $XDG_DATA_HOME/opencode/opencode.db (default ~/.local/share/opencode): tables
// `session` (id, parent_id, directory, title, model, time_created, time_updated, time_archived),
// `message` (id, session_id, data JSON with role) and `part` (message_id, data JSON with type and
// text). Times are epoch milliseconds. Subagent sessions have a parent and are left out.

import { stat } from "node:fs/promises";
import path from "node:path";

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

export function opencodeDatabasePath(dataHome: string): string {
  return path.join(dataHome, "opencode", "opencode.db");
}

interface SessionRow extends Record<string, unknown> {
  readonly id: string;
  readonly directory: string;
  readonly title: string;
  readonly model: unknown;
  readonly time_created: number;
  readonly time_updated: number;
}

/** OpenCode stores the model as `{ id, providerID }`; DJL names it `providerID/id`. */
function modelSlug(raw: unknown): string | null {
  const text = cellText(raw);
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as { id?: unknown; providerID?: unknown };
    return typeof parsed.id === "string" && typeof parsed.providerID === "string"
      ? `${parsed.providerID}/${parsed.id}`
      : null;
  } catch {
    return null;
  }
}

export async function readOpencodeSessionMessages(
  dbPath: string,
  sessionId: string,
): Promise<ExternalMessage[]> {
  const rows = await readSqliteRows<{ role: unknown; created: number; part: unknown }>(
    dbPath,
    `SELECT json_extract(m.data, '$.role') AS role, m.time_created AS created, p.data AS part
     FROM message m JOIN part p ON p.message_id = m.id
     WHERE m.session_id = ?
     ORDER BY m.time_created, p.id`,
    [sessionId],
  );
  // A message is several parts (steps, tools, text); its text parts are joined.
  const messages: ExternalMessage[] = [];
  let last: { role: string; created: number; parts: string[] } | null = null;
  const flush = () => {
    if (!last) return;
    const raw = last.parts.join("\n\n").trim();
    const text = last.role === "user" ? cleanUserText(raw) : raw;
    if (text && !(last.role === "user" && isInjectedTurn(text))) {
      messages.push({
        role: last.role === "user" ? "user" : "assistant",
        text,
        createdAt: isoOr(last.created, new Date(0).toISOString()),
      });
    }
    last = null;
  };
  for (const row of rows) {
    const role = typeof row.role === "string" ? row.role : "";
    if (role !== "user" && role !== "assistant") continue;
    let part: { type?: unknown; text?: unknown; synthetic?: unknown } = {};
    try {
      part = JSON.parse(cellText(row.part) ?? "{}") as typeof part;
    } catch {
      continue;
    }
    if (part.type !== "text" || typeof part.text !== "string" || part.synthetic === true) continue;
    if (!last || last.role !== role || last.created !== row.created) {
      flush();
      last = { role, created: row.created, parts: [] };
    }
    last.parts.push(part.text);
  }
  flush();
  // Each turn keeps the person's words and the agent's last answer.
  const turns: ExternalMessage[] = [];
  for (const message of messages) {
    const previous = turns.at(-1);
    if (message.role === "assistant" && previous?.role === "assistant")
      turns[turns.length - 1] = message;
    else turns.push(message);
  }
  return clampMessages(turns);
}

export async function listOpencodeChats(input: {
  readonly dataHome: string;
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const dbPath = opencodeDatabasePath(input.dataHome);
  if (!(await stat(dbPath).catch(() => null))) return [];
  const sessions = await readSqliteRows<SessionRow>(
    dbPath,
    `SELECT id, directory, title, model, time_created, time_updated
     FROM session
     WHERE parent_id IS NULL AND time_archived IS NULL
     ORDER BY time_updated DESC
     LIMIT ?`,
    [input.limit],
  );
  return sessions.map((session) => {
    const fallback = new Date(0).toISOString();
    return {
      provider: "opencode" as const,
      externalId: session.id,
      cwd: session.directory,
      title: titleFrom(session.title, "OpenCode chat"),
      createdAt: isoOr(session.time_created, fallback),
      updatedAt: isoOr(session.time_updated, fallback),
      source: "OpenCode",
      model: modelSlug(session.model),
      filePath: dbPath,
      readMessages: () => readOpencodeSessionMessages(dbPath, session.id),
    };
  });
}
