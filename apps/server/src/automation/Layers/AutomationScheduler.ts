import { type AutomationStreamEvent } from "@djl/contracts";
import { Cause, Duration, Effect, Layer, Queue, Schedule, Stream } from "effect";

import { AutomationRepository } from "../../persistence/Services/AutomationRepository.ts";
import { AutomationEventWatcher, RETRY_MS } from "../automationEventWatcher.ts";
import { AutomationService } from "../Services/AutomationService.ts";
import {
  AutomationScheduler,
  type AutomationSchedulerShape,
} from "../Services/AutomationScheduler.ts";

const DEFAULT_AUTOMATION_SCHEDULER_INTERVAL_MS = 60_000;

function shouldWakeScheduler(event: AutomationStreamEvent): boolean {
  return (
    event.type === "definition-upserted" ||
    event.type === "definition-deleted" ||
    (event.type === "run-upserted" && event.run.result?.completionEvaluation !== undefined)
  );
}

export interface AutomationSchedulerLiveOptions {
  readonly intervalMs?: number;
}

export const makeAutomationSchedulerLive = (options?: AutomationSchedulerLiveOptions) =>
  Layer.effect(
    AutomationScheduler,
    Effect.gen(function* () {
      const automationService = yield* AutomationService;
      const automationRepository = yield* AutomationRepository;
      const intervalMs = Math.max(
        1,
        options?.intervalMs ?? DEFAULT_AUTOMATION_SCHEDULER_INTERVAL_MS,
      );

      // Each pass first reconciles in-flight runs against their thread state (a backstop for
      // any completion the event reactor missed), then starts newly-due runs.
      const runPassSafely = automationService.reconcileActiveRuns().pipe(
        Effect.flatMap(() => automationService.runDueOnce()),
        Effect.catchCause((cause) =>
          Effect.logWarning("automation scheduler pass failed", {
            cause: Cause.pretty(cause),
          }),
        ),
      );

      const nextDelayMs = () =>
        automationRepository.getEarliestNextRunAt({ now: new Date().toISOString() }).pipe(
          Effect.map((nextRunAt) => {
            if (!nextRunAt) {
              return intervalMs;
            }
            const dueInMs = Date.parse(nextRunAt) - Date.now();
            return Math.min(
              intervalMs,
              Math.max(1_000, Number.isFinite(dueInMs) ? dueInMs : intervalMs),
            );
          }),
          Effect.catch(() => Effect.succeed(intervalMs)),
        );

      // Event routines (a new file in a folder, news on GitHub) run when their event happens,
      // not on the clock above. The watcher follows the routines as they change.
      const startEventWatcher = Effect.gen(function* () {
        const watcher = new AutomationEventWatcher({
          listEventRoutines: () =>
            Effect.runPromise(
              automationService
                .list()
                .pipe(
                  Effect.map((result) =>
                    result.definitions.filter(
                      (definition) =>
                        definition.enabled &&
                        definition.archivedAt === null &&
                        definition.schedule.type === "event",
                    ),
                  ),
                ),
            ),
          fire: (automationId, text) =>
            Effect.runPromise(
              automationService
                .runNow({ automationId, externalInput: text, externalSource: "event" })
                .pipe(Effect.asVoid),
            ),
          log: (message, detail) => void Effect.runFork(Effect.logWarning(message, detail ?? {})),
        });
        yield* Effect.addFinalizer(() => Effect.sync(() => watcher.stop()));
        const reconcile = Effect.tryPromise(() => watcher.reconcile()).pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning("event routine watch failed", { cause: Cause.pretty(cause) }),
          ),
        );
        yield* reconcile;
        yield* automationService.streamEvents.pipe(
          Stream.filter(
            (event) => event.type === "definition-upserted" || event.type === "definition-deleted",
          ),
          Stream.runForEach(() => reconcile),
          Effect.forkScoped,
        );
        yield* Effect.tryPromise(() => watcher.retryWaiting()).pipe(
          Effect.ignore,
          Effect.repeat(Schedule.spaced(Duration.millis(RETRY_MS))),
          Effect.forkScoped,
        );
      });

      const start: AutomationSchedulerShape["start"] = () =>
        Effect.forkScoped(
          Effect.gen(function* () {
            // Beside the clock loop, never in front of it: a slow first look at a folder or at
            // GitHub must not hold up a routine that is due.
            yield* Effect.forkScoped(startEventWatcher);
            const wakeups = yield* Queue.sliding<void>(1);
            yield* automationService.streamEvents.pipe(
              Stream.filter(shouldWakeScheduler),
              Stream.runForEach(() => Queue.offer(wakeups, undefined).pipe(Effect.asVoid)),
              Effect.forkScoped,
            );

            while (true) {
              yield* runPassSafely;
              const delayMs = yield* nextDelayMs();
              // Definition changes can create a nearer one-shot run while we are sleeping.
              yield* Effect.sleep(Duration.millis(delayMs)).pipe(
                Effect.raceFirst(Queue.take(wakeups)),
                Effect.asVoid,
              );
            }
          }),
        ).pipe(Effect.asVoid);

      return { start } satisfies AutomationSchedulerShape;
    }),
  );

export const AutomationSchedulerLive = makeAutomationSchedulerLive();
