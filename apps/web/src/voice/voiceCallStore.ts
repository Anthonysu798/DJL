// FILE: voiceCallStore.ts
// Purpose: Whether a voice call is open, how it shows, and what was said. Anything can start one
// (the composer, Settings, the floating widget, the desktop menu); the call itself lives once at
// the app's root and publishes its phase here so the composer and the call bar can show it.

import type { ClaudeCallStatus } from "@djl/contracts";
import { create } from "zustand";

import type { VoiceCallPhase } from "./useVoiceCall";

/**
 * full: the call screen with the orb. bar: the small "Listening to you" bar. chat: started from
 * a chat's composer, so the words show in that chat and the bar only shows elsewhere.
 */
export type VoiceCallMode = "full" | "bar" | "chat";

export interface VoiceCallLine {
  readonly id: string;
  /** "claude": Claude itself, on a call made with Claude Code's own voice. */
  readonly who: "you" | "djl" | "claude";
  /** Claude's written reply during a call with Claude, rather than something said aloud. */
  readonly written?: boolean;
  readonly text: string;
  readonly createdAt: string;
}

/** A call with Claude itself (Claude Code's `/voice call`), which runs in one chat. */
export interface ClaudeCallState {
  readonly threadId: string;
  readonly status: ClaudeCallStatus;
  readonly muted: boolean;
  /** Claude Code's own terminal is showing, for what only its screen can answer. */
  readonly terminalOpen: boolean;
}

/** Most lines one chat keeps from its calls; the oldest go first. */
export const MAX_CALL_LINES = 200;

interface VoiceCallStore {
  readonly open: boolean;
  /** Bumped on every start, so a new call never reuses the last one's state. */
  readonly session: number;
  readonly mode: VoiceCallMode;
  /** The chat a call from the composer belongs to; its words show there. */
  readonly threadId: string | null;
  readonly phase: VoiceCallPhase;
  readonly muted: boolean;
  /** What was said on calls, per chat, for this run of the app. */
  readonly linesByThread: Readonly<Record<string, readonly VoiceCallLine[]>>;
  readonly claudeCall: ClaudeCallState | null;
  setClaudeCall: (update: Partial<ClaudeCallState> | null) => void;
  startCall: (options?: { readonly mode?: VoiceCallMode; readonly threadId?: string }) => void;
  closeCall: () => void;
  setMode: (mode: VoiceCallMode) => void;
  setLive: (live: { readonly phase: VoiceCallPhase; readonly muted: boolean }) => void;
  addLines: (threadId: string, lines: readonly VoiceCallLine[]) => void;
}

export const useVoiceCallStore = create<VoiceCallStore>((set) => ({
  open: false,
  session: 0,
  mode: "full",
  threadId: null,
  phase: "connecting",
  muted: false,
  linesByThread: {},
  claudeCall: null,
  setClaudeCall: (update) =>
    set((state) => ({
      claudeCall:
        update === null
          ? null
          : state.claudeCall
            ? { ...state.claudeCall, ...update }
            : update.threadId
              ? {
                  threadId: update.threadId,
                  status: update.status ?? "starting",
                  muted: update.muted ?? false,
                  terminalOpen: update.terminalOpen ?? false,
                }
              : null,
    })),
  startCall: (options) =>
    set((state) => {
      if (state.open) return state;
      const threadId = options?.threadId ?? null;
      return {
        open: true,
        session: state.session + 1,
        mode: threadId ? "chat" : (options?.mode ?? "full"),
        threadId,
        phase: "connecting",
        muted: false,
      };
    }),
  closeCall: () => set({ open: false }),
  setMode: (mode) => set({ mode }),
  setLive: (live) => set(live),
  addLines: (threadId, lines) =>
    set((state) => ({
      linesByThread: {
        ...state.linesByThread,
        [threadId]: [...(state.linesByThread[threadId] ?? []), ...lines].slice(-MAX_CALL_LINES),
      },
    })),
}));

/** The lines a turn adds: what you said (if anything was heard) and DJL's answer. */
export function linesFromTurn(
  turn: { readonly heard: string; readonly reply: string },
  now: Date,
  makeId: () => string,
): VoiceCallLine[] {
  const createdAt = now.toISOString();
  const lines: VoiceCallLine[] = [];
  if (turn.heard.trim())
    lines.push({ id: makeId(), who: "you", text: turn.heard.trim(), createdAt });
  if (turn.reply.trim())
    lines.push({ id: makeId(), who: "djl", text: turn.reply.trim(), createdAt });
  return lines;
}
