// FILE: useNextMessageSuggestion.ts
// Purpose: After a reply finishes, asks the server for a predicted next user message.
// Layer: React hook
// Exports: useNextMessageSuggestion for the chat composer.

import type { ProviderStartOptions } from "@djl/contracts";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  buildNextMessageSuggestionSource,
  isFreshNextMessageReply,
} from "~/lib/nextMessageSuggestion";
import { readNativeApi } from "~/nativeApi";
import type { Thread } from "~/types";

export interface UseNextMessageSuggestionInput {
  readonly thread: Thread | null | undefined;
  readonly cwd: string | null;
  readonly enabled: boolean;
  readonly latestTurnSettled: boolean;
  readonly providerOptions?: ProviderStartOptions | null;
}

export interface UseNextMessageSuggestionResult {
  /** The suggestion for the latest reply, or null when there is none to show. */
  readonly text: string | null;
  /** Hides the current suggestion, for example once it was inserted. */
  readonly dismiss: () => void;
}

export function useNextMessageSuggestion(
  input: UseNextMessageSuggestionInput,
): UseNextMessageSuggestionResult {
  const [entry, setEntry] = useState<{ key: string; text: string } | null>(null);
  // One request per reply, even when the view re-renders or the thread is reopened.
  const requestedKeysRef = useRef(new Set<string>());
  const thread = input.thread ?? null;
  const threadId = thread?.id ?? null;
  const messages = thread?.messages;
  const active = input.enabled && input.latestTurnSettled && thread !== null;

  const source = useMemo(
    () => (active && messages ? buildNextMessageSuggestionSource(messages) : null),
    [active, messages],
  );
  const key = threadId && source ? `${threadId}:${source.replyMessageId}` : null;
  const conversation = source?.conversation ?? "";
  const replyFinishedAt = source?.replyFinishedAt ?? null;
  const threadModelSelection = thread?.modelSelection;
  const providerOptions = input.providerOptions;
  const cwd = input.cwd;

  useEffect(() => {
    if (!key || !cwd || !replyFinishedAt || requestedKeysRef.current.has(key)) return;
    if (!isFreshNextMessageReply(replyFinishedAt, Date.now())) return;
    const api = readNativeApi();
    if (!api) return;

    requestedKeysRef.current.add(key);
    void api.server
      .generateNextMessageSuggestion({
        cwd,
        conversation,
        ...(threadModelSelection ? { threadModelSelection } : {}),
        ...(providerOptions ? { providerOptions } : {}),
      })
      .then(
        (result) => {
          const text = result.suggestion.trim();
          if (text) setEntry({ key, text });
        },
        (error: unknown) => {
          // A missing suggestion is not worth interrupting the user over.
          console.debug("[next-message-suggestion] generation failed", error);
        },
      );
  }, [conversation, cwd, key, providerOptions, replyFinishedAt, threadModelSelection]);

  const dismiss = useCallback(() => setEntry(null), []);

  return { text: entry && entry.key === key ? entry.text : null, dismiss };
}
