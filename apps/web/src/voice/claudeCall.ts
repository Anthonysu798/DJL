// FILE: claudeCall.ts
// Purpose: Calls Claude itself in a chat with Claude Code's own voice (`/voice call`). The server
// runs Claude Code in the chat's session; this follows the call: its state, what was said (shown
// in the chat) and Claude Code's screen, for anything it asks that only its screen can answer.

import type { ClaudeCallControlInput } from "@djl/contracts";

import { toastManager } from "~/components/ui/toast";
import { ensureNativeApi } from "~/nativeApi";
import { useVoiceCallStore } from "./voiceCallStore";

type OutputListener = (data: string) => void;
const outputListeners = new Set<OutputListener>();
/** Claude Code's screen so far, so a terminal opened mid-call can catch up. */
let output = "";
const MAX_OUTPUT = 200_000;

/** Follows Claude Code's screen during the call; returns the stop function. */
export function onClaudeCallOutput(listener: OutputListener): () => void {
  if (output) listener(output);
  outputListeners.add(listener);
  return () => outputListeners.delete(listener);
}

let lineId = 0;

export async function startClaudeCall(threadId: string, errorTitle: string): Promise<void> {
  const store = useVoiceCallStore.getState();
  if (store.claudeCall) return;
  store.setClaudeCall({ threadId, status: "starting", muted: false, terminalOpen: false });
  output = "";
  try {
    await ensureNativeApi().voice.claudeCall({ threadId: threadId as never }, (event) => {
      const state = useVoiceCallStore.getState();
      if (event.kind === "status") {
        state.setClaudeCall({
          status: event.status,
          // Claude Code asks something only its screen can answer: show it.
          ...(event.status === "asking" ? { terminalOpen: true } : {}),
        });
        if (event.status === "ended" && event.message)
          toastManager.add({ type: "info", title: event.message });
      } else if (event.kind === "line") {
        state.addLines(threadId, [
          {
            id: `claude-call-${++lineId}`,
            who: event.who,
            text: event.text,
            createdAt: event.at,
            ...(event.written ? { written: true } : {}),
          },
        ]);
      } else {
        output = (output + event.data).slice(-MAX_OUTPUT);
        for (const listener of outputListeners) listener(event.data);
      }
    });
  } catch (error) {
    toastManager.add({
      type: "error",
      title: errorTitle,
      description: error instanceof Error ? error.message : undefined,
    });
  } finally {
    useVoiceCallStore.getState().setClaudeCall(null);
  }
}

export function controlClaudeCall(
  threadId: string,
  action: ClaudeCallControlInput["action"],
  text?: string,
): void {
  if (action === "mute" || action === "unmute")
    useVoiceCallStore.getState().setClaudeCall({ muted: action === "mute" });
  void ensureNativeApi()
    .voice.claudeCallControl({
      threadId: threadId as never,
      action,
      ...(text !== undefined ? { text } : {}),
    })
    .catch(() => {});
}
