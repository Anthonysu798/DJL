// FILE: threadHandoff.ts
// Purpose: Provider-switch targets and gating, the thread's provider stack, and the transcript
//          and model-selection helpers shared by fork and the legacy handoff.
// Layer: Web handoff utilities
// Exports: switch-target, provider-stack, title, transcript, and model-selection helpers.

import {
  MessageId,
  PROVIDER_DISPLAY_NAMES,
  type ModelSelection,
  type ProviderKind,
  type ServerProviderStatus,
  type ThreadHandoff,
  type ThreadHandoffImportedMessage,
} from "@djl/contracts";
import { getDefaultModel } from "@djl/shared/model";
import { isProviderProtocolOnlyText } from "@djl/shared/chatThreads";
import { compareProvidersByOrder } from "../providerOrdering";
import { PROVIDER_OPTIONS } from "../session-logic";
import { type Thread } from "../types";
import { stripEmbeddedAssistantSelections } from "./assistantSelections";
import { findProviderStatus, isProviderUsable } from "./providerAvailability";
import { randomUUID } from "./utils";

// Only the limit banner still offers these; chats switch through resolveProviderSwitchTargets.
const HANDOFF_PROVIDER_ORDER: ReadonlyArray<ProviderKind> = [
  "codex",
  "claudeAgent",
  "cursor",
  "gemini",
  "grok",
  "kimi",
  "droid",
  "kilo",
  "opencode",
  "pi",
];

function isImportableThreadMessage(
  message: Thread["messages"][number],
): message is Thread["messages"][number] & {
  role: "user" | "assistant";
} {
  return (
    (message.role === "user" || message.role === "assistant") &&
    message.streaming === false &&
    !(message.role === "assistant" && isProviderProtocolOnlyText(message.text))
  );
}

export function resolveAvailableHandoffTargetProviders(
  sourceProvider: ProviderKind,
): ReadonlyArray<ProviderKind> {
  return HANDOFF_PROVIDER_ORDER.filter((provider) => provider !== sourceProvider);
}

/** Providers a started chat can switch to, in the composer's order, signed in and not hidden. */
export function resolveProviderSwitchTargets(input: {
  readonly currentProvider: ProviderKind;
  readonly providerOrder: ReadonlyArray<ProviderKind>;
  readonly hiddenProviders?: ReadonlyArray<ProviderKind> | undefined;
  readonly statuses: ReadonlyArray<ServerProviderStatus>;
}): ProviderKind[] {
  const hidden = new Set(input.hiddenProviders ?? []);
  return PROVIDER_OPTIONS.filter((option) => option.available)
    .map((option) => option.value)
    .filter(
      (provider) =>
        provider !== input.currentProvider &&
        provider !== "group" &&
        !hidden.has(provider) &&
        isProviderUsable(findProviderStatus(input.statuses, provider)),
    )
    .toSorted((left, right) => compareProvidersByOrder(input.providerOrder, left, right));
}

export function resolveThreadHandoffBadgeLabel(thread: Pick<Thread, "handoff">): string | null {
  if (!thread.handoff) {
    return null;
  }
  const source = PROVIDER_DISPLAY_NAMES[thread.handoff.sourceProvider];
  return thread.handoff.mode === "in-place" ? `Switched from ${source}` : `Handoff from ${source}`;
}

/**
 * The provider a thread runs on now and, after an in-place switch, the one before it. The
 * model selection is the source of truth: a session can still name the provider it left.
 */
export function resolveThreadProviderStack(thread: {
  readonly modelSelection: Pick<ModelSelection, "provider">;
  readonly handoff?: Pick<ThreadHandoff, "mode" | "sourceProvider"> | null | undefined;
}): { current: ProviderKind; previous: ProviderKind | null } {
  const current = thread.modelSelection.provider;
  const previous =
    thread.handoff?.mode === "in-place" && thread.handoff.sourceProvider !== current
      ? thread.handoff.sourceProvider
      : null;
  return { current, previous };
}

export function buildThreadHandoffImportedMessages(
  thread: Pick<Thread, "messages">,
): ReadonlyArray<ThreadHandoffImportedMessage> {
  return thread.messages.filter(isImportableThreadMessage).map((message) => {
    const importedText =
      message.role === "user" ? stripEmbeddedAssistantSelections(message.text) : message.text;
    const importedMessage: ThreadHandoffImportedMessage = {
      messageId: MessageId.makeUnsafe(randomUUID()),
      role: message.role,
      text: importedText,
      createdAt: message.createdAt,
      updatedAt: message.completedAt ?? message.createdAt,
    };
    if (message.skills !== undefined) Object.assign(importedMessage, { skills: message.skills });
    if (message.mentions !== undefined)
      Object.assign(importedMessage, { mentions: message.mentions });
    const attachments =
      message.attachments && message.attachments.length > 0
        ? message.attachments.map((attachment) =>
            attachment.type === "assistant-selection"
              ? {
                  type: attachment.type,
                  id: attachment.id,
                  assistantMessageId: attachment.assistantMessageId,
                  text: attachment.text,
                }
              : {
                  type: attachment.type,
                  id: attachment.id,
                  name: attachment.name,
                  mimeType: attachment.mimeType,
                  sizeBytes: attachment.sizeBytes,
                },
          )
        : null;
    return attachments ? Object.assign(importedMessage, { attachments }) : importedMessage;
  });
}

// Used by: ChatView fork command gating.
export function hasTransferableThreadMessages(thread: Pick<Thread, "messages">): boolean {
  return thread.messages.some(isImportableThreadMessage);
}

/**
 * Whether a chat can stage a switch to another provider now. The next message performs it, so
 * the chat needs a conversation to carry and no turn or request in flight.
 */
export function canSwitchThreadProvider(input: {
  readonly thread: Pick<Thread, "messages" | "session" | "modelSelection"> & {
    readonly parentThreadId?: Thread["parentThreadId"];
  };
  readonly isBusy?: boolean;
  readonly hasPendingApprovals?: boolean;
  readonly hasPendingUserInput?: boolean;
}): boolean {
  if (input.isBusy || input.hasPendingApprovals || input.hasPendingUserInput) {
    return false;
  }
  if (input.thread.modelSelection.provider === "group" || input.thread.parentThreadId) {
    return false;
  }
  const sessionStatus = input.thread.session?.orchestrationStatus;
  if (sessionStatus === "starting" || sessionStatus === "running") {
    return false;
  }
  return hasTransferableThreadMessages(input.thread);
}

export function resolveThreadHandoffModelSelection(input: {
  readonly sourceThread: Pick<Thread, "modelSelection">;
  readonly targetProvider: ProviderKind;
  readonly projectDefaultModelSelection: ModelSelection | null | undefined;
  readonly stickyModelSelectionByProvider: Partial<Record<ProviderKind, ModelSelection>>;
}): ModelSelection {
  const isCompatibleSelection = (
    selection: ModelSelection | null | undefined,
  ): selection is ModelSelection => {
    if (!selection || selection.provider !== input.targetProvider) {
      return false;
    }
    return input.targetProvider !== "kilo" || selection.model.startsWith("kilo/");
  };

  const stickySelection = input.stickyModelSelectionByProvider[input.targetProvider];
  if (isCompatibleSelection(stickySelection)) {
    return stickySelection;
  }
  if (isCompatibleSelection(input.projectDefaultModelSelection)) {
    return input.projectDefaultModelSelection;
  }
  const defaultModel = getDefaultModel(input.targetProvider);
  if (!defaultModel) {
    throw new Error("Select a Pi model before handing off to Pi.");
  }
  return {
    provider: input.targetProvider,
    model: defaultModel,
  };
}
