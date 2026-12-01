// FILE: nextMessageSuggestion.ts
// Purpose: Picks the conversation text a next-message suggestion is generated from.
// Layer: Web lib (pure)
// Exports: buildNextMessageSuggestionSource, isFreshNextMessageReply

import type { MessageId } from "@djl/contracts";

import type { ChatMessage } from "~/types";

const CONTEXT_MESSAGES = 6;
const MAX_MESSAGE_CHARS = 2_000;
const MAX_CONVERSATION_CHARS = 12_000;
/** Only replies that finished this recently get a suggestion, not old chats being reopened. */
const FRESH_REPLY_MS = 2 * 60_000;

export interface NextMessageSuggestionSource {
  readonly replyMessageId: MessageId;
  readonly replyFinishedAt: string;
  readonly conversation: string;
}

function clipTail(text: string, maxChars: number): string {
  return text.length > maxChars ? `…${text.slice(-maxChars)}` : text;
}

/** The last few turns as plain text, or null unless the latest message is a finished reply. */
export function buildNextMessageSuggestionSource(
  messages: readonly ChatMessage[],
): NextMessageSuggestionSource | null {
  const turns = messages.filter(
    (message) =>
      (message.role === "user" || message.role === "assistant") && message.text.trim().length > 0,
  );
  const reply = turns.at(-1);
  if (!reply || reply.role !== "assistant" || reply.streaming) return null;

  const conversation = turns
    .slice(-CONTEXT_MESSAGES)
    .map(
      (message) =>
        `${message.role === "user" ? "User" : "Agent"}: ${clipTail(message.text.trim(), MAX_MESSAGE_CHARS)}`,
    )
    .join("\n\n");

  return {
    replyMessageId: reply.id,
    replyFinishedAt: reply.completedAt ?? reply.createdAt,
    conversation: clipTail(conversation, MAX_CONVERSATION_CHARS),
  };
}

export function isFreshNextMessageReply(replyFinishedAt: string, nowMs: number): boolean {
  const finishedMs = Date.parse(replyFinishedAt);
  return Number.isFinite(finishedMs) && nowMs - finishedMs <= FRESH_REPLY_MS;
}
