// FILE: useBotCurrentAction.ts
// Purpose: The step a DJL Buddy is on right now, in words ("Ran npm test"), for the hover tip on
//          its avatar. Read from the newest step of its most recent chat's latest turn.
// Layer: Web hook
//
// Mount it only while the tip is open: tool steps arrive often, and the chat summaries skip them
// on purpose (store.ts), so this reads the full chat instead.

import type { Bot } from "@djl/contracts";
import { useMemo } from "react";

import { normalizeCompactToolLabel } from "~/lib/toolCallLabel";
import { deriveWorkLogEntries, type WorkLogEntry } from "~/session-logic";
import { useStore } from "~/store";
import { getThreadFromState } from "~/threadDerivation";

import { createLatestBotThreadSelector } from "./useBotPresence";

export interface BotCurrentAction {
  /** What the step is ("Ran command", "Edited App.tsx"). */
  readonly label: string;
  /** Its detail on one line (the command, the file), when it has one. */
  readonly detail: string | null;
}

const oneLine = (text: string | undefined) => text?.replace(/\s+/g, " ").trim() || null;

/**
 * A step's name for people: no "done"/"running" suffix, no tool server in front
 * ("Djl Work c4387: Djl Report Result" reads "Report Result"), first letter capital.
 */
export function readableStepName(raw: string): string {
  const withoutServer = raw.replace(/^[^:]{1,60}:\s+(?=\S)/, "");
  const name = normalizeCompactToolLabel(withoutServer)
    .replace(/^djl\s+/i, "")
    .trim();
  // Only the first letter: the rest may be a file or app name whose case matters.
  return name ? `${name.charAt(0).toUpperCase()}${name.slice(1)}` : raw;
}

/**
 * The newest tool step of the latest turn. Notes (a goal, an account switch) and steps from an
 * earlier turn are not what the buddy is doing now.
 */
export function currentActionOf(
  entries: readonly WorkLogEntry[],
  latestTurnId: WorkLogEntry["turnId"] | undefined,
): BotCurrentAction | null {
  const entry = entries.findLast(
    (candidate) =>
      candidate.tone === "tool" && (latestTurnId == null || candidate.turnId === latestTurnId),
  );
  if (!entry) return null;
  const raw = oneLine(entry.toolTitle) ?? oneLine(entry.label);
  if (!raw) return null;
  const label = readableStepName(raw);
  const detail = oneLine(entry.command) ?? oneLine(entry.detail);
  return { label, detail: detail && detail !== raw && detail !== label ? detail : null };
}

export function useBotCurrentAction(bot: Pick<Bot, "projectId">): BotCurrentAction | null {
  const selectThreadId = useMemo(
    () => createLatestBotThreadSelector(bot.projectId, (thread) => thread?.id ?? null),
    [bot.projectId],
  );
  const threadId = useStore(selectThreadId);
  const activities = useStore((state) =>
    threadId ? getThreadFromState(state, threadId)?.activities : undefined,
  );
  const latestTurnId = useStore((state) =>
    threadId ? getThreadFromState(state, threadId)?.latestTurn?.turnId : undefined,
  );
  return useMemo(
    () =>
      activities
        ? currentActionOf(deriveWorkLogEntries(activities, latestTurnId), latestTurnId)
        : null,
    [activities, latestTurnId],
  );
}
