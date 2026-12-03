// FILE: botsReactQuery.ts
// Purpose: React Query options and hooks for DJL Bots, shared by the Bots page, the sidebar,
//          bot chats and the bot settings page.
// Layer: Web data helper

import type {
  Bot,
  BotApproval,
  BotApprovalResolveInput,
  BotCreateInput,
  BotId,
  BotListResult,
  BotRestoreMemoryInput,
  BotUpdateInput,
  BotWriteMemoryInput,
  BusinessProfile,
  ProjectId,
} from "@djl/contracts";
import { type QueryClient, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { ensureNativeApi } from "~/nativeApi";

export const botsQueryKeys = {
  all: ["bots"] as const,
  home: (botId: BotId) => ["bots", botId, "home"] as const,
  outputs: (botId: BotId) => ["bots", botId, "outputs"] as const,
  memoryHistory: (botId: BotId) => ["bots", botId, "memoryHistory"] as const,
  approvals: ["bots", "approvals"] as const,
  profile: ["bots", "profile"] as const,
};

const EMPTY_BOTS: readonly Bot[] = [];
const EMPTY_APPROVALS: readonly BotApproval[] = [];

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

/** Saved versions of the bot's MEMORY.md, newest first. */
export function botMemoryHistoryQueryOptions(botId: BotId) {
  return queryOptions({
    queryKey: botsQueryKeys.memoryHistory(botId),
    queryFn: () => ensureNativeApi().bots.memoryHistory({ botId }),
    staleTime: 5_000,
  });
}

/** The bot as the cache holds it now, with any edit still being saved. */
export function readCachedBot(queryClient: QueryClient, botId: BotId): Bot | null {
  return (
    queryClient
      .getQueryData<BotListResult>(botsQueryKeys.all)
      ?.bots.find((bot) => bot.id === botId) ?? null
  );
}

/** The files the bot made in its home's outputs folder. */
export function botOutputsQueryOptions(botId: BotId) {
  return queryOptions({
    queryKey: botsQueryKeys.outputs(botId),
    queryFn: () => ensureNativeApi().bots.listOutputs({ botId }),
    staleTime: 10_000,
  });
}

/**
 * Drafts bots asked to send (`djl_request_approval`): pending first, then recently answered.
 * Polled, since a bot can ask at any time and the phone can answer too.
 */
export function botApprovalsQueryOptions() {
  return queryOptions({
    queryKey: botsQueryKeys.approvals,
    queryFn: () => ensureNativeApi().bots.listApprovals(),
    staleTime: 5_000,
    refetchInterval: 15_000,
  });
}

export function useBotApprovals(): readonly BotApproval[] {
  const query = useQuery(botApprovalsQueryOptions());
  return query.data?.approvals ?? EMPTY_APPROVALS;
}

/** Approves or skips a draft; the list is fetched again either way, so a stale card goes. */
export function useResolveBotApproval() {
  const queryClient = useQueryClient();
  return async (input: BotApprovalResolveInput) => {
    try {
      return await ensureNativeApi().bots.resolveApproval(input);
    } finally {
      await queryClient.invalidateQueries({ queryKey: botsQueryKeys.approvals });
    }
  };
}

/** The owner's business profile, shared by every bot. */
export function businessProfileQueryOptions() {
  return queryOptions({
    queryKey: botsQueryKeys.profile,
    queryFn: () => ensureNativeApi().bots.getProfile(),
    staleTime: 30_000,
    // It comes from this computer's own server: one retry is enough before saying so.
    retry: 1,
  });
}

/** Saves the profile; the server rewrites every bot's instructions with it. */
export function useSaveBusinessProfile() {
  const queryClient = useQueryClient();
  return async (profile: BusinessProfile) => {
    try {
      const saved = await ensureNativeApi().bots.setProfile(profile);
      queryClient.setQueryData(botsQueryKeys.profile, saved);
      return saved;
    } catch (error) {
      // A partly failed save may still have saved the profile.
      await queryClient.invalidateQueries({ queryKey: botsQueryKeys.profile });
      throw error;
    }
  };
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
    // A memory write is also a new version in its history.
    const refreshMemory = (botId: BotId) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: botsQueryKeys.home(botId) }),
        queryClient.invalidateQueries({ queryKey: botsQueryKeys.memoryHistory(botId) }),
      ]);
    return {
      create: async (input: BotCreateInput) => {
        const bot = await ensureNativeApi().bots.create(input);
        await refresh();
        return bot;
      },
      // Optimistic: the cached bot takes the patch at once, so the next edit builds on it; a
      // failed save puts the cache back, and the server's copy replaces it either way.
      update: async (input: BotUpdateInput) => {
        const { botId, soul: _soul, ...patch } = input;
        void queryClient.cancelQueries({ queryKey: botsQueryKeys.all, exact: true });
        const previous = queryClient.getQueryData<BotListResult>(botsQueryKeys.all);
        if (previous) {
          queryClient.setQueryData<BotListResult>(botsQueryKeys.all, {
            // Only the fields the patch names are present on it, so none is set to undefined.
            bots: previous.bots.map((bot) =>
              bot.id === botId ? ({ ...bot, ...patch } as Bot) : bot,
            ),
          });
        }
        try {
          return await ensureNativeApi().bots.update(input);
        } catch (error) {
          if (previous) queryClient.setQueryData(botsQueryKeys.all, previous);
          throw error;
        } finally {
          await refresh();
        }
      },
      remove: async (botId: BotId) => {
        const result = await ensureNativeApi().bots.delete({ botId });
        await refresh();
        return result;
      },
      writeMemory: async (input: BotWriteMemoryInput) => {
        const home = await ensureNativeApi().bots.writeMemory(input);
        await refreshMemory(input.botId);
        return home;
      },
      // The server saves the current memory in history first, then writes the chosen version.
      restoreMemory: async (input: BotRestoreMemoryInput) => {
        const home = await ensureNativeApi().bots.restoreMemory(input);
        await refreshMemory(input.botId);
        return home;
      },
    };
  }, [queryClient]);
}
