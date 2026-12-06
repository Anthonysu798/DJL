// FILE: useNativeSessionPrewarm.ts
// Purpose: Start a new chat's CLI before its first message is sent, and keep a spare Claude CLI
//          warm for the next Home chat, so sending only hands the CLI the message.
// Layer: Web hook

import type {
  ModelSelection,
  ProviderKind,
  ProviderStartOptions,
  RuntimeMode,
  ThreadId,
} from "@djl/contracts";
import { useEffect, useRef } from "react";

import { newThreadId } from "~/lib/utils";
import {
  chatFolderFor,
  makeHomeChatSpare,
  resolveSessionPrewarm,
  SPARE_REFILL_DELAY_MS,
} from "~/lib/nativeSessionPrewarm";
import { readNativeApi } from "~/nativeApi";
import { useStore } from "~/store";

export const homeChatSpare = makeHomeChatSpare({
  send: async (request) => {
    const api = readNativeApi();
    if (!api) throw new Error("Not connected");
    await api.provider.prewarmSession(request);
  },
  newThreadId,
  storage: typeof window === "undefined" ? null : window.localStorage,
});

export type SessionPrewarmWorkspace =
  | { readonly kind: "new-chat"; readonly chatWorkspaceRoot: string }
  | { readonly kind: "folder"; readonly cwd: string };

const projectRoots = () => useStore.getState().projects.map((project) => project.cwd);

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
  /** Whether the provider is installed and signed in; null while its status loads. */
  readonly providerUsable: boolean | null;
  /** Where Home chats live, for the spare kept for the next one. */
  readonly chatWorkspaceRoot: string | null;
}): void {
  const latest = useRef(input);
  latest.current = input;
  const lastRequest = useRef<string | null>(null);
  const homeDraft = input.workspace?.kind === "new-chat" && input.isFirstMessage;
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
    input.providerUsable,
  ]);
  useEffect(() => {
    const current = latest.current;
    const { threadId, workspace } = current;
    if (!threadId || current.sending) return;
    const claude = current.provider === "claudeAgent";
    // No spare while Claude is signed out, or not chosen for a new Home chat.
    if ((claude && current.providerUsable === false) || (homeDraft && !claude)) {
      homeChatSpare.drop();
      return;
    }
    if (current.providerUsable === false) return;
    const target = resolveSessionPrewarm({
      provider: current.provider,
      isFirstMessage: current.isFirstMessage,
      prompt: current.prompt,
      threadId,
      workspace:
        workspace?.kind === "new-chat"
          ? { ...workspace, existingWorkspaceRoots: projectRoots() }
          : workspace,
      now: new Date(),
    });
    const api = readNativeApi();
    if (!target || !api) return;
    const request = {
      threadId,
      provider: current.provider,
      cwd: target.cwd,
      modelSelection: current.modelSelection,
      ...(current.providerOptions ? { providerOptions: current.providerOptions } : {}),
      runtimeMode: current.runtimeMode,
    };
    // An unsent Home draft is the spare: it warms before anything is typed.
    if (homeDraft) {
      homeChatSpare.hold(threadId);
      homeChatSpare.warm(request);
      return;
    }
    const requestKey = JSON.stringify(request);
    if (requestKey === lastRequest.current) return;
    lastRequest.current = requestKey;
    // A chat that cannot be warmed simply starts when it is sent.
    void api.provider.prewarmSession(request).catch(() => {
      if (lastRequest.current === requestKey) lastRequest.current = null;
    });
  }, [startKey, homeDraft]);

  // Away from a Home draft, keep a spare warm for the next one with the settings in use here.
  const refillKey = JSON.stringify([
    input.threadId,
    input.provider,
    input.providerUsable,
    input.chatWorkspaceRoot,
    input.sending,
    homeDraft,
  ]);
  useEffect(() => {
    const { chatWorkspaceRoot, provider, providerUsable, sending } = latest.current;
    if (homeDraft || sending || !chatWorkspaceRoot || provider !== "claudeAgent") return;
    if (providerUsable === false || homeChatSpare.isWarm()) return;
    const timer = window.setTimeout(() => {
      const current = latest.current;
      if (homeChatSpare.isWarm() || current.provider !== "claudeAgent") return;
      const threadId = homeChatSpare.hold();
      homeChatSpare.warm({
        threadId,
        provider: current.provider,
        cwd: chatFolderFor(threadId, chatWorkspaceRoot, new Date(), projectRoots()),
        modelSelection: current.modelSelection,
        ...(current.providerOptions ? { providerOptions: current.providerOptions } : {}),
        runtimeMode: current.runtimeMode,
      });
    }, SPARE_REFILL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [refillKey, homeDraft]);
}
