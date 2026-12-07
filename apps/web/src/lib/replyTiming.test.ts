import type { RuntimeTurnTiming } from "@djl/contracts";
import { describe, expect, it } from "vitest";
import { createReplyTimingsReader, replyTimingPhases, summarizeStartups } from "./replyTiming";

const cold: RuntimeTurnTiming = {
  provider: "claudeAgent",
  start: "cold",
  acceptedAt: "2026-12-06T10:00:00.000Z",
  sessionMs: 100,
  spawnMs: 300,
  hooksMs: 1300,
  readyMs: 2700,
  sentMs: 2800,
  firstTokenMs: 3100,
  doneMs: 4000,
  hooks: [
    { ms: 1100, source: "plugin", name: "stripe" },
    { ms: 400, source: "settings" },
  ],
};

describe("reply timing", () => {
  it("splits a new CLI's wait into DJL, startup, hooks and model time that add up", () => {
    expect(replyTimingPhases(cold)).toEqual({
      startedMs: 3100,
      doneMs: 4000,
      djlMs: 200,
      startupMs: 1200,
      hooksMs: 1400,
      preparingMs: 0,
      modelMs: 300,
      slowestHook: { ms: 1100, source: "plugin", name: "stripe" },
    });
  });

  it("separates the CLI preparing its first turn, such as waiting for MCP servers, from the model", () => {
    expect(
      replyTimingPhases({
        ...cold,
        preparedMs: 29_300,
        firstTokenMs: 30_100,
        mcpPending: ["firebase"],
      }),
    ).toMatchObject({ djlMs: 200, preparingMs: 26_500, modelMs: 800, startedMs: 30_100 });
  });

  it("counts startup hooks that outlast the CLI's start as hooks, not as preparing", () => {
    // Claude runs its hooks alongside its start and waits for them only before the first turn.
    expect(
      replyTimingPhases({
        ...cold,
        sessionMs: 50,
        spawnMs: 100,
        hooksMs: 500,
        readyMs: 1000,
        sentMs: 1050,
        hooksEndMs: 5900,
        preparedMs: 6000,
        firstTokenMs: 6800,
        hooks: [{ ms: 5400, source: "plugin", name: "stripe" }],
        mcpPending: ["firebase"],
      }),
    ).toEqual({
      startedMs: 6800,
      doneMs: 4000,
      djlMs: 50,
      startupMs: 450,
      hooksMs: 5400,
      preparingMs: 100,
      modelMs: 800,
      slowestHook: { ms: 5400, source: "plugin", name: "stripe" },
    });
  });

  it("counts nothing for a CLI that was ready before the message was sent", () => {
    const warm: RuntimeTurnTiming = {
      ...cold,
      start: "warm",
      sessionMs: 50,
      spawnMs: -9000,
      hooksMs: -8000,
      readyMs: -6000,
      sentMs: 120,
      firstTokenMs: 900,
    };
    expect(replyTimingPhases(warm)).toMatchObject({
      djlMs: 120,
      startupMs: 0,
      hooksMs: 0,
      modelMs: 780,
      slowestHook: undefined,
    });
    // Still starting when the message arrived: only the rest of the wait counts.
    expect(
      replyTimingPhases({ ...warm, hooksMs: -100, readyMs: 1050, sentMs: 1100 }),
    ).toMatchObject({ djlMs: 100, startupMs: 0, hooksMs: 1000 });
  });

  it("times a reply on the running CLI as DJL plus model time", () => {
    const reused: RuntimeTurnTiming = {
      provider: "claudeAgent",
      start: "reused",
      acceptedAt: cold.acceptedAt,
      sentMs: 40,
      doneMs: 2000,
    };
    expect(replyTimingPhases(reused)).toEqual({
      startedMs: undefined,
      doneMs: 2000,
      djlMs: 40,
      startupMs: 0,
      hooksMs: 0,
      preparingMs: 0,
      modelMs: undefined,
      slowestHook: undefined,
    });
  });

  it("reads each turn's timing from its completed activity", () => {
    const map = createReplyTimingsReader()([
      { id: "a1", kind: "turn.completed", turnId: "turn-1", payload: { timing: cold } },
      { id: "a2", kind: "turn.completed", turnId: "turn-2", payload: { state: "completed" } },
      { id: "a3", kind: "turn.completed", turnId: "turn-3", payload: { timing: { start: "x" } } },
      { id: "a4", kind: "tool.started", turnId: "turn-4", payload: { timing: cold } },
    ]);
    expect([...map.keys()]).toEqual(["turn-1"]);
    expect(map.get("turn-1" as never)).toEqual(cold);
  });

  it("keeps the same map while no turn completes, so the transcript does not re-render", () => {
    const read = createReplyTimingsReader();
    const done = { id: "a1", kind: "turn.completed", turnId: "turn-1", payload: { timing: cold } };
    const first = read([done]);
    const tool = { id: "a2", kind: "tool.started", turnId: "turn-2", payload: {} };
    expect(read([done, tool])).toBe(first);
    const next = read([
      done,
      tool,
      { id: "a3", kind: "turn.completed", turnId: "turn-2", payload: { timing: cold } },
    ]);
    expect(next).not.toBe(first);
    expect([...next.keys()]).toEqual(["turn-1", "turn-2"]);
  });

  it("names only a hook the reply waited for, not one that ran in the background", () => {
    const background = {
      ms: 2500,
      source: "plugin" as const,
      name: "security-guidance",
      async: true,
    };
    expect(
      replyTimingPhases({
        ...cold,
        hooks: [background, { ms: 1100, source: "plugin", name: "stripe" }],
      }).slowestHook,
    ).toEqual({ ms: 1100, source: "plugin", name: "stripe" });
    expect(replyTimingPhases({ ...cold, hooks: [background] }).slowestHook).toBeUndefined();
  });

  it("summarizes recent startups and ranks hooks by their average time", () => {
    const summary = summarizeStartups([
      cold,
      {
        ...cold,
        spawnMs: 0,
        readyMs: 2000,
        hooks: [
          { ms: 1500, source: "plugin", name: "stripe" },
          { ms: 1700, source: "plugin", name: "security-guidance", async: true },
          { ms: 50, source: "unknown" },
        ],
      },
      { ...cold, spawnMs: 0, readyMs: 1000, hooks: [] },
    ]);
    expect(summary.count).toBe(3);
    expect(summary.medianStartupMs).toBe(2000);
    // An even count takes the middle two; a hook still running after the CLI was ready counts.
    expect(
      summarizeStartups([cold, { ...cold, spawnMs: 0, readyMs: 1000, hooksEndMs: 3000, hooks: [] }])
        .medianStartupMs,
    ).toBe(2700);
    expect(summary.hooks).toEqual([
      {
        source: "plugin",
        name: "security-guidance",
        background: true,
        runs: 1,
        averageMs: 1700,
        slowestMs: 1700,
      },
      {
        source: "plugin",
        name: "stripe",
        background: false,
        runs: 2,
        averageMs: 1300,
        slowestMs: 1500,
      },
      {
        source: "settings",
        name: undefined,
        background: false,
        runs: 1,
        averageMs: 400,
        slowestMs: 400,
      },
      {
        source: "unknown",
        name: undefined,
        background: false,
        runs: 1,
        averageMs: 50,
        slowestMs: 50,
      },
    ]);
  });
});
