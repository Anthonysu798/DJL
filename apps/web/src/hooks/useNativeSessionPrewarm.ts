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
  /** Whether Claude is installed and signed in; null while its status loads. */
  readonly claudeUsable: boolean | null;
  /** Where Home chats live, for the spare kept for the next one. */
  readonly chatWorkspaceRoot: string | null;
  /** Only the focused pane looks after the spare, so split panes never take it from each other. */
  readonly focused: boolean;
}): void {
  const latest = useRef(input);
  latest.current = input;
  const lastRequest = useRef<string | null>(null);
  // The Home draft last shown: showing one asks the server for the spare again.
  const shownDraft = useRef<ThreadId | null>(null);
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
    input.claudeUsable,
    input.focused,
  ]);
  useEffect(() => {
    const current = latest.current;
    const { threadId, workspace } = current;
    if (!homeDraft || !current.focused) shownDraft.current = null;
    if (!threadId || current.sending) return;
    const claude = current.provider === "claudeAgent";
    // No spare while Claude is signed out, or not chosen for a new Home chat.
    if (current.claudeUsable === false || (homeDraft && current.focused && !claude)) {
      homeChatSpare.drop();
      return;
    }
    // An unfocused split pane, or a draft that was just sent, leaves the spare alone.
    if (homeDraft && (!current.focused || homeChatSpare.isTaken(threadId))) return;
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
      homeChatSpare.warm(request, { resend: shownDraft.current !== threadId });
      shownDraft.current = threadId;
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

  // Away from a Home draft, keep a spare warm for the next one, like the last Home draft.
  const refillKey = JSON.stringify([
    input.threadId,
    input.claudeUsable,
    input.chatWorkspaceRoot,
    input.sending,
    input.focused,
    homeDraft,
  ]);
  useEffect(() => {
    const { chatWorkspaceRoot, claudeUsable, focused, sending } = latest.current;
    if (homeDraft || sending || !focused || !chatWorkspaceRoot || claudeUsable === false) return;
    if (homeChatSpare.isWarm()) return;
    const timer = window.setTimeout(
      () =>
        homeChatSpare.refill((threadId) =>
          chatFolderFor(threadId, chatWorkspaceRoot, new Date(), projectRoots()),
        ),
      SPARE_REFILL_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [refillKey, homeDraft]);
}
