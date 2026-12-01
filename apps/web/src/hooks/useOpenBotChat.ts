// FILE: useOpenBotChat.ts
// Purpose: Open a DJL Bot: its latest chat, or a new chat in the bot's project when it has
//          none (or when the caller asks for a fresh one).
// Layer: Web hook

import type { Bot } from "@djl/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";

import { pickLatestBotThread } from "~/bots/botLogic";
import { useComposerDraftStore } from "~/composerDraftStore";
import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";

import { useHandleNewThread } from "./useHandleNewThread";

export function useOpenBotChat(): (bot: Bot, options?: { fresh?: boolean }) => Promise<void> {
  const navigate = useNavigate();
  const { handleNewThread } = useHandleNewThread();
  const selectThreads = useMemo(() => createSidebarThreadSummariesSelector(), []);
  const threads = useStore(selectThreads);

  return useCallback(
    async (bot, options) => {
      const latest = options?.fresh ? null : pickLatestBotThread(threads, bot.projectId);
      if (latest) {
        await navigate({ to: "/$threadId", params: { threadId: latest } });
        return;
      }
      const threadId = await handleNewThread(
        bot.projectId,
        options?.fresh ? { fresh: true } : undefined,
      );
      // A new draft copies the last AI the person used; a bot chat starts on the bot's AI.
      if (threadId)
        useComposerDraftStore.getState().setModelSelection(threadId, bot.modelSelection);
    },
    [handleNewThread, navigate, threads],
  );
}
