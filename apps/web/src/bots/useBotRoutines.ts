// FILE: useBotRoutines.ts
// Purpose: A bot's routines (spec D13): its project's automations, its nightly tidy-up, and a
//          create that first makes sure the bot has a chat for the routine to post into.
// Layer: Web hook
// Depends on: useAutomations (automation.list / create / update / delete / runNow).

import type { AutomationCreateInput, Bot, ThreadId } from "@djl/contracts";
import { useMemo } from "react";

import { useAutomations } from "~/routes/-automations.shared";

import { botRoutinesOf, isTidyRoutine } from "./botRoutines";
import { ensureBotThread } from "./ensureBotThread";

export function useBotRoutines(bot: Bot) {
  const automations = useAutomations();
  const definitions = automations.data.definitions;
  // Oldest first, so a new routine lands at the bottom where the person just looked.
  const routines = useMemo(
    () =>
      botRoutinesOf(definitions, bot).toSorted((left, right) =>
        left.createdAt.localeCompare(right.createdAt),
      ),
    [definitions, bot],
  );
  const tidy = routines.find(isTidyRoutine) ?? null;

  /** Creates the routine `build` describes, aimed at the bot's latest chat (made if none). */
  const create = async (build: (threadId: ThreadId) => AutomationCreateInput) => {
    const threadId = await ensureBotThread(bot);
    return automations.createMutation.mutateAsync(build(threadId));
  };

  return { ...automations, routines, tidy, create };
}
