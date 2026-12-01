// FILE: botDetailsStore.ts
// Purpose: Opens a DJL Bot's details pane in its chat's right dock, optionally at one section
//          (the header's AI pill opens it at "AI and thinking").
// Layer: Web UI state store

import type { ThreadId } from "@djl/contracts";
import { create } from "zustand";

import { useRightDockStore } from "~/rightDockStore";

export type BotDetailsSection = "ai";

interface BotDetailsFocusState {
  /** A section the details pane should scroll to once it shows; cleared when it has. */
  focus: BotDetailsSection | null;
  clearFocus: () => void;
}

export const useBotDetailsStore = create<BotDetailsFocusState>((set) => ({
  focus: null,
  clearFocus: () => set({ focus: null }),
}));

export function openBotDetails(threadId: ThreadId, section?: BotDetailsSection): void {
  if (section) useBotDetailsStore.setState({ focus: section });
  useRightDockStore.getState().openPane(threadId, { kind: "bot" });
}

/** The header's Details button: shows the pane, or collapses the dock when it is showing. */
export function toggleBotDetails(threadId: ThreadId): void {
  useRightDockStore.getState().toggleSingletonPane(threadId, { kind: "bot" });
}
