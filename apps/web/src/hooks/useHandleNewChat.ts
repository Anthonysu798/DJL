import type { ThreadId } from "@djl/contracts";
import { useCallback } from "react";

import { useComposerDraftStore } from "../composerDraftStore";
import { ensureHomeChatProject } from "../lib/chatProjects";
import { holdsDraftContent } from "../lib/nativeSessionPrewarm";
import { startContainerChat, type StartContainerChatResult } from "../lib/startContainerChat";
import { useStore } from "../store";
import { useWorkspaceStore } from "../workspaceStore";
import { homeChatSpare } from "./useNativeSessionPrewarm";
import { useHandleNewThread } from "./useHandleNewThread";
import { translateRendererCopy } from "../i18n";

// A fresh chat takes the spare's id, so it starts on the Claude CLI kept warm for it. A spare
// whose draft already holds a message, attachments or terminal context stays with that draft.
const spareDraftId = (): ThreadId | undefined => {
  const threadId = homeChatSpare.threadId();
  if (!threadId || useStore.getState().threadShellById?.[threadId]) return undefined;
  return holdsDraftContent(useComposerDraftStore.getState().draftsByThreadId[threadId])
    ? undefined
    : threadId;
};

export function useHandleNewChat() {
  const homeDir = useWorkspaceStore((state) => state.homeDir);
  const chatWorkspaceRoot = useWorkspaceStore((state) => state.chatWorkspaceRoot);
  const { handleNewThread } = useHandleNewThread();

  const handleNewChat = useCallback(
    async (options?: {
      fresh?: boolean;
      startupDraftId?: ThreadId;
      shouldNavigate?: () => boolean;
    }): Promise<StartContainerChatResult> => {
      if (!homeDir) {
        return {
          ok: false,
          error: {
            summary: translateRendererCopy(
              "common:hardening.homeUnavailable",
              "Home folder is not available yet.",
            ),
            detail: null,
          },
        };
      }

      return startContainerChat({
        ensureProjectId: () => ensureHomeChatProject({ homeDir, chatWorkspaceRoot }),
        handleNewThread,
        fresh: options?.fresh,
        startupDraftId: options?.startupDraftId ?? (options?.fresh ? spareDraftId() : undefined),
        shouldNavigate: options?.shouldNavigate,
        errorLabel: translateRendererCopy(
          "common:hardening.newChatFailed",
          "Unable to prepare a new chat.",
        ),
      });
    },
    [chatWorkspaceRoot, handleNewThread, homeDir],
  );

  return { handleNewChat };
}
