// FILE: botDetailsStore.ts
// Purpose: Opens a DJL Bot's details pane in its chat's right dock, optionally at one section
//          (the header's AI pill opens it at "AI and thinking").
// Layer: Web UI state store

import type { ThreadId } from "@djl/contracts";
import { create } from "zustand";

import { useRightDockStore } from "~/rightDockStore";

export type BotDetailsSection = "ai";

/** A request the pane has not taken by then was for a pane that never showed; drop it. */
const FOCUS_REQUEST_TTL_MS = 1_500;

interface BotDetailsFocusState {
  /** A section the pane for `threadId` should scroll to once it shows. */
  focus: { threadId: ThreadId; section: BotDetailsSection } | null;
}

export const useBotDetailsStore = create<BotDetailsFocusState>(() => ({ focus: null }));

/** The pane for this chat takes its pending section, once. */
export function consumeBotDetailsFocus(threadId: ThreadId): BotDetailsSection | null {
  const { focus } = useBotDetailsStore.getState();
  if (!focus || focus.threadId !== threadId) return null;
  useBotDetailsStore.setState({ focus: null });
  return focus.section;
}

/** Only for a chat whose surface shows the right dock. */
export function openBotDetails(threadId: ThreadId, section?: BotDetailsSection): void {
  if (section) {
    const request = { threadId, section };
    useBotDetailsStore.setState({ focus: request });
    setTimeout(() => {
      if (useBotDetailsStore.getState().focus === request) {
        useBotDetailsStore.setState({ focus: null });
      }
    }, FOCUS_REQUEST_TTL_MS);
  }
  useRightDockStore.getState().openPane(threadId, { kind: "bot" });
}

/** The header's Details button: shows the pane, or collapses the dock when it is showing. */
export function toggleBotDetails(threadId: ThreadId): void {
  useRightDockStore.getState().toggleSingletonPane(threadId, { kind: "bot" });
}
