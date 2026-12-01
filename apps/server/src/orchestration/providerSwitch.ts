// FILE: providerSwitch.ts
// Purpose: Decides whether a turn moves a started thread to another provider, and whether the
//          thread is in a state where that move is safe.
// Layer: Orchestration decider helpers

import type {
  ModelSelection,
  OrchestrationCommand,
  OrchestrationThread,
  ThreadHandoff,
} from "@djl/contracts";
import { derivePendingThreadRequestIds } from "@djl/shared/threadSummary";

export const PROVIDER_SWITCH_SEND_REQUIRED_DETAIL =
  "Send a message to switch provider. The next message hands off the conversation.";

type ProviderSwitchThread = Pick<
  OrchestrationThread,
  "id" | "modelSelection" | "messages" | "latestTurn" | "session" | "activities" | "parentThreadId"
>;

export type ProviderSwitchResolution =
  | { readonly kind: "none" }
  /** An automation or agent asked for another provider; the thread keeps its own. */
  | { readonly kind: "keep-thread-provider" }
  | { readonly kind: "switch"; readonly from: ModelSelection; readonly to: ModelSelection };

export function hasThreadStarted(
  thread: Pick<OrchestrationThread, "latestTurn" | "session" | "messages">,
): boolean {
  return thread.latestTurn !== null || thread.session !== null || thread.messages.length > 0;
}

/** True when `modelSelection` would move a started thread to a different provider. */
export function isCrossProviderSelection(
  thread: Pick<OrchestrationThread, "latestTurn" | "session" | "messages" | "modelSelection">,
  modelSelection: ModelSelection | undefined,
): boolean {
  return (
    modelSelection !== undefined &&
    modelSelection.provider !== thread.modelSelection.provider &&
    hasThreadStarted(thread)
  );
}

export function resolveProviderSwitch(
  thread: ProviderSwitchThread,
  command: Pick<
    Extract<OrchestrationCommand, { type: "thread.turn.start" }>,
    "modelSelection" | "dispatchOrigin"
  >,
): ProviderSwitchResolution {
  if (!isCrossProviderSelection(thread, command.modelSelection) || !command.modelSelection) {
    return { kind: "none" };
  }
  // Heartbeats and agent messages carry their own model; they must never move the chat.
  if (command.dispatchOrigin === "automation" || command.dispatchOrigin === "agent") {
    return { kind: "keep-thread-provider" };
  }
  return { kind: "switch", from: thread.modelSelection, to: command.modelSelection };
}

/** Why the thread cannot switch provider right now, or null when it can. */
export function providerSwitchBlockedReason(
  thread: ProviderSwitchThread,
  to: ModelSelection,
): string | null {
  if (thread.modelSelection.provider === "group" || to.provider === "group") {
    return "Group chats cannot switch provider.";
  }
  if (thread.parentThreadId != null) {
    return "Subagent threads cannot switch provider.";
  }
  const pendingRequests = derivePendingThreadRequestIds({ activities: thread.activities });
  if (
    thread.session?.status === "starting" ||
    thread.session?.status === "running" ||
    thread.latestTurn?.state === "running" ||
    thread.messages.some((message) => message.streaming) ||
    pendingRequests.approvalRequestIds.length > 0 ||
    pendingRequests.userInputRequestIds.length > 0
  ) {
    return "Finish the current turn and resolve pending requests before switching provider.";
  }
  return null;
}

/** The handoff record for the thread's latest in-place switch. */
export function buildInPlaceHandoff(input: {
  readonly threadId: OrchestrationThread["id"];
  readonly from: ModelSelection;
  readonly createdAt: string;
  readonly switchId: string;
}): ThreadHandoff {
  return {
    sourceThreadId: input.threadId,
    sourceProvider: input.from.provider,
    sourceModelSelection: input.from,
    importedAt: input.createdAt,
    bootstrapStatus: "pending",
    mode: "in-place",
    switchId: input.switchId,
  };
}
