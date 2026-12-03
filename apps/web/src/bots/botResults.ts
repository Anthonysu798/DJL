// FILE: botResults.ts
// Purpose: What a bot's routines reported (`djl_report_result`): each routine's latest result,
//          its numbers against earlier runs, and the "This week" line per bot on the Bots home.
// Layer: Web bots logic

import type { AutomationDefinition, AutomationRun, AutomationRunMetric, Bot } from "@djl/contracts";

import { botRoutinesOf, isTidyRoutine } from "./botRoutines";

export interface MetricChange {
  readonly direction: "up" | "down" | "same";
  /** Null when the earlier value was zero, where a percent means nothing. */
  readonly percent: number | null;
}

export type MetricWithChange = AutomationRunMetric & { readonly change: MetricChange | null };

export interface BotWeek {
  readonly bot: Bot;
  readonly runs: number;
  readonly attention: number;
  readonly headline: string | null;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** When the run happened, for ordering and for the card's time. */
export function runTime(run: AutomationRun): string {
  return run.finishedAt ?? run.startedAt ?? run.scheduledFor;
}

const newestFirst = (left: AutomationRun, right: AutomationRun) =>
  runTime(right).localeCompare(runTime(left));

/** A routine's runs that reported a result, newest first. */
export function reportedRuns(
  runs: readonly AutomationRun[],
  automationId: string,
): AutomationRun[] {
  return runs
    .filter((run) => run.automationId === automationId && run.result?.headline)
    .toSorted(newestFirst);
}

/**
 * Each of `latest`'s numbers with its change since the newest of `earlier` (newest first) that
 * has a number of the same label: a routine may skip a number one day and report it the next.
 */
export function metricChanges(
  latest: AutomationRun,
  earlier: readonly AutomationRun[],
): MetricWithChange[] {
  return (latest.result?.metrics ?? []).map((metric) => {
    const before = earlier
      .flatMap((run) => run.result?.metrics ?? [])
      .find((entry) => entry.label === metric.label);
    if (!before) return { ...metric, change: null };
    const difference = metric.value - before.value;
    return {
      ...metric,
      change: {
        direction: difference > 0 ? "up" : difference < 0 ? "down" : "same",
        percent:
          before.value === 0 ? null : Math.round((difference / Math.abs(before.value)) * 1000) / 10,
      },
    };
  });
}

/**
 * Per bot, its routine runs started in the seven days before `now`, how many need attention,
 * and the newest headline among them. The nightly memory tidy-up is housekeeping and is left
 * out; bots with no runs this week are left out too.
 */
export function botWeekSummaries(
  bots: readonly Bot[],
  definitions: readonly AutomationDefinition[],
  runs: readonly AutomationRun[],
  now: Date,
): BotWeek[] {
  const since = now.getTime() - WEEK_MS;
  return bots.flatMap((bot) => {
    const tidyIds = new Set(
      botRoutinesOf(definitions, bot)
        .filter(isTidyRoutine)
        .map((definition) => definition.id as string),
    );
    const week = runs
      .filter(
        (run) =>
          run.projectId === bot.projectId &&
          !tidyIds.has(run.automationId) &&
          run.startedAt !== null &&
          Date.parse(run.startedAt) >= since,
      )
      .toSorted(newestFirst);
    if (week.length === 0) return [];
    return [
      {
        bot,
        runs: week.length,
        attention: week.filter((run) => run.result?.outcome === "needs-attention").length,
        headline: week.find((run) => run.result?.headline)?.result?.headline ?? null,
      },
    ];
  });
}
