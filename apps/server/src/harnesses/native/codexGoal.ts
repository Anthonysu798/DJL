import type { ProviderNativeCommandDescriptor } from "@djl/contracts";
import { object } from "./protocol";

/** Codex TUI's own `/goal` entry (codex-cli 0.172.0). */
export const CODEX_GOAL_COMMAND: ProviderNativeCommandDescriptor = {
  name: "goal",
  description: "set or view the goal for a long-running task",
  argumentHint: "[<objective>|clear|pause|resume]",
};

/** What the Codex TUI does for each `/goal` form. */
export type CodexGoalAction =
  | { readonly kind: "view" }
  | { readonly kind: "clear" }
  | { readonly kind: "pause" }
  | { readonly kind: "resume" }
  | { readonly kind: "edit" }
  | { readonly kind: "set"; readonly objective: string };

export function parseCodexGoalArgs(args: string | undefined): CodexGoalAction {
  const text = args?.trim() ?? "";
  if (!text) return { kind: "view" };
  const word = text.toLowerCase();
  if (word === "clear" || word === "pause" || word === "resume" || word === "edit")
    return { kind: word };
  return { kind: "set", objective: text };
}

/** A Codex `ThreadGoal` as DJL's `thread.goal.updated` payload. */
export function codexGoalPayload(goal: unknown, snapshot = false) {
  const value = object(goal);
  const count = (entry: unknown) =>
    typeof entry === "number" && Number.isFinite(entry) && entry >= 0
      ? Math.floor(entry)
      : undefined;
  const objective = typeof value.objective === "string" ? value.objective.trim() : "";
  const tokensUsed = count(value.tokensUsed);
  const timeUsedSeconds = count(value.timeUsedSeconds);
  const tokenBudget = value.tokenBudget === null ? null : count(value.tokenBudget);
  return {
    status: String(value.status),
    ...(objective ? { objective } : {}),
    ...(tokensUsed !== undefined ? { tokensUsed } : {}),
    ...(tokenBudget !== undefined ? { tokenBudget } : {}),
    ...(timeUsedSeconds !== undefined ? { timeUsedSeconds } : {}),
    ...(snapshot ? { snapshot: true } : {}),
  };
}
