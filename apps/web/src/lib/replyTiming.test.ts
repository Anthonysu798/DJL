import type { RuntimeTurnTiming } from "@djl/contracts";
import { describe, expect, it } from "vitest";
import { replyTimingPhases, replyTimingsByTurnId, summarizeStartups } from "./replyTiming";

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
        mcpFailed: ["firebase"],
      }),
    ).toMatchObject({ djlMs: 200, preparingMs: 26_500, modelMs: 800, startedMs: 30_100 });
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
    const map = replyTimingsByTurnId([
      { kind: "turn.completed", turnId: "turn-1", payload: { state: "completed", timing: cold } },
      { kind: "turn.completed", turnId: "turn-2", payload: { state: "completed" } },
      { kind: "turn.completed", turnId: "turn-3", payload: { timing: { start: "nonsense" } } },
      { kind: "tool.started", turnId: "turn-4", payload: { timing: cold } },
    ]);
    expect([...map.keys()]).toEqual(["turn-1"]);
    expect(map.get("turn-1" as never)).toEqual(cold);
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
          { ms: 1700, source: "plugin", name: "security-guidance" },
          { ms: 50, source: "unknown" },
        ],
      },
      { ...cold, spawnMs: 0, readyMs: 1000, hooks: [] },
    ]);
    expect(summary.count).toBe(3);
    expect(summary.medianStartupMs).toBe(2000);
    expect(summary.hooks).toEqual([
      { source: "plugin", name: "security-guidance", runs: 1, averageMs: 1700, slowestMs: 1700 },
      { source: "plugin", name: "stripe", runs: 2, averageMs: 1300, slowestMs: 1500 },
      { source: "settings", runs: 1, averageMs: 400, slowestMs: 400 },
      { source: "unknown", runs: 1, averageMs: 50, slowestMs: 50 },
    ]);
  });
});
