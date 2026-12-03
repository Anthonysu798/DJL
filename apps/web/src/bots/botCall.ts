// FILE: botCall.ts
// Purpose: The voice call loop with a DJL Bot (spec D17): listen until the person stops talking,
//          send what they said, wait for the bot, speak its answer, listen again. Approvals pause
//          the loop; End is final.
// Layer: Web bots logic

import { type AutoReadInput, type AutoReadTracker, nextAutoRead } from "./botAutoRead";

export type BotCallPhase = "listening" | "sending" | "waiting" | "speaking" | "paused" | "ended";
export type BotCallError = "transcription" | "send" | "microphone" | "noise";

export interface BotCallState {
  readonly phase: BotCallPhase;
  readonly muted: boolean;
  /** What the person said last (the transcription). */
  readonly heard: string;
  /** What the bot said last. */
  readonly spoken: string;
  readonly error: BotCallError | null;
  /** After a failure the loop rests a moment before it listens again. */
  readonly cooling: boolean;
  /** Transcriptions in a row that heard nothing; noise, not speech. */
  readonly emptyStreak: number;
}

/** This many empty transcriptions in a row rest the loop, so a noisy room can't spin it. */
export const CALL_EMPTY_TRANSCRIPTIONS_BEFORE_REST = 3;

export type BotCallEvent =
  | { readonly type: "heardSilence" }
  | { readonly type: "transcribed"; readonly text: string }
  | { readonly type: "sent" }
  | { readonly type: "answer"; readonly text: string }
  | { readonly type: "spoken" }
  | { readonly type: "approvalPending" }
  | { readonly type: "approvalCleared" }
  | { readonly type: "mute" }
  | { readonly type: "end" }
  | { readonly type: "failed"; readonly error: "transcription" | "send" }
  | { readonly type: "micFailed" }
  | { readonly type: "retry" };

export function initialBotCallState(): BotCallState {
  return {
    phase: "listening",
    muted: false,
    heard: "",
    spoken: "",
    error: null,
    cooling: false,
    emptyStreak: 0,
  };
}

export function botCallReducer(state: BotCallState, event: BotCallEvent): BotCallState {
  if (state.phase === "ended") return state;
  const { phase } = state;
  switch (event.type) {
    case "end":
      return { ...state, phase: "ended" };
    case "mute":
      return {
        ...state,
        muted: !state.muted,
        error: state.muted && state.error === "microphone" ? null : state.error,
      };
    case "micFailed":
      return { ...state, muted: true, error: "microphone" };
    case "approvalPending":
      return phase === "paused" ? state : { ...state, phase: "paused" };
    case "approvalCleared":
      return phase === "paused" ? { ...state, phase: "listening" } : state;
    case "heardSilence":
      return phase === "listening" ? { ...state, phase: "sending", heard: "", error: null } : state;
    case "transcribed": {
      if (phase !== "sending") return state;
      const text = event.text.trim();
      if (text) return { ...state, heard: text, emptyStreak: 0 };
      const emptyStreak = state.emptyStreak + 1;
      return emptyStreak >= CALL_EMPTY_TRANSCRIPTIONS_BEFORE_REST
        ? { ...state, phase: "listening", error: "noise", cooling: true, emptyStreak: 0 }
        : { ...state, phase: "listening", emptyStreak };
    }
    case "sent":
      return phase === "sending" ? { ...state, phase: "waiting" } : state;
    case "failed":
      return phase === "sending"
        ? { ...state, phase: "listening", error: event.error, cooling: true }
        : state;
    case "retry":
      return state.cooling ? { ...state, cooling: false } : state;
    case "answer": {
      const text = event.text.trim();
      // An empty answer is a turn that ended without a reply.
      if (!text) return phase === "waiting" ? { ...state, phase: "listening" } : state;
      return phase === "listening" || phase === "sending" || phase === "waiting"
        ? { ...state, phase: "speaking", spoken: text, error: null }
        : state;
    }
    case "spoken":
      return phase === "speaking" ? { ...state, phase: "listening" } : state;
  }
}

/** Whether the microphone should be recording now. */
export function isBotCallRecording(state: BotCallState): boolean {
  return state.phase === "listening" && !state.muted && !state.cooling;
}

// Recorder levels are RMS × 3.2, clamped to 1. Room noise with noise suppression sits well under
// this; speech sits well over it.
export const CALL_SILENCE_LEVEL = 0.05;
export const CALL_SILENCE_MS = 1_200;
export const CALL_MAX_UTTERANCE_MS = 60_000;
/** Loud time an utterance needs before it counts as speech; a cough or a door is shorter. */
export const CALL_SPEECH_MIN_MS = 250;
// One sample never counts for more than this, so a late sample can't stand for a long gap.
const MAX_SAMPLE_MS = 200;

export interface Utterance {
  readonly startedAt: number;
  lastSampleAt: number;
  loudMs: number;
  lastLoudAt: number | null;
}

export function createUtterance(now: number): Utterance {
  return { startedAt: now, lastSampleAt: now, loudMs: 0, lastLoudAt: null };
}

/**
 * One level sample. `done` once the person spoke (250 ms of loud samples) and then stayed quiet
 * for 1.2 s, or talked for 60 s; `restart` at 60 s without speech, so silence and short noises
 * never cost a transcription.
 */
export function stepUtterance(
  utterance: Utterance,
  level: number,
  now: number,
): "listen" | "done" | "restart" {
  const sampleMs = Math.min(MAX_SAMPLE_MS, Math.max(0, now - utterance.lastSampleAt));
  utterance.lastSampleAt = now;
  if (level >= CALL_SILENCE_LEVEL) {
    utterance.loudMs += sampleMs;
    utterance.lastLoudAt = now;
  }
  const spoke = utterance.loudMs >= CALL_SPEECH_MIN_MS;
  if (spoke && utterance.lastLoudAt !== null && now - utterance.lastLoudAt >= CALL_SILENCE_MS) {
    return "done";
  }
  if (now - utterance.startedAt >= CALL_MAX_UTTERANCE_MS) return spoke ? "done" : "restart";
  return "listen";
}

/** A call never sends while the chat waits for an answer: the send would answer the question. */
export function isBotCallSendAllowed(pending: {
  readonly pendingApprovals: number;
  readonly pendingUserInputs: number;
}): boolean {
  return pending.pendingApprovals === 0 && pending.pendingUserInputs === 0;
}

/**
 * The bot's answer to speak, with auto-read's rules (a turn seen running, its final text, once).
 * Empty text means the turn ended without a reply (failed or interrupted).
 */
export function nextCallAnswer(tracker: AutoReadTracker, input: AutoReadInput): string | null {
  const doneBefore = tracker.doneTurnIds.size;
  const next = nextAutoRead(tracker, input);
  if (next) return next.text;
  return tracker.doneTurnIds.size > doneBefore ? "" : null;
}
