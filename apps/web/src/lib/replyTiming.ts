import { RuntimeTurnTiming, type RuntimeTurnTimingHook, type TurnId } from "@djl/contracts";
import { Option, Schema } from "effect";

const decodeTiming = Schema.decodeUnknownOption(RuntimeTurnTiming);

type TimedActivity = { id: string; kind: string; turnId: string | null; payload: unknown };

/**
 * Reads each turn's start timing from the completed activity its harness reported it on. The
 * same map comes back until another turn completes, so the transcript does not re-render on
 * every tool or usage update.
 */
export function createReplyTimingsReader() {
  let completedIds: string | undefined;
  let timings = new Map<TurnId, RuntimeTurnTiming>();
  return (activities: ReadonlyArray<TimedActivity>): ReadonlyMap<TurnId, RuntimeTurnTiming> => {
    const completed = activities.filter((activity) => activity.kind === "turn.completed");
    const ids = completed.map((activity) => activity.id).join("\n");
    if (ids === completedIds) return timings;
    completedIds = ids;
    timings = new Map();
    for (const activity of completed) {
      const payload = activity.payload as { timing?: unknown } | null;
      if (!activity.turnId || payload?.timing === undefined) continue;
      const timing = Option.getOrUndefined(decodeTiming(payload.timing));
      if (timing) timings.set(activity.turnId as TurnId, timing);
    }
    return timings;
  };
}

export interface ReplyTimingPhases {
  /** From sending the message to the first streamed token, when one came. */
  startedMs: number | undefined;
  doneMs: number;
  /** DJL's own work: before asking for the CLI, and after it was ready until the message went. */
  djlMs: number;
  /** Starting the CLI, up to its startup hooks (or until it was ready). */
  startupMs: number;
  /** Waiting for the CLI's startup hooks, including any that outlast its start. */
  hooksMs: number;
  /** The CLI preparing its first turn after it got the message (Claude: MCP servers connecting). */
  preparingMs: number;
  /** From the CLI beginning the turn to its first token. */
  modelMs: number | undefined;
  /** The slowest startup hook this reply waited for (not one that ran in the background). */
  slowestHook: RuntimeTurnTimingHook | undefined;
}

const atLeastZero = (ms: number) => Math.max(0, ms);

/** The slowest startup hook the CLI waited for; one that went async ran in the background. */
export const waitedHook = (timing: RuntimeTurnTiming) => timing.hooks?.find((hook) => !hook.async);

/** Where a reply's wait went. Work done before the message was sent counts as nothing. */
export function replyTimingPhases(timing: RuntimeTurnTiming): ReplyTimingPhases {
  // When the CLI began the turn.
  const began = Math.max(timing.sentMs, timing.preparedMs ?? timing.sentMs);
  const modelMs =
    timing.firstTokenMs === undefined ? undefined : atLeastZero(timing.firstTokenMs - began);
  if (timing.sessionMs === undefined)
    return {
      startedMs: timing.firstTokenMs,
      doneMs: timing.doneMs,
      djlMs: atLeastZero(timing.sentMs),
      startupMs: 0,
      hooksMs: 0,
      preparingMs: began - timing.sentMs,
      modelMs,
      slowestHook: undefined,
    };
  const session = atLeastZero(timing.sessionMs);
  const ready = Math.max(session, timing.readyMs ?? session);
  const hooksFrom = Math.min(ready, Math.max(session, timing.hooksMs ?? ready));
  // Claude runs its hooks alongside its start and waits for the rest before its first turn.
  const hooksTo = Math.min(began, Math.max(ready, timing.hooksEndMs ?? ready));
  return {
    startedMs: timing.firstTokenMs,
    doneMs: timing.doneMs,
    djlMs: session + atLeastZero(timing.sentMs - hooksTo),
    startupMs: hooksFrom - session,
    hooksMs: hooksTo - hooksFrom,
    preparingMs: began - Math.max(timing.sentMs, hooksTo),
    modelMs,
    slowestHook: hooksTo > hooksFrom ? waitedHook(timing) : undefined,
  };
}

export interface StartupHookSummary {
  source: RuntimeTurnTimingHook["source"];
  name: string | undefined;
  /** It went async: it costs CPU, but nothing waits for it. */
  background: boolean;
  runs: number;
  averageMs: number;
  slowestMs: number;
}

/** Recent CLI startups at a glance: their typical length and the hooks that slow them most. */
export function summarizeStartups(startups: ReadonlyArray<RuntimeTurnTiming>): {
  count: number;
  medianStartupMs: number | undefined;
  hooks: StartupHookSummary[];
} {
  const lengths = startups
    .flatMap((timing) => {
      const from = timing.spawnMs ?? timing.sessionMs;
      if (timing.readyMs === undefined || from === undefined) return [];
      return [Math.max(timing.readyMs, timing.hooksEndMs ?? timing.readyMs) - from];
    })
    .toSorted((a, b) => a - b);
  const byHook = new Map<string, { hook: RuntimeTurnTimingHook; ms: number[] }>();
  for (const timing of startups) {
    // One startup can run a source's hooks more than once; its slowest one is what it waited for.
    const slowest = new Map<string, RuntimeTurnTimingHook>();
    for (const hook of timing.hooks ?? []) {
      const key = `${hook.source}:${hook.name ?? ""}`;
      if ((slowest.get(key)?.ms ?? -1) < hook.ms) slowest.set(key, hook);
    }
    for (const [key, hook] of slowest) {
      const entry = byHook.get(key) ?? { hook, ms: [] };
      entry.ms.push(hook.ms);
      byHook.set(key, entry);
    }
  }
  return {
    count: startups.length,
    medianStartupMs: lengths.length
      ? (lengths[Math.floor((lengths.length - 1) / 2)]! +
          lengths[Math.floor(lengths.length / 2)]!) /
        2
      : undefined,
    hooks: [...byHook.values()]
      .map(({ hook, ms }) => ({
        source: hook.source,
        name: hook.name,
        background: hook.async === true,
        runs: ms.length,
        averageMs: Math.round(ms.reduce((sum, value) => sum + value, 0) / ms.length),
        slowestMs: Math.max(...ms),
      }))
      .toSorted((a, b) => b.averageMs - a.averageMs),
  };
}
