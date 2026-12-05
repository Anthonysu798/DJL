import type { OrchestrationGetMessagePageInput, ThreadId } from "@djl/contracts";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";

import { ensureNativeApi } from "../nativeApi";
import { normalizeChatMessage } from "../store";
import type { Thread } from "../types";

// Keep scrollback with its reader. The subscribed store owns the live tail and
// continues receiving deltas while a page is in flight or the view is closed.
export function useThreadMessageHistory(threadId: ThreadId, tail: Thread | undefined) {
  const first = tail?.messages[0];
  const cursor = first ? { createdAt: first.createdAt, id: first.id } : null;
  const { data, fetchNextPage, isFetching, hasNextPage, isError } = useInfiniteQuery({
    queryKey: ["thread-message-history", threadId, cursor],
    initialPageParam: cursor,
    enabled: false,
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
    queryFn: async ({ pageParam }) => {
      if (!pageParam) throw new Error("Missing history cursor");
      const page = await ensureNativeApi().orchestration.getMessagePage({
        threadId,
        before: pageParam,
      });
      return {
        ...page,
        messages: page.messages.map((message) => normalizeChatMessage(message, undefined)),
      };
    },
    getNextPageParam: (page): OrchestrationGetMessagePageInput["before"] | undefined => {
      const oldest = page.messages[0];
      return page.hasOlderMessages && oldest
        ? { createdAt: oldest.createdAt, id: oldest.id }
        : undefined;
    },
  });
  const pages = useMemo(() => data?.pages.toReversed(), [data]);
  const prefix = useMemo(() => pages?.flatMap((page) => page.messages), [pages]);
  const liveMessages = tail?.messages;
  const messages = useMemo(() => {
    if (!prefix?.length || !liveMessages) return liveMessages;
    const liveIds = new Set(liveMessages.map((message) => message.id));
    return [...prefix.filter((message) => !liveIds.has(message.id)), ...liveMessages];
  }, [liveMessages, prefix]);
  const commands = useMemo(() => {
    if (!pages) return tail?.activities;
    const retained = new Set(tail?.activities.map((activity) => activity.id));
    const older = pages
      .flatMap((page) => page.activities)
      .filter((activity) => !retained.has(activity.id));
    return older.length ? [...older, ...(tail?.activities ?? [])] : tail?.activities;
  }, [pages, tail?.activities]);
  const thread = useMemo(
    () =>
      tail && messages && commands && (messages !== tail.messages || commands !== tail.activities)
        ? { ...tail, messages, activities: commands }
        : tail,
    [commands, messages, tail],
  );
  const canLoad = Boolean(cursor && tail?.hasOlderMessages && (!data || hasNextPage));
  const loadEarlier = useCallback(() => {
    if (canLoad) void fetchNextPage({ cancelRefetch: false });
  }, [canLoad, fetchNextPage]);
  return { thread, canLoad, loadEarlier, isFetching, isError };
}
