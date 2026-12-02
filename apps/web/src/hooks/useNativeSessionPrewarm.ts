// FILE: useNativeSessionPrewarm.ts
// Purpose: Start a new chat's CLI on a pause in typing, so sending only hands it the message.
// Layer: Web hook

import type {
  ModelSelection,
  ProviderKind,
  ProviderStartOptions,
  RuntimeMode,
  ThreadId,
} from "@djl/contracts";
import { useEffect, useRef } from "react";

import {
  chatFolderPrewarmOf,
  PREWARM_TYPING_PAUSE_MS,
  rememberChatFolderPrewarm,
  resolveSessionPrewarm,
} from "~/lib/nativeSessionPrewarm";
import { readNativeApi } from "~/nativeApi";
import { useStore } from "~/store";

export type SessionPrewarmWorkspace =
  | { readonly kind: "new-chat"; readonly chatWorkspaceRoot: string }
  | { readonly kind: "folder"; readonly cwd: string };

export function useNativeSessionPrewarm(input: {
  readonly threadId: ThreadId | null;
  readonly provider: ProviderKind;
  readonly isFirstMessage: boolean;
  readonly prompt: string;
  readonly workspace: SessionPrewarmWorkspace | null;
  readonly modelSelection: ModelSelection;
  readonly providerOptions: ProviderStartOptions | undefined;
  readonly runtimeMode: RuntimeMode;
  /** No warming while a message is on its way. */
  readonly sending: boolean;
}): void {
  const latest = useRef(input);
  latest.current = input;
  const lastRequest = useRef<string | null>(null);
  // Re-run on any change to what the chat would start with.
  const startKey = JSON.stringify([
    input.threadId,
    input.provider,
    input.isFirstMessage,
    input.prompt,
    input.workspace,
    input.modelSelection,
    input.providerOptions,
    input.runtimeMode,
    input.sending,
  ]);
  useEffect(() => {
    // Warm as soon as the folder is known; a pause in typing settles a short message's folder.
    const warm = (paused: boolean) => {
      const current = latest.current;
      const { threadId, workspace } = current;
      if (!threadId || current.sending) return true;
      const target = resolveSessionPrewarm({
        provider: current.provider,
        isFirstMessage: current.isFirstMessage,
        prompt: current.prompt,
        workspace:
          workspace?.kind === "new-chat"
            ? {
                ...workspace,
                existingWorkspaceRoots: useStore.getState().projects.map((project) => project.cwd),
              }
            : workspace,
        warmed: chatFolderPrewarmOf(threadId),
        paused,
        now: new Date(),
      });
      const api = readNativeApi();
      if (!target || !api) return false;
      const request = {
        threadId,
        provider: current.provider,
        cwd: target.cwd,
        modelSelection: current.modelSelection,
        ...(current.providerOptions ? { providerOptions: current.providerOptions } : {}),
        runtimeMode: current.runtimeMode,
      };
      const requestKey = JSON.stringify(request);
      if (requestKey === lastRequest.current) return true;
      lastRequest.current = requestKey;
      if (target.chatFolder) rememberChatFolderPrewarm(threadId, target.chatFolder);
      // A chat that cannot be warmed simply starts when it is sent.
      void api.provider.prewarmSession(request).catch(() => {
        if (lastRequest.current === requestKey) lastRequest.current = null;
      });
      return true;
    };
    if (warm(false)) return;
    const timer = window.setTimeout(() => warm(true), PREWARM_TYPING_PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [startKey]);
}
