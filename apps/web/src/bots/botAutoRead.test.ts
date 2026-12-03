import { describe, expect, it } from "vitest";

import { type AutoReadInput, createAutoReadTracker, nextAutoRead } from "./botAutoRead";

const turn = (state: "running" | "completed" | "interrupted" | "error", id = "turn-1") => ({
  turnId: id,
  state,
  completedAt: state === "running" ? null : "2026-12-01T10:00:05.000Z",
  assistantMessageId: state === "running" ? null : `${id}-answer`,
});

const answer = (id = "turn-1", streaming = false) => ({
  id: `${id}-answer`,
  role: "assistant" as const,
  text: `Answer for ${id}`,
  turnId: id,
  streaming,
});

const input = (overrides: Partial<AutoReadInput>): AutoReadInput => ({
  latestTurn: null,
  settled: false,
  messages: [],
  ...overrides,
});

describe("nextAutoRead", () => {
  it("reads a turn that completes while the chat is open, once", () => {
    const tracker = createAutoReadTracker();
    expect(nextAutoRead(tracker, input({ latestTurn: turn("running") }))).toBeNull();
    // Partial text while the turn runs is never read.
    expect(
      nextAutoRead(
        tracker,
        input({ latestTurn: turn("running"), messages: [answer("turn-1", true)] }),
      ),
    ).toBeNull();
    const done = input({ latestTurn: turn("completed"), settled: true, messages: [answer()] });
    expect(nextAutoRead(tracker, done)).toEqual({
      messageId: "turn-1-answer",
      text: "Answer for turn-1",
    });
    expect(nextAutoRead(tracker, done)).toBeNull();
  });

  it("reads a Claude answer that arrives after the turn already finished", () => {
    // Recorded in the app: the turn completes before its answer, then the answer lands as
    // streaming, which flips the turn back to "running" with completedAt still set.
    const tracker = createAutoReadTracker();
    const completedAt = "2026-12-01T10:00:05.000Z";
    const reopened = { ...turn("running"), completedAt, assistantMessageId: "turn-1-answer" };
    expect(nextAutoRead(tracker, input({ latestTurn: turn("running") }))).toBeNull();
    expect(
      nextAutoRead(tracker, input({ latestTurn: turn("completed"), settled: true })),
    ).toBeNull();
    expect(
      nextAutoRead(
        tracker,
        input({ latestTurn: reopened, settled: true, messages: [answer("turn-1", true)] }),
      ),
    ).toBeNull();
    expect(
      nextAutoRead(
        tracker,
        input({ latestTurn: turn("completed"), settled: true, messages: [answer()] }),
      ),
    ).toEqual({ messageId: "turn-1-answer", text: "Answer for turn-1" });
  });

  it("never reads history: a turn already complete on mount", () => {
    const tracker = createAutoReadTracker();
    expect(
      nextAutoRead(
        tracker,
        input({ latestTurn: turn("completed"), settled: true, messages: [answer()] }),
      ),
    ).toBeNull();
  });

  it("never reads history that loads after mount", () => {
    const tracker = createAutoReadTracker();
    expect(nextAutoRead(tracker, input({}))).toBeNull();
    expect(
      nextAutoRead(
        tracker,
        input({ latestTurn: turn("completed"), settled: true, messages: [answer()] }),
      ),
    ).toBeNull();
  });

  it("does not read an interrupted or failed turn", () => {
    for (const state of ["interrupted", "error"] as const) {
      const tracker = createAutoReadTracker();
      nextAutoRead(tracker, input({ latestTurn: turn("running") }));
      expect(
        nextAutoRead(
          tracker,
          input({ latestTurn: turn(state), settled: true, messages: [answer()] }),
        ),
      ).toBeNull();
    }
  });

  it("waits for the final message when the turn settles before it arrives", () => {
    const tracker = createAutoReadTracker();
    nextAutoRead(tracker, input({ latestTurn: turn("running") }));
    expect(nextAutoRead(tracker, input({ latestTurn: turn("completed"), settled: true }))).toBe(
      null,
    );
    expect(
      nextAutoRead(
        tracker,
        input({ latestTurn: turn("completed"), settled: true, messages: [answer()] }),
      ),
    ).toEqual({ messageId: "turn-1-answer", text: "Answer for turn-1" });
  });

  it("falls back to the turn's last finished assistant message", () => {
    const tracker = createAutoReadTracker();
    nextAutoRead(tracker, input({ latestTurn: turn("running") }));
    const completed = { ...turn("completed"), assistantMessageId: null };
    const messages = [
      { id: "u1", role: "user" as const, text: "Hi", turnId: "turn-1", streaming: false },
      { ...answer(), id: "a1", text: "Thinking out loud" },
      { ...answer(), id: "a2", text: "Final words" },
    ];
    expect(
      nextAutoRead(tracker, input({ latestTurn: completed, settled: true, messages })),
    ).toEqual({ messageId: "a2", text: "Final words" });
  });
});
