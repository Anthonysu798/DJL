// FILE: timelineContext.ts
// Purpose: What the transcript's cards need to know about the chat they sit in: the buddy's
//          color (it inks live orbs) and which turn is running (a card from it is live).
// Layer: Chat transcript UI

import { createContext, useContext } from "react";

export interface BuddyTimelineContextValue {
  /** The chat belongs to a buddy. */
  readonly buddyView: boolean;
  readonly agentColor: string | null;
  readonly activeTurnId: string | null;
  readonly isWorking: boolean;
}

export const BuddyTimelineContext = createContext<BuddyTimelineContextValue>({
  buddyView: false,
  agentColor: null,
  activeTurnId: null,
  isWorking: false,
});

export function useBuddyTimeline(): BuddyTimelineContextValue {
  return useContext(BuddyTimelineContext);
}
