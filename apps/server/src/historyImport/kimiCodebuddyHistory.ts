// FILE: kimiCodebuddyHistory.ts
// Purpose: Finds the chats Kimi Code and CodeBuddy saved, and reads one into plain messages.
//          They continue on DJL's Kimi and CodeBuddy providers.
// Layer: Server history import
//
// Kimi Code: <KIMI_CODE_HOME or ~/.kimi-code>/sessions/<workspace>/session_<id>/state.json (title,
// lastPrompt, createdAt, updatedAt, agents) with the transcript in agents/<main>/wire.jsonl;
// `session_index.jsonl` maps each session to its work folder (`workDir`, the last line wins).
// Wire records: "context.append_message" (the person's message, origin.kind "user") and
// "context.append_loop_event" (streamed "content.part" text, closed by "step.end").
//
// CodeBuddy: ~/.codebuddy/projects/<bucket>/<session>.jsonl, records `{ type: "message", role,
// content, cwd, timestamp, providerData }` plus "summary" and "ai-title" records.

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import {
  clampMessages,
  cleanUserText,
  contentText,
  type ExternalChat,
  type ExternalMessage,
  fileStamp,
  forEachJsonLine,
  historyScanCache,
  isInjectedTurn,
  isoOr,
  titleFrom,
} from "./historyFiles";

// ---------------------------------------------------------------------------- Kimi Code

async function readKimiIndex(home: string): Promise<Map<string, string>> {
  const workDirs = new Map<string, string>();
  const file = path.join(home, "session_index.jsonl");
  if (!(await stat(file).catch(() => null))) return workDirs;
  await forEachJsonLine(file, (record) => {
    if (typeof record.sessionId === "string" && typeof record.workDir === "string") {
      workDirs.set(record.sessionId, record.workDir);
    }
  });
  return workDirs;
}

function kimiMainAgent(state: Record<string, unknown>): string {
  const agents = state.agents as
    | Record<string, { type?: unknown; parentAgentId?: unknown }>
    | undefined;
  for (const [id, agent] of Object.entries(agents ?? {})) {
    if (agent?.type === "main" && agent.parentAgentId == null) return id;
  }
  return "main";
}

export async function readKimiWire(file: string, fallbackAt: string): Promise<ExternalMessage[]> {
  const messages: ExternalMessage[] = [];
  let pending: string[] = [];
  const flush = () => {
    const text = pending.join("").trim();
    pending = [];
    if (!text) return;
    if (messages.at(-1)?.role === "assistant")
      messages[messages.length - 1] = { role: "assistant", text, createdAt: fallbackAt };
    else messages.push({ role: "assistant", text, createdAt: fallbackAt });
  };
  if (!(await stat(file).catch(() => null))) return [];
  await forEachJsonLine(file, (record) => {
    if (record.type === "context.append_message") {
      const message = record.message as
        | { role?: unknown; origin?: { kind?: unknown }; content?: unknown }
        | undefined;
      // Kimi labels injected reminders as user messages too; only real input has origin "user".
      if (message?.role !== "user" || message.origin?.kind !== "user") return;
      flush();
      const text = cleanUserText(contentText(message.content));
      if (text && !isInjectedTurn(text))
        messages.push({ role: "user", text, createdAt: fallbackAt });
    } else if (record.type === "context.append_loop_event") {
      const event = record.event as
        | { type?: unknown; part?: { type?: unknown; text?: unknown } }
        | undefined;
      if (
        event?.type === "content.part" &&
        event.part?.type === "text" &&
        typeof event.part.text === "string"
      ) {
        pending.push(event.part.text);
      } else if (event?.type === "step.end") {
        flush();
      }
    }
  });
  flush();
  return clampMessages(messages);
}

export async function listKimiChats(input: {
  readonly home: string;
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const sessionsRoot = path.join(input.home, "sessions");
  const workDirs = await readKimiIndex(input.home);
  const found: Array<{ stateFile: string; sessionDir: string; sessionId: string; mtime: Date }> =
    [];
  for (const workspace of await readdir(sessionsRoot).catch(() => [] as string[])) {
    for (const session of await readdir(path.join(sessionsRoot, workspace)).catch(
      () => [] as string[],
    )) {
      if (!session.startsWith("session_")) continue;
      const sessionDir = path.join(sessionsRoot, workspace, session);
      const stateFile = path.join(sessionDir, "state.json");
      const info = await stat(stateFile).catch(() => null);
      if (info?.isFile())
        found.push({ stateFile, sessionDir, sessionId: session, mtime: info.mtime });
    }
  }
  const chats: ExternalChat[] = [];
  for (const entry of found
    .toSorted((left, right) => right.mtime.getTime() - left.mtime.getTime())
    .slice(0, input.limit)) {
    let state: Record<string, unknown>;
    try {
      state = JSON.parse(await readFile(entry.stateFile, "utf8")) as Record<string, unknown>;
    } catch {
      continue;
    }
    // The index keys sessions by their folder name or by the id after "session_".
    const cwd =
      workDirs.get(entry.sessionId) ?? workDirs.get(entry.sessionId.replace(/^session_/, ""));
    if (!cwd) continue;
    const updatedAt = isoOr(state.updatedAt, entry.mtime.toISOString());
    const wire = path.join(entry.sessionDir, "agents", kimiMainAgent(state), "wire.jsonl");
    const wireStamp = await fileStamp(wire);
    if (!wireStamp) continue;
    const firstQuestion = await historyScanCache.summary(
      "kimi",
      wire,
      { size: wireStamp.size, mtimeMs: Math.max(wireStamp.mtimeMs, entry.mtime.getTime()) },
      async () =>
        (await readKimiWire(wire, updatedAt)).find((message) => message.role === "user")?.text ??
        null,
    );
    if (!firstQuestion) continue;
    const title =
      typeof state.title === "string" && state.title.trim() ? state.title : firstQuestion;
    chats.push({
      provider: "kimi",
      externalId: entry.sessionId,
      cwd,
      title: titleFrom(title, "Kimi chat"),
      createdAt: isoOr(state.createdAt, updatedAt),
      updatedAt,
      source: "Kimi Code",
      model: null,
      filePath: entry.stateFile,
      readMessages: () => readKimiWire(wire, updatedAt),
    });
  }
  return chats;
}

// ---------------------------------------------------------------------------- CodeBuddy

export async function readCodebuddySession(file: string): Promise<{
  readonly cwd: string | null;
  readonly title: string | null;
  readonly createdAt: string | null;
  readonly messages: ExternalMessage[];
}> {
  let cwd: string | null = null;
  let summary: string | null = null;
  let aiTitle: string | null = null;
  let createdAt: string | null = null;
  const messages: ExternalMessage[] = [];
  await forEachJsonLine(file, (record) => {
    if (typeof record.cwd === "string") cwd ??= record.cwd;
    if (record.type === "summary" && typeof record.summary === "string") summary = record.summary;
    if (record.type === "ai-title" && typeof record.aiTitle === "string")
      aiTitle ??= record.aiTitle;
    if (record.type !== "message") return;
    const at = isoOr(record.timestamp, new Date(0).toISOString());
    createdAt ??= at;
    const raw = contentText(record.content);
    if (record.role === "user") {
      const skipped = (record.providerData as { skipRun?: unknown } | undefined)?.skipRun === true;
      const text = cleanUserText(raw);
      if (!skipped && text && !isInjectedTurn(text))
        messages.push({ role: "user", text, createdAt: at });
    } else if (record.role === "assistant") {
      const text = raw.trim();
      if (!text) return;
      if (messages.at(-1)?.role === "assistant")
        messages[messages.length - 1] = { role: "assistant", text, createdAt: at };
      else messages.push({ role: "assistant", text, createdAt: at });
    }
  });
  return { cwd, title: summary ?? aiTitle, createdAt, messages: clampMessages(messages) };
}

export async function listCodebuddyChats(input: {
  readonly codebuddyDir: string;
  readonly limit: number;
}): Promise<ExternalChat[]> {
  const projects = path.join(input.codebuddyDir, "projects");
  const found: Array<{ file: string; size: number; mtime: Date }> = [];
  for (const bucket of await readdir(projects).catch(() => [] as string[])) {
    for (const name of await readdir(path.join(projects, bucket)).catch(() => [] as string[])) {
      if (!name.endsWith(".jsonl")) continue;
      const file = path.join(projects, bucket, name);
      const info = await stat(file).catch(() => null);
      if (info?.isFile() && info.size > 0) found.push({ file, size: info.size, mtime: info.mtime });
    }
  }
  const chats: ExternalChat[] = [];
  for (const entry of found
    .toSorted((left, right) => right.mtime.getTime() - left.mtime.getTime())
    .slice(0, input.limit)) {
    const summary = await historyScanCache.summary(
      "codebuddy",
      entry.file,
      { size: entry.size, mtimeMs: entry.mtime.getTime() },
      async () => {
        const session = await readCodebuddySession(entry.file);
        const question = session.messages.find((message) => message.role === "user")?.text;
        return session.cwd && question
          ? { cwd: session.cwd, title: session.title, createdAt: session.createdAt, question }
          : null;
      },
    );
    if (!summary) continue;
    chats.push({
      provider: "codebuddy",
      externalId: path.basename(entry.file, ".jsonl"),
      cwd: summary.cwd,
      title: titleFrom(summary.title ?? summary.question, "CodeBuddy chat"),
      createdAt: summary.createdAt ?? entry.mtime.toISOString(),
      updatedAt: entry.mtime.toISOString(),
      source: "CodeBuddy",
      model: null,
      filePath: entry.file,
      readMessages: async () => (await readCodebuddySession(entry.file)).messages,
    });
  }
  return chats;
}
