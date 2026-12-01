// FILE: useOpenBotChat.ts
// Purpose: Open a DJL Bot: its latest chat, or a new chat in the bot's project when it has
//          none (or when the caller asks for a fresh one). Resolves to the chat it opened.
// Layer: Web hook

import type { Bot, ThreadId } from "@djl/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";

import { botPermissionToRuntimeMode, pickLatestBotThread } from "~/bots/botLogic";
import { useComposerDraftStore } from "~/composerDraftStore";
import { ensureNativeApi } from "~/nativeApi";
import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";

import { useHandleNewThread } from "./useHandleNewThread";

export function useOpenBotChat(): (
  bot: Bot,
  options?: { fresh?: boolean },
) => Promise<ThreadId | null> {
  const navigate = useNavigate();
  const { handleNewThread } = useHandleNewThread();
  const selectThreads = useMemo(() => createSidebarThreadSummariesSelector(), []);
  const threads = useStore(selectThreads);

  return useCallback(
    async (bot, options) => {
      const latest = options?.fresh ? null : pickLatestBotThread(threads, bot.projectId);
      if (latest) {
        await navigate({ to: "/$threadId", params: { threadId: latest } });
        return latest;
      }
      // A just-created bot's project can reach this window after the bot does; without it the
      // new chat would open as a plain folder chat. Ask the server for the projects first.
      if (!useStore.getState().projects.some((project) => project.id === bot.projectId)) {
        const snapshot = await ensureNativeApi().orchestration.getShellSnapshot();
        useStore.getState().syncServerShellSnapshot(snapshot);
      }
      const draftsBefore = useComposerDraftStore.getState().draftThreadsByThreadId;
      const threadId = await handleNewThread(
        bot.projectId,
        options?.fresh ? { fresh: true } : undefined,
      );
      if (!threadId) return threadId;
      const drafts = useComposerDraftStore.getState();
      // A new draft copies the last AI the person used; a bot chat starts on the bot's AI.
      drafts.setModelSelection(threadId, bot.modelSelection);
      // A new chat starts in the bot's mode. A draft the person already had keeps theirs.
      if (!draftsBefore[threadId]) {
        const runtimeMode = botPermissionToRuntimeMode(bot.permission);
        drafts.setRuntimeMode(threadId, runtimeMode);
        drafts.setDraftThreadContext(threadId, { runtimeMode });
      }
      return threadId;
    },
    [handleNewThread, navigate, threads],
  );
}
