// FILE: agentDesktopTrace.ts
// Purpose: Live progress of an agent-desktop batch, read from the engine's own trace file while
//          the batch runs. agent-desktop writes one JSON line per step (command start, dispatch,
//          end) with names and values redacted, so the overlay can follow each action as it lands
//          without splitting the batch. The file is emptied after every batch, followed or not.
//          Limit: lines carry no batch id, only the engine process that wrote them, so a follower
//          takes the next batch process that starts. Only one chat acts at a time; if one chat
//          sends two batches at once, their progress (never their actions) can be swapped.
//          Typed text never reaches the file: checked against agent-desktop 1.4.0, a keys-only
//          `press` writes only its command's start and end (no combo, failed or delivered), and
//          the engine redacts values, names and keys. The engine appends (O_APPEND), so emptying
//          the file while an unfollowed command writes leaves no gap or broken line.

import { closeSync, openSync, readSync, statSync, truncateSync } from "node:fs";

import type { BatchStep, EngineTrace } from "./computerUse.ts";

interface Follower {
  readonly onStep: BatchStep;
  /** The engine process running this follower's batch, once its batch started. */
  writer?: number;
  index: number;
  done: boolean;
}

export class AgentDesktopTrace implements EngineTrace {
  private readonly followers: Follower[] = [];
  private offset = 0;
  private partial = "";
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    /** The file agent-desktop appends to (`agent-desktop --trace=<file> mcp`). */
    readonly file: string,
    private readonly pollMs = 20,
  ) {}

  follow(onStep: BatchStep): () => void {
    if (this.followers.length === 0) {
      // Only lines written from now on can belong to this batch.
      this.offset = this.size();
      this.partial = "";
      this.timer = setInterval(() => this.read(), this.pollMs);
      this.timer.unref?.();
    }
    const follower: Follower = { onStep, index: -1, done: false };
    this.followers.push(follower);
    return () => {
      this.read();
      this.followers.splice(this.followers.indexOf(follower), 1);
      if (this.followers.length > 0) return;
      clearInterval(this.timer);
      this.timer = undefined;
      this.clear();
    };
  }

  clear(): void {
    if (this.followers.length > 0) return;
    try {
      truncateSync(this.file, 0);
    } catch {
      // No trace file: nothing to keep small.
    }
    this.offset = 0;
    this.partial = "";
  }

  close(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.followers.length = 0;
  }

  private size(): number {
    try {
      return statSync(this.file).size;
    } catch {
      return 0;
    }
  }

  private read(): void {
    const size = this.size();
    if (size < this.offset) {
      this.offset = 0;
      this.partial = "";
    }
    if (size === this.offset) return;
    let text = "";
    try {
      const fd = openSync(this.file, "r");
      try {
        const buffer = Buffer.alloc(size - this.offset);
        const read = readSync(fd, buffer, 0, buffer.length, this.offset);
        this.offset += read;
        text = buffer.subarray(0, read).toString("utf8");
      } finally {
        closeSync(fd);
      }
    } catch {
      return;
    }
    const lines = (this.partial + text).split("\n");
    this.partial = lines.pop() ?? "";
    for (const line of lines) this.handle(line);
  }

  private handle(line: string): void {
    let entry: Record<string, unknown>;
    try {
      entry = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return;
    }
    const writer = entry.writer_pid;
    if (typeof writer !== "number") return;
    const batch = entry.command === "batch";
    if (batch && entry.event === "command.start") {
      // The next batch process to start is taken to be this follower's (see the limit above).
      const next = this.followers.find((follower) => follower.writer === undefined);
      if (next) next.writer = writer;
      return;
    }
    const follower = this.followers.find((each) => each.writer === writer && !each.done);
    if (!follower) return;
    if (batch) {
      if (entry.event === "command.end") follower.done = true;
      return;
    }
    if (entry.event === "command.start") follower.onStep(++follower.index, "start");
    else if (entry.event === "action.dispatch.start" && follower.index >= 0)
      follower.onStep(follower.index, "dispatch");
    else if (entry.event === "command.end" && follower.index >= 0)
      follower.onStep(follower.index, "end", entry.ok === true);
  }
}
