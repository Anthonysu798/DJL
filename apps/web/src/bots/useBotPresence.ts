// FILE: useBotPresence.ts
// Purpose: A DJL Bot's presence, read from its most recent chat (spec D3).
// Layer: Web hook

import type { Bot } from "@djl/contracts";
import { useMemo } from "react";

import { type AppState, useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";
import type { SidebarThreadSummary } from "~/types";

import { pickLatestBotThreadOf } from "./botLogic";
import { type BotPresence, describeBotStatus, deriveBotPresence } from "./botPresence";

/** The bot's most recent chat, or null when it has none. */
export function latestBotThreadSummary(
  threads: readonly SidebarThreadSummary[],
  bot: Pick<Bot, "projectId">,
): SidebarThreadSummary | null {
  return pickLatestBotThreadOf(threads, bot.projectId);
}

/**
 * A store selector for one value read from a bot's most recent chat. Store updates that leave the
 * chat summaries alone reuse the last answer without a scan.
 */
export function createLatestBotThreadSelector<T>(
  projectId: Bot["projectId"] | null,
  derive: (thread: SidebarThreadSummary | null) => T,
): (state: AppState) => T {
  const selectThreads = createSidebarThreadSummariesSelector();
  let lastThreads: readonly SidebarThreadSummary[] | null = null;
  let last = derive(null);
  return (state) => {
    // A pane without a bot has no chat to read: no scan.
    if (!projectId) return last;
    const threads = selectThreads(state);
    if (threads !== lastThreads) {
      lastThreads = threads;
      last = derive(latestBotThreadSummary(threads, { projectId }));
    }
    return last;
  };
}

/**
 * Selects only the presence string, so a big host (the chat view) re-renders when the bot's
 * presence changes, not whenever any chat in the sidebar does.
 */
export function useBotPresence(bot: Pick<Bot, "projectId"> | null): BotPresence {
  const projectId = bot?.projectId ?? null;
  const selectPresence = useMemo(
    () => createLatestBotThreadSelector(projectId, deriveBotPresence),
    [projectId],
  );
  return useStore(selectPresence);
}

/** The roster's status line key for the bot ("No chats yet", "Waiting for approval", …). */
export function useBotStatusKey(bot: Pick<Bot, "projectId"> | null): string {
  const projectId = bot?.projectId ?? null;
  const selectStatusKey = useMemo(
    () => createLatestBotThreadSelector(projectId, (thread) => describeBotStatus(thread).statusKey),
    [projectId],
  );
  return useStore(selectStatusKey);
}
