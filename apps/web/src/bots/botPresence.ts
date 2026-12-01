// FILE: botPresence.ts
// Purpose: What a DJL Bot is doing right now, read from its most recent chat (spec D3).
// Layer: Web bots logic

import { canSessionAnswerPendingRequests, hasLiveLatestTurn } from "../session-logic";
import type { SidebarThreadSummary } from "../types";

export type BotPresence = "idle" | "thinking" | "working" | "waiting" | "blocked" | "done";

/**
 * D3, highest priority first: waiting, blocked, working, thinking, done, idle. A pending request on
 * a dead session is not waiting, the same rule the sidebar status pill uses.
 */
export function deriveBotPresence(thread: SidebarThreadSummary | null): BotPresence {
  if (!thread) return "idle";
  const { session, latestTurn } = thread;

  if (
    (thread.hasPendingApprovals || thread.hasPendingUserInput) &&
    canSessionAnswerPendingRequests(session)
  ) {
    return "waiting";
  }

  if (latestTurn?.state === "error") return "blocked";

  const isRunning =
    thread.hasLiveTailWork ||
    (session?.status === "running" &&
      (latestTurn === null || hasLiveLatestTurn(latestTurn, session)));
  if (isRunning) {
    const hasOutput =
      thread.hasLiveTailWork ||
      thread.hasLatestTurnToolActivity === true ||
      (latestTurn?.state === "running" && latestTurn.assistantMessageId !== null);
    return hasOutput ? "working" : "thinking";
  }
  if (session?.status === "connecting") return "thinking";

  if (latestTurn?.state === "completed" && latestTurn.completedAt) {
    const completedAt = Date.parse(latestTurn.completedAt);
    const lastVisitedAt = thread.lastVisitedAt ? Date.parse(thread.lastVisitedAt) : Number.NaN;
    if (Number.isNaN(lastVisitedAt) || lastVisitedAt < completedAt) return "done";
  }

  return "idle";
}

/** A key in the `shell` namespace. */
export function botPresenceLabelKey(presence: BotPresence): string {
  return `bots.presence.${presence}`;
}

const LIVE_PRESENCE: ReadonlySet<BotPresence> = new Set([
  "waiting",
  "blocked",
  "working",
  "thinking",
]);

export interface BotStatus {
  readonly presence: BotPresence;
  /** Busy or stuck right now (not idle or done). */
  readonly live: boolean;
  /** Waiting on the person: an approval or a question. */
  readonly attention: boolean;
  /** A key in the `shell` namespace for the status line. */
  readonly statusKey: string;
}

/** The status line for a bot, read from its most recent chat (or none). */
export function describeBotStatus(thread: SidebarThreadSummary | null): BotStatus {
  const presence = deriveBotPresence(thread);
  const attention = presence === "waiting";
  return {
    presence,
    live: LIVE_PRESENCE.has(presence),
    attention,
    statusKey:
      attention && thread?.hasPendingApprovals
        ? "bots.roster.waitingApproval"
        : thread
          ? botPresenceLabelKey(presence)
          : "bots.roster.noChats",
  };
}

/** The live-status dot: red when stuck, amber when it needs the person, else the bot's color. */
export function botStatusDotColor(presence: BotPresence, botColor: string): string {
  if (presence === "blocked") return "var(--destructive)";
  if (presence === "waiting") return "var(--warning)";
  return botColor;
}
