// FILE: botCallStore.ts
// Purpose: Which chat a voice call with a DJL Bot is open in. The chat header and the Bots page
//          open it; the call overlay reads it.
// Layer: Web UI state store

import type { ServerProviderStatus, ThreadId } from "@djl/contracts";
import { create } from "zustand";

import { findProviderStatus } from "~/lib/providerAvailability";

interface BotCallState {
  openThreadId: ThreadId | null;
  open: (threadId: ThreadId) => void;
  close: () => void;
}

export const useBotCallStore = create<BotCallState>((set) => ({
  openThreadId: null,
  open: (threadId) => set({ openThreadId: threadId }),
  close: () => set({ openThreadId: null }),
}));

/** A call needs voice input, which DJL transcribes through Codex (the composer's mic uses it too). */
export function isBotCallAvailable(statuses: readonly ServerProviderStatus[]): boolean {
  return findProviderStatus(statuses, "codex")?.voiceTranscriptionAvailable === true;
}
