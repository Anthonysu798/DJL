// FILE: botCall.ts
// Purpose: The voice call loop with a DJL Bot (spec D17): listen until the person stops talking,
//          send what they said, wait for the bot, speak its answer, listen again. Approvals pause
//          the loop; End is final.
// Layer: Web bots logic

import { type AutoReadInput, type AutoReadTracker, nextAutoRead } from "./botAutoRead";

export type BotCallPhase = "listening" | "sending" | "waiting" | "speaking" | "paused" | "ended";
export type BotCallError = "transcription" | "send" | "microphone";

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
}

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
  return { phase: "listening", muted: false, heard: "", spoken: "", error: null, cooling: false };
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
      return text ? { ...state, heard: text } : { ...state, phase: "listening" };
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

export interface Utterance {
  readonly startedAt: number;
  lastLoudAt: number | null;
}

export function createUtterance(now: number): Utterance {
  return { startedAt: now, lastLoudAt: null };
}

/**
 * One level sample. `done` once the person spoke and then stayed quiet for 1.2 s (or talked for
 * 60 s); `restart` at 60 s with nothing heard, so silence never costs a transcription.
 */
export function stepUtterance(
  utterance: Utterance,
  level: number,
  now: number,
): "listen" | "done" | "restart" {
  if (level >= CALL_SILENCE_LEVEL) utterance.lastLoudAt = now;
  const { lastLoudAt } = utterance;
  if (lastLoudAt !== null && now - lastLoudAt >= CALL_SILENCE_MS) return "done";
  if (now - utterance.startedAt >= CALL_MAX_UTTERANCE_MS) {
    return lastLoudAt === null ? "restart" : "done";
  }
  return "listen";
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
