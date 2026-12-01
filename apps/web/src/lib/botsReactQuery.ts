// FILE: botsReactQuery.ts
// Purpose: React Query options and hooks for DJL Bots, shared by the Bots page, the sidebar,
//          bot chats and the bot settings page.
// Layer: Web data helper

import type {
  Bot,
  BotCreateInput,
  BotId,
  BotListResult,
  BotUpdateInput,
  BotWriteMemoryInput,
  ProjectId,
} from "@djl/contracts";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { ensureNativeApi } from "~/nativeApi";

export const botsQueryKeys = {
  all: ["bots"] as const,
  home: (botId: BotId) => ["bots", botId, "home"] as const,
  outputs: (botId: BotId) => ["bots", botId, "outputs"] as const,
};

const EMPTY_BOTS: readonly Bot[] = [];

export function botsListQueryOptions() {
  return queryOptions<BotListResult>({
    queryKey: botsQueryKeys.all,
    queryFn: () => ensureNativeApi().bots.list(),
    staleTime: 30_000,
  });
}

export function botHomeQueryOptions(botId: BotId) {
  return queryOptions({
    queryKey: botsQueryKeys.home(botId),
    queryFn: () => ensureNativeApi().bots.readHome({ botId }),
    staleTime: 5_000,
  });
}

/** The files the bot made in its home's outputs folder. */
export function botOutputsQueryOptions(botId: BotId) {
  return queryOptions({
    queryKey: botsQueryKeys.outputs(botId),
    queryFn: () => ensureNativeApi().bots.listOutputs({ botId }),
    staleTime: 10_000,
  });
}

export function useBots(): readonly Bot[] {
  const query = useQuery(botsListQueryOptions());
  return query.data?.bots ?? EMPTY_BOTS;
}

export function useBotForProject(projectId: ProjectId | null | undefined): Bot | null {
  const bots = useBots();
  return useMemo(
    () => (projectId ? (bots.find((bot) => bot.projectId === projectId) ?? null) : null),
    [bots, projectId],
  );
}

export function useBotMutations() {
  const queryClient = useQueryClient();
  return useMemo(() => {
    const refresh = () => queryClient.invalidateQueries({ queryKey: botsQueryKeys.all });
    return {
      create: async (input: BotCreateInput) => {
        const bot = await ensureNativeApi().bots.create(input);
        await refresh();
        return bot;
      },
      update: async (input: BotUpdateInput) => {
        const bot = await ensureNativeApi().bots.update(input);
        await refresh();
        return bot;
      },
      remove: async (botId: BotId) => {
        const result = await ensureNativeApi().bots.delete({ botId });
        await refresh();
        return result;
      },
      writeMemory: async (input: BotWriteMemoryInput) => {
        const home = await ensureNativeApi().bots.writeMemory(input);
        await queryClient.invalidateQueries({ queryKey: botsQueryKeys.home(input.botId) });
        return home;
      },
    };
  }, [queryClient]);
}
