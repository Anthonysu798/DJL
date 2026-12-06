import { RuntimeTurnTiming, type RuntimeTurnTimingHook, type TurnId } from "@djl/contracts";
import { Option, Schema } from "effect";

const decodeTiming = Schema.decodeUnknownOption(RuntimeTurnTiming);

/** Each turn's start timing, from the completed activity its harness reported it on. */
export function replyTimingsByTurnId(
  activities: ReadonlyArray<{ kind: string; turnId: string | null; payload: unknown }>,
): Map<TurnId, RuntimeTurnTiming> {
  const timings = new Map<TurnId, RuntimeTurnTiming>();
  for (const activity of activities) {
    if (activity.kind !== "turn.completed" || !activity.turnId) continue;
    const payload = activity.payload as { timing?: unknown } | null;
    if (payload?.timing === undefined) continue;
    const timing = Option.getOrUndefined(decodeTiming(payload.timing));
    if (timing) timings.set(activity.turnId as TurnId, timing);
  }
  return timings;
}

export interface ReplyTimingPhases {
  /** From sending the message to the first streamed token, when one came. */
  startedMs: number | undefined;
  doneMs: number;
  /** DJL's own work: before asking for the CLI, and after it was ready until the message went. */
  djlMs: number;
  /** Starting the CLI, up to its startup hooks (or until it was ready). */
  startupMs: number;
  /** Waiting for the CLI's startup hooks. */
  hooksMs: number;
  /** The CLI preparing its first turn after it got the message (Claude: MCP servers connecting). */
  preparingMs: number;
  /** From the CLI beginning the turn to its first token. */
  modelMs: number | undefined;
  /** The slowest startup hook, when this reply waited for the CLI to start. */
  slowestHook: RuntimeTurnTimingHook | undefined;
}

const atLeastZero = (ms: number) => Math.max(0, ms);

/** Where a reply's wait went. Work done before the message was sent counts as nothing. */
export function replyTimingPhases(timing: RuntimeTurnTiming): ReplyTimingPhases {
  const turnFrom = Math.max(timing.sentMs, timing.preparedMs ?? timing.sentMs);
  const preparingMs = turnFrom - timing.sentMs;
  const modelMs =
    timing.firstTokenMs === undefined ? undefined : atLeastZero(timing.firstTokenMs - turnFrom);
  if (timing.sessionMs === undefined)
    return {
      startedMs: timing.firstTokenMs,
      doneMs: timing.doneMs,
      djlMs: atLeastZero(timing.sentMs),
      startupMs: 0,
      hooksMs: 0,
      preparingMs,
      modelMs,
      slowestHook: undefined,
    };
  const session = atLeastZero(timing.sessionMs);
  const ready = Math.max(session, timing.readyMs ?? session);
  const hooksFrom = Math.min(ready, Math.max(session, timing.hooksMs ?? ready));
  return {
    startedMs: timing.firstTokenMs,
    doneMs: timing.doneMs,
    djlMs: session + atLeastZero(timing.sentMs - ready),
    startupMs: hooksFrom - session,
    hooksMs: ready - hooksFrom,
    preparingMs,
    modelMs,
    slowestHook: ready > session ? timing.hooks?.[0] : undefined,
  };
}

export interface StartupHookSummary {
  source: RuntimeTurnTimingHook["source"];
  name: string | undefined;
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
      return timing.readyMs === undefined || from === undefined ? [] : [timing.readyMs - from];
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
    medianStartupMs: lengths.length ? lengths[Math.floor(lengths.length / 2)] : undefined,
    hooks: [...byHook.values()]
      .map(({ hook, ms }) => ({
        source: hook.source,
        name: hook.name,
        runs: ms.length,
        averageMs: Math.round(ms.reduce((sum, value) => sum + value, 0) / ms.length),
        slowestMs: Math.max(...ms),
      }))
      .toSorted((a, b) => b.averageMs - a.averageMs),
  };
}
