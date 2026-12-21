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
          setTimeout(() => output?.("Claude Code\r\n❯ "), 10);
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
});
