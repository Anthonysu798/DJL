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
