// FILE: claudeCall.ts
// Purpose: Calls Claude in a chat with Claude Code's own `/voice call`. Claude Code only offers
//          it in its terminal, so DJL runs the chat's Claude session in a hidden one, starts the
//          call there and follows the session's transcript, where Claude Code writes each line
//          said on the call. Claude Code itself hears, speaks and does the work; when the call is
//          over and Claude has finished, the terminal is put away and the chat carries on.
// Layer: Voice

import { createRequire } from "node:module";
import { open, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import type {
  ClaudeCallControlInput,
  ClaudeCallEvent,
  ClaudeCallStatus,
  RuntimeMode,
} from "@djl/contracts";

import { parseModelBackend } from "../codingPlans/backend";

import { claudePermissionModeFor } from "../harnesses/native/claude";
import { resolveClaudeExecutable } from "../harnesses/native/claudeExecutable";
import {
  claudeProjectBucket,
  claudeSessionSearchDirs,
  ensureClaudeSessionAvailable,
} from "../harnesses/native/claudeSessionFile";
import { withDjlThreadId } from "../harnesses/native/driverEnv";

const { Terminal } = createRequire(import.meta.url)(
  "@xterm/headless",
) as typeof import("@xterm/headless");

export interface ClaudeCallLaunch {
  readonly executable: string;
  readonly args: readonly string[];
  readonly cwd: string;
  readonly env: NodeJS.ProcessEnv;
  /** Claude Code's config folder, where it keeps the session's transcript. */
  readonly configDir: string;
  readonly sessionId: string;
}

/** What DJL saved about a chat's Claude session (its provider binding). */
export interface ClaudeCallSession {
  readonly threadId: string;
  readonly sessionId: string;
  readonly cwd: string;
  readonly runtimeMode: RuntimeMode;
  readonly model: string | undefined;
  readonly options:
    | {
        readonly binaryPath?: string;
        readonly configDir?: string;
        readonly permissionMode?: string;
      }
    | undefined;
}

/** How to start Claude Code in a chat's session: the same account, folder, model and permissions. */
export async function claudeCallLaunch(session: ClaudeCallSession): Promise<ClaudeCallLaunch> {
  if (session.model && parseModelBackend(session.model).kind !== "default")
    throw new Error("Calling Claude needs a Claude model, not a coding plan's.");
  const executable = await resolveClaudeExecutable(session.options?.binaryPath || "claude");
  const defaultDir = process.env.CLAUDE_CONFIG_DIR?.trim() || join(homedir(), ".claude");
  const configDir = session.options?.configDir || defaultDir;
  const cwd = await realpath(session.cwd);
  // A session that never got a message has no transcript yet; Claude Code then starts it.
  const availability = await ensureClaudeSessionAvailable({
    configDir,
    cwd,
    sessionId: session.sessionId,
    searchDirs: await claudeSessionSearchDirs({ configDir, defaultDir }),
  }).catch(() => "present" as const);
  const permissionMode =
    session.options?.permissionMode ?? claudePermissionModeFor(session.runtimeMode);
  return {
    executable,
    args: [
      availability === "missing" ? "--session-id" : "--resume",
      session.sessionId,
      "--permission-mode",
      permissionMode,
      ...(permissionMode === "bypassPermissions" ? ["--dangerously-skip-permissions"] : []),
      ...(session.model ? ["--model", session.model] : []),
    ],
    cwd,
    env: {
      ...withDjlThreadId(process.env, session.threadId),
      TERM: "xterm-256color",
      ...(session.options?.configDir
        ? {
            CLAUDE_CONFIG_DIR: session.options.configDir,
            CLAUDE_SECURESTORAGE_CONFIG_DIR: session.options.configDir,
          }
        : {}),
    },
    configDir,
    sessionId: session.sessionId,
  };
}

export type ClaudeCallRecord =
  | {
      readonly kind: "line";
      readonly who: "you" | "claude";
      readonly text: string;
      readonly at: string;
      readonly written?: true;
    }
  | { readonly kind: "started" }
  | { readonly kind: "ended"; readonly message?: string }
  | { readonly kind: "working" }
  | { readonly kind: "idle" };

const TALK =
  /^(?:\[TALK FROM A VOICE CALL - NOT USER INPUT\]\n)?(User|Claude) \(voice\): ([\s\S]*)$/;
const stripTags = (text: string) => text.replace(/<\/?[a-z-]+>/g, "").trim();

/** What one line of the session's transcript says about the call, if anything. */
export function readCallRecord(line: string): ClaudeCallRecord | null {
  let entry: Record<string, any>;
  try {
    entry = JSON.parse(line);
  } catch {
    return null;
  }
  if (entry?.type === "system") {
    if (entry.subtype === "voice_call_talk" && typeof entry.content === "string") {
      const talk = TALK.exec(entry.content);
      if (!talk?.[2]?.trim()) return null;
      return {
        kind: "line",
        who: talk[1] === "User" ? "you" : "claude",
        text: talk[2].trim(),
        at: String(entry.origin?.saidAt ?? entry.timestamp ?? new Date().toISOString()),
      };
    }
    if (entry.subtype === "local_command" && entry.commandRun?.command === "voice") {
      const said = stripTags(String(entry.content ?? ""));
      if (entry.commandRun.args === "call")
        return /^Started a call/i.test(said)
          ? { kind: "started" }
          : { kind: "ended", ...(said ? { message: said } : {}) };
      if (entry.commandRun.args === "hangup") return { kind: "ended" };
      return null;
    }
    // Claude ends the call itself when told goodbye, or after a long silence.
    if (entry.subtype === "informational" && /^Call ended/i.test(String(entry.content ?? ""))) {
      const said = String(entry.content).trim();
      return said === "Call ended." ? { kind: "ended" } : { kind: "ended", message: said };
    }
    if (entry.subtype === "turn_duration") return { kind: "idle" };
    return null;
  }
  // Claude's written answer to work the call handed over; the call only sums it up aloud.
  if (entry?.type === "assistant" && Array.isArray(entry.message?.content)) {
    const text = entry.message.content
      .filter((block: { type?: string }) => block?.type === "text")
      .map((block: { text?: string }) => block.text ?? "")
      .join("\n")
      .trim();
    return text
      ? { kind: "line", who: "claude", text, at: String(entry.timestamp ?? ""), written: true }
      : null;
  }
  // A message for the session itself: one typed, or a job the call handed over.
  if (entry?.type === "user" && !entry.isMeta) {
    const content = entry.message?.content;
    const text =
      typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content.find((block: { type?: string }) => block?.type === "text")?.text
          : undefined;
    if (typeof text === "string" && text.trim() && !text.trimStart().startsWith("<"))
      return { kind: "working" };
  }
  return null;
}

/** Reads what Claude Code adds to the session's transcript from now on. */
export function followTranscript(input: {
  readonly configDir: string;
  readonly cwd: string;
  readonly sessionId: string;
  readonly onLine: (line: string) => void;
  readonly everyMs?: number;
}): () => void {
  const expected = join(
    input.configDir,
    "projects",
    claudeProjectBucket(input.cwd),
    `${input.sessionId}.jsonl`,
  );
  let offset: number | undefined;
  let rest = "";
  let stopped = false;
  let reading = false;
  const read = async () => {
    if (reading || stopped) return;
    reading = true;
    try {
      const size = (await stat(expected).catch(() => null))?.size;
      if (size === undefined) {
        // A new session's transcript appears with its first line; read it from the start.
        offset ??= 0;
        return;
      }
      offset ??= size;
      if (size <= offset) return;
      const file = await open(expected, "r");
      try {
        const buffer = Buffer.alloc(size - offset);
        await file.read(buffer, 0, buffer.length, offset);
        offset = size;
        const lines = (rest + buffer.toString("utf8")).split("\n");
        rest = lines.pop() ?? "";
        for (const line of lines) if (line.trim()) input.onLine(line);
      } finally {
        await file.close();
      }
    } finally {
      reading = false;
    }
  };
  void read();
  const timer = setInterval(() => void read(), input.everyMs ?? 250);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

export interface ClaudeCallTerminal {
  write(data: string): void;
  kill(signal?: string): void;
  onData(callback: (data: string) => void): () => void;
  onExit(callback: () => void): () => void;
}

const COLS = 120;
const ROWS = 40;

/** The text on a terminal screen, line by line, the way it looks. */
function screenText(terminal: InstanceType<typeof Terminal>): string {
  const buffer = terminal.buffer.active;
  const lines: string[] = [];
  for (let row = 0; row < terminal.rows; row++)
    lines.push(buffer.getLine(buffer.baseY + row)?.translateToString(true) ?? "");
  return lines.join("\n");
}

/**
 * What Claude Code's message box holds, or undefined while it isn't on screen. The box sits between
 * two lines with its `❯` at the edge; the menus Claude Code asks questions with also use a `❯`.
 */
const messageBoxText = (text: string) => /^─{3,}.*\n❯(.*)\n─{3,}/m.exec(text)?.[1]?.trim();

/** A menu is waiting for an answer, such as whether to trust the folder or its MCP servers. */
const asksSomething = (text: string) =>
  /^\s*❯/m.test(text) && /\b(?:enter|space|esc) to (?:confirm|select|cancel|reject)/i.test(text);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface ClaudeCall {
  /** Resolves once the call is over and Claude Code has been put away. */
  readonly done: Promise<void>;
  control(action: ClaudeCallControlInput["action"], text?: string): void;
}

/** Calls in a chat now, by chat; a chat has at most one. */
const calls = new Map<string, ClaudeCall>();

export const isClaudeCallActive = (threadId: string) => calls.has(threadId);

export function controlClaudeCall(input: ClaudeCallControlInput): void {
  const call = calls.get(input.threadId);
  if (!call) throw new Error("There is no call with Claude in this chat.");
  call.control(input.action, input.text);
}

/**
 * Starts Claude Code in the chat's session, calls Claude from it and reports the call until it
 * is over. Aborting `signal` hangs up.
 */
export function startClaudeCall(input: {
  readonly threadId: string;
  readonly launch: ClaudeCallLaunch;
  readonly spawn: (
    launch: ClaudeCallLaunch,
    size: { cols: number; rows: number },
  ) => Promise<ClaudeCallTerminal>;
  readonly emit: (event: ClaudeCallEvent) => void;
  readonly signal?: AbortSignal;
  /** How long Claude Code may take to open before the call is given up. */
  readonly startTimeoutMs?: number;
}): ClaudeCall {
  if (calls.has(input.threadId)) throw new Error("Claude is already on a call in this chat.");
  let terminal: ClaudeCallTerminal | undefined;
  let muted = false;
  let hangUpAsked = false;
  const write = (data: string) => terminal?.write(data);
  // Keys go one after another, so two quick presses never interleave.
  let keys = Promise.resolve();
  const press = (...parts: string[]) => {
    keys = keys.then(async () => {
      for (const part of parts) {
        write(part);
        await wait(80);
      }
    });
  };
  // Held until the call starts: before that, their Enter could answer a question Claude Code asks
  // while opening, such as whether to trust the folder.
  let callStarted = () => {};
  const onCall = new Promise<void>((resolve) => {
    callStarted = resolve;
  });
  const pressOnCall = (...parts: string[]) => void onCall.then(() => press(...parts));
  // Claude Code's own `/voice` commands, which also note the change in the transcript.
  const voice = (args: string) => pressOnCall(`/voice ${args}`, "\r");
  const call: ClaudeCall = {
    done: undefined as unknown as Promise<void>,
    control(action, text) {
      if (action === "hangup") {
        if (hangUpAsked) return;
        hangUpAsked = true;
        voice("hangup");
      } else if (action === "mute" && !muted) {
        muted = true;
        voice("mute");
      } else if (action === "unmute" && muted) {
        muted = false;
        voice("unmute");
      } else if (action === "type" && text?.trim()) {
        // Pasted, so a line break stays in the message instead of sending it early.
        pressOnCall(`\x1b[200~${text}\x1b[201~`, "\r");
      } else if (action === "keys" && text) {
        press(text);
      }
    },
  };
  calls.set(input.threadId, call);

  const run = async () => {
    const screen = new Terminal({ cols: COLS, rows: ROWS, allowProposedApi: true });
    let lastOutputAt = Date.now();
    // Changed by the transcript and the terminal as the call goes on.
    const live: {
      started: boolean;
      ended: { message?: string } | undefined;
      working: boolean;
      exited: boolean;
    } = { started: false, ended: undefined, working: false, exited: false };
    let status: ClaudeCallStatus = "starting";
    const setStatus = (next: ClaudeCallStatus, message?: string) => {
      if (next === status && message === undefined) return;
      status = next;
      input.emit({ kind: "status", status: next, ...(message ? { message } : {}) });
    };
    input.emit({ kind: "status", status: "starting" });
    terminal = await input.spawn(input.launch, { cols: COLS, rows: ROWS });
    const stopData = terminal.onData((data) => {
      lastOutputAt = Date.now();
      screen.write(data);
      input.emit({ kind: "output", data });
    });
    const exitedNow = new Promise<void>((resolve) =>
      terminal!.onExit(() => {
        live.exited = true;
        resolve();
      }),
    );
    const stopFollowing = followTranscript({
      configDir: input.launch.configDir,
      cwd: input.launch.cwd,
      sessionId: input.launch.sessionId,
      onLine: (line) => {
        const record = readCallRecord(line);
        if (!record) return;
        if (record.kind === "line")
          input.emit({
            kind: "line",
            who: record.who,
            text: record.text,
            at: record.at || new Date().toISOString(),
            ...(record.written ? { written: true } : {}),
          });
        else if (record.kind === "started") live.started = true;
        else if (record.kind === "ended")
          live.ended ??= record.message ? { message: record.message } : {};
        else if (record.kind === "working") live.working = true;
        else live.working = false;
      },
    });
    const onAbort = () => call.control("hangup");
    input.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      // Open Claude Code and wait for its message box to settle before calling. What it asks first
      // can let the folder's files run code (trusting it, its MCP servers), so those questions are
      // the user's to answer, in their own time: DJL types into the message box and nowhere else.
      const startTimeoutMs = input.startTimeoutMs ?? 45_000;
      let openBy = Date.now() + startTimeoutMs;
      let typed = false;
      let entered = false;
      while (!live.started && !live.ended && !live.exited) {
        if (hangUpAsked) {
          live.ended = {};
          break;
        }
        if (Date.now() > openBy) {
          live.ended = { message: "Claude Code didn't start the call." };
          break;
        }
        await wait(200);
        const text = screenText(screen);
        const box = messageBoxText(text);
        if (box === undefined) {
          if (asksSomething(text)) {
            setStatus("asking");
            openBy = Date.now() + startTimeoutMs;
          }
          continue;
        }
        setStatus("starting");
        if (!typed && Date.now() - lastOutputAt > 700) {
          typed = true;
          write("/voice call");
        } else if (typed && !entered && box === "/voice call") {
          entered = true;
          write("\r");
        }
      }
      if (live.started) callStarted();
      // On the call: Claude Code's status line says when it can hear you.
      if (live.started && !live.ended) setStatus("connecting");
      let barGoneSince: number | undefined;
      while (!live.ended && !live.exited) {
        await wait(200);
        const text = screenText(screen);
        if (/Do you want to/i.test(text)) setStatus("asking");
        else if (live.working) setStatus("working");
        else if (/Call\s*·\s*listening/i.test(text)) setStatus("listening");
        // After a hang-up, Claude Code's call bar going away is the call being over too.
        if (!hangUpAsked || /to hang up/i.test(text)) barGoneSince = undefined;
        else if ((barGoneSince ??= Date.now()) < Date.now() - 1500) live.ended = {};
      }
      // Over. Claude may still be doing what the call asked; let it finish before putting it away.
      while (live.working && !live.exited) {
        setStatus("finishing");
        await wait(250);
      }
      setStatus(
        "ended",
        live.ended?.message ?? (live.exited && !hangUpAsked ? "Claude Code closed." : undefined),
      );
    } finally {
      input.signal?.removeEventListener("abort", onAbort);
      stopFollowing();
      stopData();
      if (!live.exited) {
        terminal.kill("SIGTERM");
        await Promise.race([exitedNow, wait(3000)]);
        if (!live.exited) terminal.kill("SIGKILL");
      }
      screen.dispose();
      calls.delete(input.threadId);
    }
  };
  (call as { done: Promise<void> }).done = run().catch((error: unknown) => {
    calls.delete(input.threadId);
    throw error;
  });
  return call;
}
