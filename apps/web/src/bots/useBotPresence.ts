// FILE: useBotPresence.ts
// Purpose: A DJL Bot's presence, read from its most recent chat (spec D3).
// Layer: Web hook

import type { Bot } from "@djl/contracts";
import { useMemo } from "react";

import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";
import type { SidebarThreadSummary } from "~/types";

import { pickLatestBotThread } from "./botLogic";
import { type BotPresence, deriveBotPresence } from "./botPresence";

/** The bot's most recent chat, or null when it has none. */
export function latestBotThreadSummary(
  threads: readonly SidebarThreadSummary[],
  bot: Pick<Bot, "projectId">,
): SidebarThreadSummary | null {
  const latestId = pickLatestBotThread(threads, bot.projectId);
  return latestId ? (threads.find((thread) => thread.id === latestId) ?? null) : null;
}

/**
 * Selects only the presence string, so a big host (the chat view) re-renders when the bot's
 * presence changes, not whenever any chat in the sidebar does.
 */
export function useBotPresence(bot: Pick<Bot, "projectId"> | null): BotPresence {
  const selectThreads = useMemo(() => createSidebarThreadSummariesSelector(), []);
  return useStore((state) =>
    deriveBotPresence(bot ? latestBotThreadSummary(selectThreads(state), bot) : null),
  );
}
