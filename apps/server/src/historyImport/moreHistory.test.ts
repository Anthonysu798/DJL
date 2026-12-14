import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import { listCursorEditorChats } from "./cursorEditorHistory";
import { decompressZstdFrames, listDeepseekChats } from "./deepseekHistory";
import { geminiProjectHash, listGeminiChats } from "./geminiHistory";
import type { ExternalChat } from "./historyFiles";
import { listCodebuddyChats, listKimiChats } from "./kimiCodebuddyHistory";
import { listOpencodeChats } from "./opencodeHistory";
import { projectFolderForChat, proposeProjectFolders } from "./planChatImports";

let root: string | null = null;
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = null;
});

const jsonl = (records: unknown[]) =>
  `${records.map((record) => JSON.stringify(record)).join("\n")}\n`;

async function writeSqlite(file: string, statements: string[]) {
  await mkdir(path.dirname(file), { recursive: true });
  const { DatabaseSync } = await import("node:sqlite");
  const database = new DatabaseSync(file);
  for (const statement of statements) database.exec(statement);
  database.close();
}

const roles = async (chat: ExternalChat | undefined) =>
  (await chat!.readMessages()).map((message) => `${message.role}:${message.text}`);

describe("OpenCode history", () => {
  it("reads top-level sessions with their text parts and model", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-opencode-"));
    const db = path.join(root, "opencode", "opencode.db");
    const part = (id: string, message: string, data: unknown) =>
      `INSERT INTO part VALUES ('${id}', '${message}', 's1', 1, 1, '${JSON.stringify(data)}')`;
    await writeSqlite(db, [
      "CREATE TABLE session (id TEXT, parent_id TEXT, directory TEXT, title TEXT, model TEXT, time_created INTEGER, time_updated INTEGER, time_archived INTEGER)",
      "CREATE TABLE message (id TEXT, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT)",
      "CREATE TABLE part (id TEXT, message_id TEXT, session_id TEXT, time_created INTEGER, time_updated INTEGER, data TEXT)",
      `INSERT INTO session VALUES ('s1', NULL, '/work/app', 'Fix login', '{"id":"deepseek-chat","providerID":"deepseek"}', 1765620000000, 1765623600000, NULL)`,
      `INSERT INTO session VALUES ('child', 's1', '/work/app', 'Subagent', NULL, 1, 2, NULL)`,
      `INSERT INTO session VALUES ('old', NULL, '/work/app', 'Archived', NULL, 1, 2, 5)`,
      `INSERT INTO message VALUES ('m1', 's1', 10, 10, '{"role":"user"}')`,
      `INSERT INTO message VALUES ('m2', 's1', 20, 20, '{"role":"assistant"}')`,
      part("p1", "m1", { type: "text", text: "Why does login fail?" }),
      part("p2", "m2", { type: "step-start" }),
      part("p3", "m2", { type: "text", text: "The token expired." }),
      part("p4", "m2", { type: "text", text: "Injected", synthetic: true }),
    ]);
    const chats = await listOpencodeChats({ dataHome: root, limit: 10 });
    expect(chats.map((chat) => chat.externalId)).toEqual(["s1"]);
    expect(chats[0]).toMatchObject({
      provider: "opencode",
      cwd: "/work/app",
      title: "Fix login",
      model: "deepseek/deepseek-chat",
    });
    expect(await roles(chats[0])).toEqual([
      "user:Why does login fail?",
      "assistant:The token expired.",
    ]);
  });
});

describe("DeepSeek history", () => {
  it("reads the newest compressed session file and skips subagent sessions", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-dsh-"));
    const session = (id: string, header: Record<string, unknown>, version: number) =>
      path.join(
        root!,
        "sessions",
        "--work-app--",
        `session-${id}`,
        `session.v${version}.jsonl.zstd`,
      );
    const records = [
      { type: "session", id: "d1", cwd: "/work/app", createdAt: "2026-12-13T10:00:00.000Z" },
      {
        type: "session/title",
        time: "2026-12-13T10:00:01.000Z",
        data: { title: "Speed up build" },
      },
      { type: "user/message", data: { content: "Build is slow", source: { kind: "user" } } },
      { type: "user/message", data: { content: "skill text", source: { kind: "skill" } } },
      {
        type: "assistant/message",
        data: { message: { content: [{ type: "text", text: "Looking" }] } },
      },
      {
        type: "assistant/message",
        data: { message: { content: [{ type: "text", text: "Cache deps." }] } },
      },
    ];
    const newest = session("d1", {}, 2);
    await mkdir(path.dirname(newest), { recursive: true });
    // Two frames, the way DeepSeek appends.
    const lines = jsonl(records);
    const half = lines.indexOf('{"type":"user/message"');
    await writeFile(
      newest,
      Buffer.concat([
        zlib.zstdCompressSync(Buffer.from(lines.slice(0, half))),
        zlib.zstdCompressSync(Buffer.from(lines.slice(half))),
      ]),
    );
    await writeFile(
      session("d1", {}, 1),
      zlib.zstdCompressSync(Buffer.from(jsonl(records.slice(0, 1)))),
    );
    const child = session("d2", {}, 1);
    await mkdir(path.dirname(child), { recursive: true });
    await writeFile(
      child,
      zlib.zstdCompressSync(
        Buffer.from(
          jsonl([
            { type: "session", id: "d2", cwd: "/work/app", delegationDepth: 1 },
            { type: "user/message", data: { content: "sub task" } },
          ]),
        ),
      ),
    );
    const chats = await listDeepseekChats({ dshHome: root, limit: 10 });
    expect(chats.map((chat) => chat.externalId)).toEqual(["d1"]);
    expect(chats[0]).toMatchObject({
      provider: "deepseek",
      cwd: "/work/app",
      title: "Speed up build",
    });
    expect(await roles(chats[0])).toEqual(["user:Build is slow", "assistant:Cache deps."]);
  });

  it("decodes every frame even when the decoder stops after the first", () => {
    const frames = Buffer.concat([
      zlib.zstdCompressSync(Buffer.from("one\n")),
      zlib.zstdCompressSync(Buffer.from("two\n")),
    ]);
    const firstFrameOnly = (input: Buffer) => {
      const all = zlib.zstdDecompressSync(input).toString();
      return Buffer.from(all.split("\n")[0]! + "\n");
    };
    expect(decompressZstdFrames(frames, firstFrameOnly).toString()).toBe("one\ntwo\n");
  });
});

describe("Gemini CLI history", () => {
  it("reads JSON and JSONL chats and finds the folder by context or hash", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-gemini-"));
    const oldDir = path.join(root, "tmp", geminiProjectHash("/work/old"), "chats");
    await mkdir(oldDir, { recursive: true });
    await writeFile(
      path.join(oldDir, "session-1.json"),
      JSON.stringify({
        sessionId: "g1",
        startTime: "2026-12-12T10:00:00.000Z",
        messages: [
          {
            id: "a",
            type: "user",
            content: "Rename the module",
            timestamp: "2026-12-12T10:00:00.000Z",
          },
          { id: "b", type: "gemini", content: "Renamed.", timestamp: "2026-12-12T10:00:05.000Z" },
        ],
      }),
    );
    const newDir = path.join(root, "tmp", "named-project", "chats");
    await mkdir(newDir, { recursive: true });
    await writeFile(
      path.join(newDir, "session-2.jsonl"),
      jsonl([
        { sessionId: "g2", startTime: "2026-12-13T10:00:00.000Z" },
        {
          id: "c",
          type: "user",
          content: [
            {
              text: "<session_context>\n**Workspace Directories:**\n  - /work/new\n</session_context>",
            },
          ],
        },
        { id: "d", type: "user", content: [{ text: "Add tests" }] },
        { id: "e", type: "gemini", content: "Writ" },
        { id: "e", type: "gemini", content: "Wrote three tests." },
        { $set: { lastUpdated: "2026-12-13T10:01:00.000Z" } },
      ]),
    );
    const chats = await listGeminiChats({ geminiDir: root, folders: ["/work/old"], limit: 10 });
    const byId = new Map(chats.map((chat) => [chat.externalId, chat]));
    expect(byId.get("g1")?.cwd).toBe("/work/old");
    expect(byId.get("g2")?.cwd).toBe("/work/new");
    expect(await roles(byId.get("g1"))).toEqual(["user:Rename the module", "assistant:Renamed."]);
    expect(await roles(byId.get("g2"))).toEqual(["user:Add tests", "assistant:Wrote three tests."]);
  });
});

describe("Kimi Code history", () => {
  it("reads the main agent's wire with real user input and streamed answers", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-kimi-"));
    const sessionDir = path.join(root, "sessions", "ws1", "session_k1");
    await mkdir(path.join(sessionDir, "agents", "main"), { recursive: true });
    await writeFile(
      path.join(root, "session_index.jsonl"),
      jsonl([{ sessionId: "session_k1", workDir: "/work/kimi" }]),
    );
    await writeFile(
      path.join(sessionDir, "state.json"),
      JSON.stringify({
        title: "Plan the API",
        createdAt: "2026-12-13T09:00:00.000Z",
        updatedAt: "2026-12-13T09:10:00.000Z",
        agents: { main: { type: "main" } },
      }),
    );
    const userMessage = (text: string, kind: string) => ({
      type: "context.append_message",
      message: { role: "user", origin: { kind }, content: [{ type: "text", text }] },
    });
    const chunk = (text: string) => ({
      type: "context.append_loop_event",
      event: { type: "content.part", part: { type: "text", text } },
    });
    await writeFile(
      path.join(sessionDir, "agents", "main", "wire.jsonl"),
      jsonl([
        userMessage("Design the routes", "user"),
        userMessage("system reminder", "system"),
        chunk("Use "),
        chunk("REST."),
        { type: "context.append_loop_event", event: { type: "step.end" } },
      ]),
    );
    const chats = await listKimiChats({ home: root, limit: 10 });
    expect(chats[0]).toMatchObject({ provider: "kimi", cwd: "/work/kimi", title: "Plan the API" });
    expect(await roles(chats[0])).toEqual(["user:Design the routes", "assistant:Use REST."]);
  });
});

describe("CodeBuddy history", () => {
  it("reads messages, prefers the summary as title and skips unsent turns", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-codebuddy-"));
    const bucket = path.join(root, "projects", "work-buddy");
    await mkdir(path.join(bucket, "subagents"), { recursive: true });
    await writeFile(
      path.join(bucket, "cb1.jsonl"),
      jsonl([
        {
          type: "message",
          role: "user",
          cwd: "/work/buddy",
          content: "Draft the email",
          timestamp: "2026-12-13T08:00:00.000Z",
        },
        {
          type: "message",
          role: "user",
          cwd: "/work/buddy",
          content: "hidden",
          providerData: { skipRun: true },
        },
        {
          type: "message",
          role: "assistant",
          content: [{ type: "output_text", text: "Here is a draft." }],
        },
        { type: "summary", summary: "Customer email" },
      ]),
    );
    const chats = await listCodebuddyChats({ codebuddyDir: root, limit: 10 });
    expect(chats.map((chat) => chat.externalId)).toEqual(["cb1"]);
    expect(chats[0]).toMatchObject({
      provider: "codebuddy",
      cwd: "/work/buddy",
      title: "Customer email",
    });
    expect(await roles(chats[0])).toEqual(["user:Draft the email", "assistant:Here is a draft."]);
  });
});

describe("Cursor editor history", () => {
  it("reads composer chats in conversation order with their workspace folder", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-cursor-editor-"));
    const workspace = path.join(root, "workspaceStorage", "ws1");
    await mkdir(workspace, { recursive: true });
    await writeFile(
      path.join(workspace, "workspace.json"),
      JSON.stringify({ folder: pathToFileURL("/work/cursor").href }),
    );
    const kv = (key: string, value: unknown) =>
      `INSERT INTO cursorDiskKV VALUES ('${key}', '${JSON.stringify(value).replaceAll("'", "''")}')`;
    await writeSqlite(path.join(root, "globalStorage", "state.vscdb"), [
      "CREATE TABLE composerHeaders (composerId TEXT, workspaceId TEXT, createdAt INTEGER, lastUpdatedAt INTEGER, isArchived INTEGER, isSubagent INTEGER, value TEXT)",
      "CREATE TABLE cursorDiskKV (key TEXT, value BLOB)",
      `INSERT INTO composerHeaders VALUES ('c1', 'x', 1765620000000, 1765623600000, 0, 0, '{"workspaceIdentifier":{"id":"ws1"}}')`,
      `INSERT INTO composerHeaders VALUES ('c2', 'x', 1, 2, 0, 1, '{"workspaceIdentifier":{"id":"ws1"}}')`,
      kv("composerData:c1", {
        name: "Fix styles",
        fullConversationHeadersOnly: [
          { bubbleId: "b1", type: 1 },
          { bubbleId: "b2", type: 2 },
          { bubbleId: "b3", type: 2 },
        ],
      }),
      kv("bubbleId:c1:b1", { type: 1, text: "Buttons are misaligned" }),
      kv("bubbleId:c1:b2", { type: 2, text: "" }),
      kv("bubbleId:c1:b3", { type: 2, text: "Fixed the flex gap." }),
    ]);
    const chats = await listCursorEditorChats({ userDir: root, limit: 10 });
    expect(chats.map((chat) => chat.externalId)).toEqual(["c1"]);
    expect(chats[0]).toMatchObject({
      provider: "cursor",
      cwd: "/work/cursor",
      title: "Fix styles",
      source: "Cursor",
    });
    expect(await roles(chats[0])).toEqual([
      "user:Buttons are misaligned",
      "assistant:Fixed the flex gap.",
    ]);
  });
});

describe("proposeProjectFolders", () => {
  const chat = (cwd: string, updatedAt: string, id = cwd): ExternalChat => ({
    provider: "claudeAgent",
    externalId: id,
    cwd,
    title: "t",
    createdAt: updatedAt,
    updatedAt,
    source: "Claude Code",
    model: null,
    filePath: "/x",
    readMessages: async () => [],
  });

  it("proposes recent work folders outside projects, newest first", () => {
    const folders = proposeProjectFolders({
      chats: [
        chat("/home/me/code/site", "2026-12-10T00:00:00.000Z"),
        chat("/home/me/code/api/.claude/worktrees/feat", "2026-12-12T00:00:00.000Z"),
        chat("/home/me/code/old", "2026-01-01T00:00:00.000Z"),
        chat("/home/me", "2026-12-12T00:00:00.000Z"),
        chat("/home/me/.codex", "2026-12-12T00:00:00.000Z"),
        chat("/home/me/Documents/Codex/2026-12-12/so", "2026-12-12T00:00:00.000Z"),
        chat("/tmp/scratch", "2026-12-12T00:00:00.000Z"),
        chat("/home/me/code/djl/src", "2026-12-12T00:00:00.000Z"),
        chat("/home/me/code/removed", "2026-12-12T00:00:00.000Z"),
      ],
      projects: [{ id: "p", workspaceRoot: "/home/me/code/djl" }],
      removedFolders: ["/home/me/code/removed"],
      records: new Map(),
      ownSessionIds: new Set(),
      home: "/home/me",
      tempDirs: ["/tmp"],
      since: "2026-10-01T00:00:00.000Z",
      limit: 10,
      platform: "linux",
    });
    expect(folders).toEqual(["/home/me/code/api", "/home/me/code/site"]);
  });

  it("maps tool worktrees to their repository", () => {
    expect(projectFolderForChat("/r/app/.codex/worktrees/abc/app")).toBe("/r/app");
    expect(projectFolderForChat("/r/app/src")).toBe("/r/app/src");
  });
});
