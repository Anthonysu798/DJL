// FILE: botApprovalRequester.ts
// Purpose: Lets a bot's chat ask its owner to approve a draft before it is sent, posted or paid
//          (`djl_request_approval` in the Work tools).
// Layer: Server bots helper
// Exports: parseBotApprovalRequest, registerBotApprovalRequester, requestBotApproval.
//
// The Work MCP server is built inside the provider runtime, which the bot service depends on
// through the orchestration engine, so the server cannot ask for the service. The service
// registers here when it starts instead, as routine results do (runResultReporter.ts).

import {
  BOT_APPROVAL_BODY_MAX,
  BOT_APPROVAL_KINDS,
  BOT_APPROVAL_RECIPIENT_MAX,
  BOT_APPROVAL_TITLE_MAX,
  type BotApproval,
  type BotApprovalKind,
  type ThreadId,
} from "@djl/contracts";

export interface BotApprovalRequest {
  readonly kind: BotApprovalKind;
  readonly title: string;
  readonly body: string;
  readonly recipient: string | null;
}

export type BotApprovalRequester = (
  threadId: ThreadId,
  request: BotApprovalRequest,
) => Promise<BotApproval>;

let requester: BotApprovalRequester | null = null;

export function registerBotApprovalRequester(next: BotApprovalRequester): () => void {
  requester = next;
  return () => {
    if (requester === next) requester = null;
  };
}

/** One line: line breaks and runs of spaces become one space. */
const oneLine = (value: unknown) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

/**
 * Reads the tool's arguments. A long title is cut to fit; a body or recipient over the limit is
 * an error, since cutting a draft would change what gets sent.
 */
export function parseBotApprovalRequest(raw: unknown): BotApprovalRequest {
  const input = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const kind = input.kind ?? "other";
  if (!(BOT_APPROVAL_KINDS as readonly unknown[]).includes(kind)) {
    throw new Error(`"kind" must be one of ${BOT_APPROVAL_KINDS.join(", ")}.`);
  }
  const title = oneLine(input.title).slice(0, BOT_APPROVAL_TITLE_MAX);
  if (!title) throw new Error('"title" is required: one short line saying what this is.');
  const body = typeof input.body === "string" ? input.body.trim() : "";
  if (!body) throw new Error('"body" is required: the exact text to send.');
  if (body.length > BOT_APPROVAL_BODY_MAX) {
    throw new Error(`"body" is over ${BOT_APPROVAL_BODY_MAX} characters; shorten it.`);
  }
  const recipient = oneLine(input.recipient);
  if (recipient.length > BOT_APPROVAL_RECIPIENT_MAX) {
    throw new Error(`"recipient" is over ${BOT_APPROVAL_RECIPIENT_MAX} characters.`);
  }
  return { kind: kind as BotApprovalKind, title, body, recipient: recipient || null };
}

/** Checks the tool's arguments, then saves them as a pending approval for the chat's bot. */
export async function requestBotApproval(threadId: ThreadId, raw: unknown) {
  const request = parseBotApprovalRequest(raw);
  if (!requester) throw new Error("Approvals are unavailable in this runtime.");
  const approval = await requester(threadId, request);
  return {
    requested: true,
    id: approval.id,
    title: approval.title,
    next: "Waiting for your owner's yes; don't send it. Tell your owner in one short line that it is waiting for their approval. When they approve, a message starting with \"Approved:\" arrives in this chat with the final text; send exactly that text then. If they skip it, don't send it.",
  };
}
