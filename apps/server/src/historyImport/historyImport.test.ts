import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { claudeBucketName, listClaudeChats, matchesClaudeBucket } from "./claudeHistory";
import { listCodexChats } from "./codexHistory";
import { cursorProjectSlug, listCursorChats } from "./cursorHistory";
import type { ExternalChat } from "./historyFiles";
import { planChatImports, projectForFolder } from "./planChatImports";

let root: string | null = null;
afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
  root = null;
});

const jsonl = (records: unknown[]) =>
  `${records.map((record) => JSON.stringify(record)).join("\n")}\n`;

describe("Codex history", () => {
  it("reads a paginated rollout and skips subagent and DJL threads", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-codex-"));
    const day = path.join(root, "sessions", "2026", "12", "13");
    await mkdir(day, { recursive: true });
    const turnContext = {
      timestamp: "2026-12-13T10:00:01.000Z",
      type: "turn_context",
      payload: { model: "gpt-6.3-astra" },
    };
    const meta = (id: string, extra: Record<string, unknown> = {}) => ({
      timestamp: "2026-12-13T10:00:00.000Z",
      type: "session_meta",
      payload: {
        id,
        cwd: "/work/app",
        timestamp: "2026-12-13T10:00:00.000Z",
        originator: "Codex Desktop",
        source: "vscode",
        history_mode: "paginated",
        ...extra,
      },
    });
    const item = (type: string, text: string, phase?: string) => ({
      timestamp: "2026-12-13T10:01:00.000Z",
      type: "event_msg",
      payload: {
        type: "item_completed",
        item: {
          type,
          content: [{ type: type === "UserMessage" ? "text" : "Text", text }],
          ...(phase ? { phase } : {}),
        },
      },
    });
    await writeFile(
      path.join(day, "rollout-2026-12-13T10-00-00-aaa.jsonl"),
      jsonl([
        meta("thread-a"),
        turnContext,
        item("UserMessage", "<environment_context>cwd</environment_context>"),
        item("UserMessage", "Fix the login bug"),
        item("AgentMessage", "Looking at it", "commentary"),
        item("AgentMessage", "Fixed it in auth.ts", "final_answer"),
      ]),
    );
    await writeFile(
      path.join(day, "rollout-2026-12-13T10-00-00-bbb.jsonl"),
      jsonl([meta("thread-b", { source: { subagent: "review" } }), item("UserMessage", "sub")]),
    );
    await writeFile(
      path.join(day, "rollout-2026-12-13T10-00-00-ccc.jsonl"),
      jsonl([meta("thread-c", { originator: "djl_native" }), item("UserMessage", "djl")]),
    );
    await writeFile(
      path.join(root, "session_index.jsonl"),
      jsonl([{ id: "thread-a", thread_name: "Login fix" }]),
    );

    const chats = await listCodexChats({ home: root, limit: 10 });
    expect(chats.map((chat) => chat.externalId)).toEqual(["thread-a"]);
    expect(chats[0]).toMatchObject({
      title: "Login fix",
      cwd: "/work/app",
      source: "Codex Desktop",
    });
    expect(await chats[0]!.readMessages()).toEqual([
      { role: "user", text: "Fix the login bug", createdAt: "2026-12-13T10:01:00.000Z" },
      { role: "assistant", text: "Fixed it in auth.ts", createdAt: "2026-12-13T10:01:00.000Z" },
    ]);
  });
});

describe("Claude Code history", () => {
  it("finds chats in a project's folder and worktrees, with each turn's answer", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-claude-"));
    const project = "/work/app";
    const bucket = path.join(root, "projects", claudeBucketName(`${project}/.claude/worktrees/x`));
    await mkdir(bucket, { recursive: true });
    await mkdir(path.join(root, "projects", claudeBucketName("/elsewhere")), { recursive: true });
    await writeFile(
      path.join(bucket, "sess-1.jsonl"),
      jsonl([
        { type: "queue-operation" },
        {
          type: "user",
          sessionId: "sess-1",
          cwd: `${project}/.claude/worktrees/x`,
          timestamp: "2026-12-13T09:00:00Z",
          message: { role: "user", content: "Add a dark mode" },
        },
        {
          type: "assistant",
          timestamp: "2026-12-13T09:00:05Z",
          message: {
            role: "assistant",
            model: "claude-opus-5-5",
            content: [{ type: "text", text: "Planning it" }],
          },
        },
        {
          type: "user",
          timestamp: "2026-12-13T09:00:06Z",
          message: { role: "user", content: [{ type: "tool_result", content: "ok" }] },
        },
        {
          type: "assistant",
          timestamp: "2026-12-13T09:00:09Z",
          message: { role: "assistant", content: [{ type: "text", text: "Dark mode is in" }] },
        },
        {
          type: "user",
          isSidechain: true,
          timestamp: "2026-12-13T09:00:10Z",
          message: { role: "user", content: "side" },
        },
      ]),
    );
    expect(matchesClaudeBucket(path.basename(bucket), [project])).toBe(true);
    const chats = await listClaudeChats({ configDir: root, folders: [project], limit: 10 });
    expect(chats).toHaveLength(1);
    expect(chats[0]).toMatchObject({
      externalId: "sess-1",
      title: "Add a dark mode",
      model: "claude-opus-5-5",
    });
    expect((await chats[0]!.readMessages()).map((message) => [message.role, message.text])).toEqual(
      [
        ["user", "Add a dark mode"],
        ["assistant", "Dark mode is in"],
      ],
    );
  });
});

describe("Cursor CLI history", () => {
  it("reads transcripts under the project's slug", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-cursor-"));
    const project = "/work/my app";
    const dir = path.join(
      root,
      "projects",
      cursorProjectSlug(project),
      "agent-transcripts",
      "chat-1",
    );
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, "chat-1.jsonl"),
      jsonl([
        {
          role: "user",
          message: { content: [{ type: "text", text: "<user_query>Write tests</user_query>" }] },
        },
        { role: "assistant", message: { content: [{ type: "text", text: "Done" }] } },
      ]),
    );
    const chats = await listCursorChats({ cursorDir: root, folders: [project], limit: 10 });
    expect(chats.map((chat) => [chat.externalId, chat.title, chat.cwd])).toEqual([
      ["chat-1", "Write tests", project],
    ]);
    expect((await chats[0]!.readMessages()).map((message) => message.text)).toEqual([
      "Write tests",
      "Done",
    ]);
  });

  it("takes a chat's folder from Cursor's chat metadata, so a worktree chat is found too", async () => {
    root = await mkdtemp(path.join(tmpdir(), "djl-cursor-"));
    const worktree = "/elsewhere/worktrees/repo-feat";
    const dir = path.join(
      root,
      "projects",
      "elsewhere-worktrees-repo-feat",
      "agent-transcripts",
      "c2",
    );
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, "c2.jsonl"),
      jsonl([{ role: "user", message: { content: [{ type: "text", text: "Fix the build" }] } }]),
    );
    const meta = path.join(root, "chats", "folderhash", "c2");
    await mkdir(meta, { recursive: true });
    await writeFile(path.join(meta, "meta.json"), JSON.stringify({ cwd: worktree }));
    // Not a project folder, and no project slug matches: the metadata decides.
    const chats = await listCursorChats({ cursorDir: root, folders: ["/work/other"], limit: 10 });
    expect(chats.map((chat) => [chat.externalId, chat.cwd])).toEqual([["c2", worktree]]);
  });
});

describe("planChatImports", () => {
  const chat = (fields: Partial<ExternalChat>): ExternalChat => ({
    provider: "codex",
    externalId: "x",
    cwd: "/work/app",
    title: "t",
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    source: "Codex CLI",
    filePath: "/f",
    model: null,
    readMessages: async () => [],
    ...fields,
  });
  const projects = [
    { id: "app", workspaceRoot: "/work/app" },
    { id: "pkg", workspaceRoot: "/work/app/packages/pkg" },
  ];

  it("puts a chat in its deepest project and leaves chats outside every project", () => {
    expect(projectForFolder("/work/app/src", projects, "linux")?.id).toBe("app");
    expect(projectForFolder("/work/app/packages/pkg/lib", projects, "linux")?.id).toBe("pkg");
    expect(projectForFolder("/work/other", projects, "linux")).toBeNull();
  });

  it("imports new chats once, skips DJL's own, caps a project, and refreshes grown chats", () => {
    const plan = planChatImports({
      chats: [
        chat({ externalId: "new-1", updatedAt: "2026-12-05T00:00:00.000Z" }),
        chat({ externalId: "new-2", updatedAt: "2026-12-04T00:00:00.000Z" }),
        chat({ externalId: "new-3", updatedAt: "2026-12-03T00:00:00.000Z" }),
        chat({ externalId: "own", updatedAt: "2026-12-06T00:00:00.000Z" }),
        chat({ externalId: "outside", cwd: "/tmp/x" }),
        chat({ externalId: "grown", updatedAt: "2026-12-09T00:00:00.000Z" }),
        chat({ externalId: "same", updatedAt: "2026-12-01T00:00:00.000Z" }),
      ],
      projects,
      records: new Map([
        [
          "codex:grown",
          {
            provider: "codex",
            externalId: "grown",
            threadId: "t1",
            sourceUpdatedAt: "2026-12-02T00:00:00.000Z",
            importedMessageCount: 4,
          },
        ],
        [
          "codex:same",
          {
            provider: "codex",
            externalId: "same",
            threadId: "t2",
            sourceUpdatedAt: "2026-12-01T00:00:00.000Z",
            importedMessageCount: 2,
          },
        ],
      ]),
      ownSessionIds: new Set(["own"]),
      perProjectLimit: 2,
      platform: "linux",
    });
    expect(plan.create.map((entry) => entry.chat.externalId)).toEqual(["new-1", "new-2"]);
    expect(plan.refresh.map((entry) => entry.chat.externalId)).toEqual(["grown"]);
  });
});
