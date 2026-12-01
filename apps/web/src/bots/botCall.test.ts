import { describe, expect, it } from "vitest";

import { createAutoReadTracker } from "./botAutoRead";
import {
  type BotCallEvent,
  type BotCallState,
  CALL_MAX_UTTERANCE_MS,
  CALL_SILENCE_LEVEL,
  CALL_SILENCE_MS,
  botCallReducer,
  createUtterance,
  initialBotCallState,
  isBotCallRecording,
  nextCallAnswer,
  stepUtterance,
} from "./botCall";

const run = (events: readonly BotCallEvent[], from: BotCallState = initialBotCallState()) =>
  events.reduce(botCallReducer, from);

describe("botCallReducer", () => {
  it("loops listening → sending → waiting → speaking → listening", () => {
    let state = initialBotCallState();
    expect(state.phase).toBe("listening");
    state = botCallReducer(state, { type: "heardSilence" });
    expect(state.phase).toBe("sending");
    state = botCallReducer(state, { type: "transcribed", text: "What's on today?" });
    expect(state).toMatchObject({ phase: "sending", heard: "What's on today?" });
    state = botCallReducer(state, { type: "sent" });
    expect(state.phase).toBe("waiting");
    state = botCallReducer(state, { type: "answer", text: "Two meetings." });
    expect(state).toMatchObject({ phase: "speaking", spoken: "Two meetings." });
    state = botCallReducer(state, { type: "spoken" });
    expect(state.phase).toBe("listening");
  });

  it("goes back to listening on an empty transcription, without sending", () => {
    const state = run([{ type: "heardSilence" }, { type: "transcribed", text: "  " }]);
    expect(state.phase).toBe("listening");
    expect(botCallReducer(state, { type: "sent" }).phase).toBe("listening");
  });

  it("approvalPending pauses and approvalCleared resumes listening", () => {
    for (const before of [
      [],
      [{ type: "heardSilence" }],
      [{ type: "heardSilence" }, { type: "transcribed", text: "hi" }, { type: "sent" }],
      [
        { type: "heardSilence" },
        { type: "transcribed", text: "hi" },
        { type: "sent" },
        { type: "answer", text: "Hello" },
      ],
    ] satisfies BotCallEvent[][]) {
      const paused = run([...before, { type: "approvalPending" }]);
      expect(paused.phase).toBe("paused");
      expect(isBotCallRecording(paused)).toBe(false);
      // A send that finishes while paused does not leave the pause.
      expect(botCallReducer(paused, { type: "sent" }).phase).toBe("paused");
      expect(botCallReducer(paused, { type: "approvalCleared" }).phase).toBe("listening");
    }
    // Cleared without a pause changes nothing.
    expect(run([{ type: "heardSilence" }, { type: "approvalCleared" }]).phase).toBe("sending");
  });

  it("an answer that lands while listening (after a pause) is spoken", () => {
    const state = run([
      { type: "approvalPending" },
      { type: "approvalCleared" },
      { type: "answer", text: "Done, I sent it." },
    ]);
    expect(state).toMatchObject({ phase: "speaking", spoken: "Done, I sent it." });
  });

  it("a turn that ends without a reply goes back to listening", () => {
    const waiting = run([
      { type: "heardSilence" },
      { type: "transcribed", text: "hi" },
      { type: "sent" },
    ]);
    expect(botCallReducer(waiting, { type: "answer", text: "" }).phase).toBe("listening");
  });

  it("mute stops recording until unmuted", () => {
    const muted = botCallReducer(initialBotCallState(), { type: "mute" });
    expect(muted).toMatchObject({ phase: "listening", muted: true });
    expect(isBotCallRecording(muted)).toBe(false);
    const unmuted = botCallReducer(muted, { type: "mute" });
    expect(unmuted.muted).toBe(false);
    expect(isBotCallRecording(unmuted)).toBe(true);
  });

  it("a failure shows an error, waits, then listens again", () => {
    const failed = run([{ type: "heardSilence" }, { type: "failed", error: "transcription" }]);
    expect(failed).toMatchObject({ phase: "listening", error: "transcription", cooling: true });
    expect(isBotCallRecording(failed)).toBe(false);
    const retried = botCallReducer(failed, { type: "retry" });
    expect(isBotCallRecording(retried)).toBe(true);
    expect(botCallReducer(retried, { type: "heardSilence" }).error).toBeNull();
  });

  it("a microphone failure mutes, so it never retries on its own", () => {
    const state = botCallReducer(initialBotCallState(), { type: "micFailed" });
    expect(state).toMatchObject({ muted: true, error: "microphone" });
    expect(isBotCallRecording(state)).toBe(false);
    expect(botCallReducer(state, { type: "mute" })).toMatchObject({ muted: false, error: null });
  });

  it("end is final", () => {
    const ended = run([{ type: "heardSilence" }, { type: "end" }]);
    expect(ended.phase).toBe("ended");
    for (const event of [
      { type: "transcribed", text: "hi" },
      { type: "sent" },
      { type: "answer", text: "Hi" },
      { type: "spoken" },
      { type: "approvalPending" },
      { type: "approvalCleared" },
      { type: "mute" },
    ] satisfies BotCallEvent[]) {
      expect(botCallReducer(ended, event)).toBe(ended);
    }
  });
});

describe("stepUtterance", () => {
  const loud = CALL_SILENCE_LEVEL * 2;
  const quiet = CALL_SILENCE_LEVEL / 2;

  it("ends after speech followed by 1.2 s of quiet", () => {
    const utterance = createUtterance(0);
    expect(stepUtterance(utterance, loud, 100)).toBe("listen");
    expect(stepUtterance(utterance, quiet, 100 + CALL_SILENCE_MS - 1)).toBe("listen");
    expect(stepUtterance(utterance, quiet, 100 + CALL_SILENCE_MS)).toBe("done");
  });

  it("never ends on quiet alone, and starts over at 60 s with nothing heard", () => {
    const utterance = createUtterance(0);
    expect(stepUtterance(utterance, quiet, 5_000)).toBe("listen");
    expect(stepUtterance(utterance, quiet, CALL_MAX_UTTERANCE_MS)).toBe("restart");
  });

  it("stops at 60 s of talking", () => {
    const utterance = createUtterance(0);
    expect(stepUtterance(utterance, loud, CALL_MAX_UTTERANCE_MS - 1)).toBe("listen");
    expect(stepUtterance(utterance, loud, CALL_MAX_UTTERANCE_MS)).toBe("done");
  });
});

describe("nextCallAnswer", () => {
  const running = {
    latestTurn: {
      turnId: "t1",
      state: "running" as const,
      completedAt: null,
      assistantMessageId: null,
    },
    settled: false,
    messages: [],
  };

  it("returns the final answer of a turn seen running", () => {
    const tracker = createAutoReadTracker();
    expect(nextCallAnswer(tracker, running)).toBeNull();
    const answer = nextCallAnswer(tracker, {
      latestTurn: {
        turnId: "t1",
        state: "completed",
        completedAt: "2026-12-01T10:00:00.000Z",
        assistantMessageId: "m1",
      },
      settled: true,
      messages: [{ id: "m1", role: "assistant", text: "Hi there", turnId: "t1", streaming: false }],
    });
    expect(answer).toBe("Hi there");
  });

  it("returns empty text once when the turn fails", () => {
    const tracker = createAutoReadTracker();
    nextCallAnswer(tracker, running);
    const failed = {
      latestTurn: {
        turnId: "t1",
        state: "error" as const,
        completedAt: "2026-12-01T10:00:00.000Z",
        assistantMessageId: null,
      },
      settled: true,
      messages: [],
    };
    expect(nextCallAnswer(tracker, failed)).toBe("");
    expect(nextCallAnswer(tracker, failed)).toBeNull();
  });
});
