import { appendFileSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import { AgentDesktopTrace } from "./agentDesktopTrace.ts";

const line = (writer: number, entry: Record<string, unknown>) =>
  `${JSON.stringify({ ...entry, writer_pid: writer, ts_ms: 1 })}\n`;
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

describe("agent-desktop progress trace", () => {
  const traces: AgentDesktopTrace[] = [];
  const open = (file: string) => {
    const trace = new AgentDesktopTrace(file, 5);
    traces.push(trace);
    return trace;
  };
  afterEach(() => {
    for (const trace of traces.splice(0)) trace.close();
  });

  it("reports the next batch's commands as they start, land and end", async () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "djl-trace-")), "progress.jsonl");
    writeFileSync(file, line(1, { event: "command.start", command: "batch" }));
    const trace = open(file);
    const steps: string[] = [];
    const unfollow = trace.follow((index, event, ok) =>
      steps.push(`${index}:${event}${ok === undefined ? "" : `:${ok}`}`),
    );
    appendFileSync(
      file,
      [
        line(7, { event: "command.start", command: "snapshot" }),
        line(9, { event: "command.start", command: "batch" }),
        line(9, { event: "command.start", command: "click" }),
        line(9, { event: "ref.resolve.start", ref: "@s1:e1" }),
        line(7, { event: "command.end", command: "snapshot", ok: true }),
        line(9, { event: "action.dispatch.start", action: "click" }),
        line(9, { event: "command.end", command: "click", ok: true }),
        line(9, { event: "command.start", command: "type" }),
      ].join(""),
    );
    await settle();
    appendFileSync(
      file,
      line(9, { event: "command.end", command: "type", ok: false }) +
        line(9, { event: "command.end", command: "batch", ok: false }) +
        line(9, { event: "command.start", command: "click" }),
    );
    await settle();
    unfollow();
    // Lines from before following and from other commands are not this batch's.
    expect(steps).toEqual(["0:start", "0:dispatch", "0:end:true", "1:start", "1:end:false"]);
  });

  it("keeps the file small: emptied once no batch is followed", async () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "djl-trace-")), "progress.jsonl");
    writeFileSync(file, "");
    const trace = open(file);
    const unfollow = trace.follow(() => undefined);
    appendFileSync(file, line(3, { event: "command.start", command: "batch" }));
    await settle();
    unfollow();
    expect(readFileSync(file, "utf8")).toBe("");
    // Later lines are read from the start again.
    const steps: number[] = [];
    const again = trace.follow((index) => steps.push(index));
    appendFileSync(
      file,
      line(4, { event: "command.start", command: "batch" }) +
        line(4, { event: "command.start", command: "press" }),
    );
    await settle();
    again();
    expect(steps).toEqual([0]);
  });

  it("is quiet when the engine writes no trace", async () => {
    const trace = open(path.join(tmpdir(), "djl-trace-missing", "progress.jsonl"));
    const steps: number[] = [];
    const unfollow = trace.follow((index) => steps.push(index));
    await settle();
    unfollow();
    expect(steps).toEqual([]);
  });

  it("empties the file between batches, whether or not anyone follows them", () => {
    const file = path.join(mkdtempSync(path.join(tmpdir(), "djl-trace-")), "progress.jsonl");
    writeFileSync(file, line(5, { event: "command.start", command: "snapshot" }));
    const trace = open(file);
    trace.clear();
    expect(readFileSync(file, "utf8")).toBe("");
    // A followed batch keeps its lines until it is done.
    const unfollow = trace.follow(() => undefined);
    appendFileSync(file, line(6, { event: "command.start", command: "batch" }));
    trace.clear();
    expect(readFileSync(file, "utf8")).not.toBe("");
    unfollow();
  });
});
