import { describe, expect, it } from "vitest";

import { createAutoReadTracker } from "./botAutoRead";
import type { Utterance } from "./botCall";
import {
  type BotCallEvent,
  type BotCallState,
  CALL_MAX_UTTERANCE_MS,
  CALL_SILENCE_LEVEL,
  CALL_EMPTY_TRANSCRIPTIONS_BEFORE_REST,
  CALL_SILENCE_MS,
  CALL_SPEECH_MIN_MS,
  botCallReducer,
  createUtterance,
  initialBotCallState,
  isBotCallRecording,
  isBotCallSendAllowed,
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

  it("rests after three empty transcriptions in a row", () => {
    const empty: BotCallEvent[] = [{ type: "heardSilence" }, { type: "transcribed", text: "" }];
    const twice = run([...empty, ...empty]);
    expect(twice).toMatchObject({ phase: "listening", cooling: false, error: null });
    const thrice = run(empty, twice);
    expect(CALL_EMPTY_TRANSCRIPTIONS_BEFORE_REST).toBe(3);
    expect(thrice).toMatchObject({ phase: "listening", cooling: true, error: "noise" });
    expect(isBotCallRecording(thrice)).toBe(false);
    // The count starts over after the rest, and after anything actually said.
    const rested = botCallReducer(thrice, { type: "retry" });
    expect(run([...empty, ...empty], rested).cooling).toBe(false);
    const spokeBetween = run([
      ...empty,
      ...empty,
      { type: "heardSilence" },
      { type: "transcribed", text: "hi" },
      { type: "sent" },
      { type: "answer", text: "Hello" },
      { type: "spoken" },
      ...empty,
    ]);
    expect(spokeBetween.cooling).toBe(false);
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
  const POLL = 100;
  /** Samples `level` every 100 ms from `from` up to `to`; returns the last step. */
  const hold = (utterance: Utterance, level: number, from: number, to: number) => {
    let step = "listen";
    for (let now = from; now <= to; now += POLL) step = stepUtterance(utterance, level, now);
    return step;
  };

  it("ends after speech followed by 1.2 s of quiet", () => {
    const utterance = createUtterance(0);
    // Three loud polls (100, 200, 300 ms) make 300 ms of speech.
    const lastLoud = 3 * POLL;
    expect(CALL_SPEECH_MIN_MS).toBeLessThanOrEqual(lastLoud);
    expect(hold(utterance, loud, POLL, lastLoud)).toBe("listen");
    expect(stepUtterance(utterance, quiet, lastLoud + CALL_SILENCE_MS - 1)).toBe("listen");
    expect(stepUtterance(utterance, quiet, lastLoud + CALL_SILENCE_MS)).toBe("done");
  });

  it("a short blip of noise is not speech", () => {
    const utterance = createUtterance(0);
    expect(hold(utterance, loud, POLL, 2 * POLL)).toBe("listen");
    expect(hold(utterance, quiet, 3 * POLL, 10_000)).toBe("listen");
  });

  it("one sample after a long gap counts as one poll, not the whole gap", () => {
    const utterance = createUtterance(0);
    expect(stepUtterance(utterance, loud, 5_000)).toBe("listen");
    expect(stepUtterance(utterance, quiet, 5_000 + CALL_SILENCE_MS)).toBe("listen");
  });

  it("never ends on quiet alone, and starts over at 60 s with nothing heard", () => {
    const utterance = createUtterance(0);
    expect(stepUtterance(utterance, quiet, 5_000)).toBe("listen");
    expect(stepUtterance(utterance, quiet, CALL_MAX_UTTERANCE_MS)).toBe("restart");
  });

  it("stops at 60 s of talking", () => {
    const utterance = createUtterance(0);
    expect(hold(utterance, loud, POLL, CALL_MAX_UTTERANCE_MS - POLL)).toBe("listen");
    expect(stepUtterance(utterance, loud, CALL_MAX_UTTERANCE_MS)).toBe("done");
  });
});

describe("isBotCallSendAllowed", () => {
  it("never sends while the chat has a pending approval or question", () => {
    expect(isBotCallSendAllowed({ pendingApprovals: 0, pendingUserInputs: 0 })).toBe(true);
    expect(isBotCallSendAllowed({ pendingApprovals: 1, pendingUserInputs: 0 })).toBe(false);
    expect(isBotCallSendAllowed({ pendingApprovals: 0, pendingUserInputs: 1 })).toBe(false);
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

  it("waits for an answer that streams in after the turn ended, instead of giving up", () => {
    const tracker = createAutoReadTracker();
    nextCallAnswer(tracker, running);
    const completedAt = "2026-12-01T10:00:00.000Z";
    const streamingAnswer = {
      latestTurn: {
        turnId: "t1",
        state: "running" as const,
        completedAt,
        assistantMessageId: "m1",
      },
      settled: true,
      messages: [
        { id: "m1", role: "assistant" as const, text: "Hi", turnId: "t1", streaming: true },
      ],
    };
    expect(nextCallAnswer(tracker, streamingAnswer)).toBeNull();
    const answer = nextCallAnswer(tracker, {
      latestTurn: { turnId: "t1", state: "completed", completedAt, assistantMessageId: "m1" },
      settled: true,
      messages: [{ id: "m1", role: "assistant", text: "Hi there", turnId: "t1", streaming: false }],
    });
    expect(answer).toBe("Hi there");
  });
});
