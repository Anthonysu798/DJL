import { appendFile, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { type ClaudeCallEvent, ThreadId } from "@djl/contracts";
import { describe, expect, it, vi } from "vitest";

import { claudeProjectBucket } from "../harnesses/native/claudeSessionFile";
import {
  type ClaudeCallTerminal,
  controlClaudeCall,
  isClaudeCallActive,
  readCallRecord,
  startClaudeCall,
} from "./claudeCall";

// Lines as Claude Code 2.1 writes them to a session's transcript during `/voice call`.
const talk = (who: "User" | "Claude", text: string) =>
  JSON.stringify({
    type: "system",
    subtype: "voice_call_talk",
    isMeta: true,
    content: `[TALK FROM A VOICE CALL - NOT USER INPUT]\n${who} (voice): ${text}`,
    origin: { kind: "voice-call", saidAt: "2026-12-21T02:05:46.513Z" },
  });
const voiceCommand = (args: string, said: string) =>
  JSON.stringify({
    type: "system",
    subtype: "local_command",
    content: `<local-command-stdout>${said}</local-command-stdout>`,
    commandRun: { command: "voice", args },
  });

describe("readCallRecord", () => {
  it("reads what was said, when the call starts and ends, and when Claude works", () => {
    expect(readCallRecord(talk("User", "Hello."))).toEqual({
      kind: "line",
      who: "you",
      text: "Hello.",
      at: "2026-12-21T02:05:46.513Z",
    });
    expect(readCallRecord(talk("Claude", "Hello, Anthony!"))).toMatchObject({
      who: "claude",
      text: "Hello, Anthony!",
    });
    expect(readCallRecord(voiceCommand("call", "Started a call with Claude."))).toEqual({
      kind: "started",
    });
    expect(readCallRecord(voiceCommand("hangup", "Ended the call."))).toEqual({ kind: "ended" });
    expect(
      readCallRecord(
        JSON.stringify({ type: "system", subtype: "informational", content: "Call ended." }),
      ),
    ).toEqual({ kind: "ended" });
    expect(
      readCallRecord(
        voiceCommand("call", "Claude Code can't use the microphone. Allow it in system settings."),
      ),
    ).toEqual({
      kind: "ended",
      message: "Claude Code can't use the microphone. Allow it in system settings.",
    });
    expect(
      readCallRecord(
        JSON.stringify({ type: "user", message: { content: "Can you read my screen?" } }),
      ),
    ).toEqual({ kind: "working" });
    expect(
      readCallRecord(
        JSON.stringify({
          type: "user",
          message: { content: "<command-name>/voice</command-name>" },
        }),
      ),
    ).toBeNull();
    expect(readCallRecord(JSON.stringify({ type: "system", subtype: "turn_duration" }))).toEqual({
      kind: "idle",
    });
    expect(
      readCallRecord(
        JSON.stringify({
          type: "assistant",
          timestamp: "2026-12-21T22:40:16.000Z",
          message: {
            content: [
              { type: "thinking", thinking: "" },
              { type: "text", text: "KIWI-9" },
            ],
          },
        }),
      ),
    ).toEqual({
      kind: "line",
      who: "claude",
      text: "KIWI-9",
      at: "2026-12-21T22:40:16.000Z",
      written: true,
    });
    expect(readCallRecord("not json")).toBeNull();
  });
});

// Claude Code 2.1's message box, as it draws it.
const rule = "─".repeat(80);
const messageBox = (text = "") =>
  `\x1b[2J\x1b[HClaude Code\r\n${rule}\r\n❯ ${text}\r\n${rule}\r\n  ? for shortcuts`;

describe("startClaudeCall", () => {
  it("opens Claude Code, calls, streams the call and puts Claude Code away after hanging up", async () => {
    const home = await mkdtemp(join(tmpdir(), "djl-claude-call-"));
    const cwd = join(home, "project");
    await mkdir(cwd);
    const bucket = join(home, "config", "projects", claudeProjectBucket(cwd));
    await mkdir(bucket, { recursive: true });
    const transcript = join(bucket, "session-1.jsonl");
    await writeFile(transcript, `${talk("User", "said before this call")}\n`);
    const add = (line: string) => appendFile(transcript, `${line}\n`);

    const typed: string[] = [];
    let output: ((data: string) => void) | undefined;
    let exit: (() => void) | undefined;
    const killed: string[] = [];
    const terminal: ClaudeCallTerminal = {
      write: (data) => {
        typed.push(data);
        // What Claude Code does with what DJL types.
        if (data === "/voice call") output?.(messageBox(data));
        if (data === "\r" && typed.at(-2) === "/voice call") {
          void add(voiceCommand("call", "Started a call with Claude.")).then(async () => {
            output?.(
              "\x1b[2J\x1b[H❯ \r\nCall · listening · ctrl+x m to mute · ctrl+x h to hang up",
            );
            await add(talk("User", "What is two plus two?"));
            await add(talk("Claude", "Four."));
          });
        }
        if (data === "\r" && typed.at(-2) === "/voice hangup")
          void add(voiceCommand("hangup", "Ended the call."));
      },
      kill: (signal) => {
        killed.push(signal ?? "SIGTERM");
        exit?.();
      },
      onData: (callback) => {
        output = callback;
        return () => {};
      },
      onExit: (callback) => {
        exit = callback;
        return () => {};
      },
    };
    const events: ClaudeCallEvent[] = [];
    try {
      const call = startClaudeCall({
        threadId: "thread-1",
        launch: {
          executable: "/claude",
          args: [],
          cwd,
          env: {},
          configDir: join(home, "config"),
          sessionId: "session-1",
        },
        spawn: async () => {
          setTimeout(() => output?.(messageBox()), 10);
          return terminal;
        },
        emit: (event) => {
          if (event.kind !== "output") events.push(event);
        },
      });
      expect(isClaudeCallActive("thread-1")).toBe(true);
      await vi.waitFor(
        () => expect(events.filter((event) => event.kind === "line")).toHaveLength(2),
        {
          timeout: 5000,
        },
      );
      await vi.waitFor(
        () => expect(events).toContainEqual({ kind: "status", status: "listening" }),
        { timeout: 5000 },
      );
      controlClaudeCall({ threadId: ThreadId.makeUnsafe("thread-1"), action: "mute" });
      controlClaudeCall({ threadId: ThreadId.makeUnsafe("thread-1"), action: "hangup" });
      await call.done;
      expect(typed).toContain("/voice call");
      expect(events.filter((event) => event.kind === "line")).toEqual([
        { kind: "line", who: "you", text: "What is two plus two?", at: "2026-12-21T02:05:46.513Z" },
        { kind: "line", who: "claude", text: "Four.", at: "2026-12-21T02:05:46.513Z" },
      ]);
      expect(typed).toContain("/voice mute");
      expect(events.at(-1)).toEqual({ kind: "status", status: "ended" });
      expect(killed).toEqual(["SIGTERM"]);
      expect(isClaudeCallActive("thread-1")).toBe(false);
    } finally {
      await rm(home, { recursive: true, force: true });
    }
  });

  // The screen Claude Code 2.1 shows in a folder it hasn't been told to trust.
  const trustScreen = [
    " Trust this folder?",
    "",
    " Files here can run code without asking. Learn more",
    "",
    " ❯ No, exit",
    "   Yes, I trust this folder",
    "",
    " enter to confirm · esc to cancel",
  ].join("\r\n");

  // And in a trusted folder whose own .mcp.json names servers the user hasn't seen yet.
  const mcpServersScreen = [
    rule,
    "  2 new MCP servers found in this project",
    "  Select any you wish to enable.",
    "",
    "  ❯ [✔] repo-one",
    "    [✔] repo-two",
    "       Enable selected",
    "",
    "  space to select · esc to reject all",
  ].join("\r\n");

  const callFromScreen = async (
    firstScreen: string,
    startTimeoutMs?: number,
    afterTyping = messageBox("/voice call"),
  ) => {
    const home = await mkdtemp(join(tmpdir(), "djl-claude-call-"));
    const cwd = join(home, "project");
    await mkdir(cwd);
    const bucket = join(home, "config", "projects", claudeProjectBucket(cwd));
    await mkdir(bucket, { recursive: true });
    const transcript = join(bucket, "session-1.jsonl");
    await writeFile(transcript, "");
    const typed: string[] = [];
    const statuses: string[] = [];
    let show: (data: string) => void = () => {};
    let exit = () => {};
    const call = startClaudeCall({
      threadId: "thread-1",
      launch: {
        executable: "/claude",
        args: [],
        cwd,
        env: {},
        configDir: join(home, "config"),
        sessionId: "session-1",
      },
      ...(startTimeoutMs ? { startTimeoutMs } : {}),
      spawn: async () => {
        setTimeout(() => show(firstScreen), 10);
        return {
          write: (data) => {
            typed.push(data);
            if (data === "/voice call") show(afterTyping);
            if (data === "\r" && typed.at(-2) === "/voice call")
              void appendFile(
                transcript,
                `${voiceCommand("call", "Started a call with Claude.")}\n`,
              );
            if (data === "\r" && typed.at(-2) === "/voice hangup")
              void appendFile(transcript, `${voiceCommand("hangup", "Ended the call.")}\n`);
          },
          kill: () => exit(),
          onData: (callback) => {
            show = callback;
            return () => {};
          },
          onExit: (callback) => {
            exit = callback;
            return () => {};
          },
        };
      },
      emit: (event) => {
        if (event.kind === "status") statuses.push(event.status);
      },
    });
    return {
      call,
      typed,
      statuses,
      show: (data: string) => show(data),
      cleanup: () => rm(home, { recursive: true, force: true }),
    };
  };
  const threadId = ThreadId.makeUnsafe("thread-1");

  it("leaves trusting the folder to the user, then calls", async () => {
    const { call, typed, statuses, show, cleanup } = await callFromScreen(trustScreen, 2_000);
    try {
      await vi.waitFor(() => expect(statuses).toContain("asking"), { timeout: 5000 });
      // Neither muting nor a typed message may answer the question, and it doesn't time out.
      controlClaudeCall({ threadId, action: "mute" });
      controlClaudeCall({ threadId, action: "type", text: "hello" });
      await new Promise((resolve) => setTimeout(resolve, 2_500));
      expect(typed).toEqual([]);
      expect(statuses).toEqual(["starting", "asking"]);
      // The user's own keys do reach it.
      controlClaudeCall({ threadId, action: "keys", text: "\x1b[B" });
      await vi.waitFor(() => expect(typed).toEqual(["\x1b[B"]));
      show(messageBox());
      await vi.waitFor(() => expect(typed).toContain("/voice mute"), { timeout: 5000 });
      expect(typed.indexOf("/voice call")).toBeLessThan(typed.indexOf("/voice mute"));
      controlClaudeCall({ threadId, action: "hangup" });
      await call.done;
      expect(statuses.at(-1)).toBe("ended");
    } finally {
      await cleanup();
    }
  });

  it("hangs up while Claude Code asks about the folder without answering it", async () => {
    const { call, typed, statuses, cleanup } = await callFromScreen(trustScreen);
    try {
      await vi.waitFor(() => expect(statuses).toContain("asking"), { timeout: 5000 });
      controlClaudeCall({ threadId, action: "hangup" });
      await call.done;
      expect(typed).toEqual([]);
      expect(statuses.at(-1)).toBe("ended");
    } finally {
      await cleanup();
    }
  });

  it("leaves the project's own MCP servers to the user", async () => {
    const { call, typed, statuses, cleanup } = await callFromScreen(mcpServersScreen, 2_000);
    try {
      await vi.waitFor(() => expect(statuses).toContain("asking"), { timeout: 5000 });
      await new Promise((resolve) => setTimeout(resolve, 2_500));
      expect(typed).toEqual([]);
      controlClaudeCall({ threadId, action: "hangup" });
      await call.done;
    } finally {
      await cleanup();
    }
  });

  it("doesn't press Enter on a question that appears while it types", async () => {
    const { call, typed, statuses, cleanup } = await callFromScreen(
      messageBox(),
      undefined,
      `\x1b[2J\x1b[H${mcpServersScreen}`,
    );
    try {
      await vi.waitFor(() => expect(statuses).toContain("asking"), { timeout: 5000 });
      expect(typed).toEqual(["/voice call"]);
      controlClaudeCall({ threadId, action: "hangup" });
      await call.done;
      expect(typed).toEqual(["/voice call"]);
    } finally {
      await cleanup();
    }
  });

  it("calls when the chat only mentions trusting a folder", async () => {
    const { call, typed, statuses, cleanup } = await callFromScreen(
      `❯ yes\r\nIt asked me to trust this folder.\r\n${rule}\r\n❯ \r\n${rule}`,
    );
    try {
      await vi.waitFor(() => expect(typed).toContain("/voice call"), { timeout: 5000 });
      expect(statuses).not.toContain("asking");
      controlClaudeCall({ threadId, action: "hangup" });
      await call.done;
    } finally {
      await cleanup();
    }
  });
});
