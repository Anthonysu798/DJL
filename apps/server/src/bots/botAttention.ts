// FILE: botAttention.ts
// Purpose: The mark a chat gets when something needs the person (a bot draft waiting for
//          approval, a routine result that needs a look), which the phone gateway turns into an
//          "attention" push.
// Layer: Server bots helper
// Exports: botAttentionCommand.

import {
  BOT_ATTENTION_ACTIVITY_KIND,
  CommandId,
  EventId,
  type OrchestrationCommand,
  type ThreadId,
} from "@djl/contracts";

export type BotAttentionReason =
  | { readonly reason: "approval"; readonly approvalId: string }
  | { readonly reason: "result"; readonly runId: string };

/**
 * Ids only, so nothing private reaches a push. The command id comes from the draft or the run,
 * so a repeat (a routine reporting twice) is the same command and the phone is woken once.
 */
export function botAttentionCommand(
  threadId: ThreadId,
  cause: BotAttentionReason,
  createdAt: string,
): OrchestrationCommand {
  const key = cause.reason === "approval" ? cause.approvalId : cause.runId;
  return {
    type: "thread.activity.append",
    commandId: CommandId.makeUnsafe(`bot-attention:${cause.reason}:${key}`),
    threadId,
    activity: {
      id: EventId.makeUnsafe(`bot-attention-${cause.reason}-${key}`),
      tone: "info",
      kind: BOT_ATTENTION_ACTIVITY_KIND,
      summary: cause.reason === "approval" ? "Draft waiting for approval" : "Result needs a look",
      payload: { ...cause },
      turnId: null,
      createdAt,
    },
    createdAt,
  };
}
