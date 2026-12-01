// FILE: useBotPresence.ts
// Purpose: A DJL Bot's presence, read from its most recent chat (spec D3).
// Layer: Web hook

import type { Bot } from "@djl/contracts";
import { useMemo } from "react";

import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";
import type { SidebarThreadSummary } from "~/types";

import { pickLatestBotThreadOf } from "./botLogic";
import { type BotPresence, deriveBotPresence } from "./botPresence";

/** The bot's most recent chat, or null when it has none. */
export function latestBotThreadSummary(
  threads: readonly SidebarThreadSummary[],
  bot: Pick<Bot, "projectId">,
): SidebarThreadSummary | null {
  return pickLatestBotThreadOf(threads, bot.projectId);
}

/**
 * Selects only the presence string, so a big host (the chat view) re-renders when the bot's
 * presence changes, not whenever any chat in the sidebar does.
 */
export function useBotPresence(bot: Pick<Bot, "projectId"> | null): BotPresence {
  const projectId = bot?.projectId ?? null;
  const selectPresence = useMemo(() => {
    const selectThreads = createSidebarThreadSummariesSelector();
    // Store updates that leave the chat summaries alone reuse the last answer without a scan.
    let lastThreads: readonly SidebarThreadSummary[] | null = null;
    let lastPresence: BotPresence = "idle";
    return (state: Parameters<typeof selectThreads>[0]): BotPresence => {
      const threads = selectThreads(state);
      if (threads !== lastThreads) {
        lastThreads = threads;
        lastPresence = deriveBotPresence(
          projectId ? latestBotThreadSummary(threads, { projectId }) : null,
        );
      }
      return lastPresence;
    };
  }, [projectId]);
  return useStore(selectPresence);
}
