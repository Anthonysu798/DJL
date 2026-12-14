import {
  AutomationCancelRunInput,
  AutomationCancelRunResult,
  AutomationArchiveRunInput,
  AutomationCreateInput,
  AutomationDefinition,
  AutomationDeleteInput,
  AutomationId,
  AutomationListInput,
  AutomationListResult,
  AutomationMarkRunReadInput,
  AutomationRunActionResult,
  AutomationRunNowInput,
  AutomationRunNowResult,
  AutomationStreamEvent,
  AutomationUpdateInput,
  AutomationWebhookDisableInput,
  AutomationWebhookEnableInput,
  AutomationWebhookEnableResult,
  AutomationWebhookStatus,
  AutomationWebhookStatusInput,
  ThreadId,
} from "@djl/contracts";
import { ServiceMap } from "effect";
import type { Effect, Option, Stream } from "effect";

import type { AutomationServiceError } from "../Errors.ts";

export interface AutomationServiceShape {
  readonly list: (
    input?: AutomationListInput,
  ) => Effect.Effect<AutomationListResult, AutomationServiceError>;
  readonly create: (
    input: AutomationCreateInput,
  ) => Effect.Effect<AutomationDefinition, AutomationServiceError>;
  readonly update: (
    input: AutomationUpdateInput,
  ) => Effect.Effect<AutomationDefinition, AutomationServiceError>;
  readonly delete: (input: AutomationDeleteInput) => Effect.Effect<void, AutomationServiceError>;
  /**
   * Makes the automation ask before acting (`approval-required`). Only lowers its access, so it
   * skips the schedule and heartbeat checks a full update re-runs: a routine that no longer
   * passes them can still be made safer. A no-op when it already asks.
   */
  readonly restrictRuntimeMode: (input: {
    readonly id: AutomationId;
  }) => Effect.Effect<AutomationDefinition, AutomationServiceError>;
  /**
   * `externalInput` is text sent to the routine's link, or the details of its event
   * (`externalSource: "event"`). It is appended to the prompt as data for this run only; the
   * stored automation is unchanged.
   */
  readonly runNow: (
    input: AutomationRunNowInput & {
      readonly externalInput?: string;
      readonly externalSource?: "webhook" | "event";
    },
  ) => Effect.Effect<AutomationRunNowResult, AutomationServiceError>;
  /** Makes a new secret link (retiring any earlier one) and returns its token, once. */
  readonly enableWebhook: (
    input: AutomationWebhookEnableInput,
  ) => Effect.Effect<AutomationWebhookEnableResult, AutomationServiceError>;
  readonly disableWebhook: (
    input: AutomationWebhookDisableInput,
  ) => Effect.Effect<void, AutomationServiceError>;
  readonly webhookStatus: (
    input: AutomationWebhookStatusInput,
  ) => Effect.Effect<AutomationWebhookStatus, AutomationServiceError>;
  /** The live automation a link token belongs to, if any, and whether it is paused. */
  readonly resolveWebhookToken: (
    token: string,
  ) => Effect.Effect<
    Option.Option<{ readonly automationId: AutomationId; readonly enabled: boolean }>,
    AutomationServiceError
  >;
  readonly cancelRun: (
    input: AutomationCancelRunInput,
  ) => Effect.Effect<AutomationCancelRunResult, AutomationServiceError>;
  readonly markRunRead: (
    input: AutomationMarkRunReadInput,
  ) => Effect.Effect<AutomationRunActionResult, AutomationServiceError>;
  readonly archiveRun: (
    input: AutomationArchiveRunInput,
  ) => Effect.Effect<AutomationRunActionResult, AutomationServiceError>;
  readonly runDueOnce: (input?: {
    readonly now?: string;
    readonly limit?: number;
    readonly leaseOwnerId?: string;
  }) => Effect.Effect<ReadonlyArray<AutomationRunNowResult>, AutomationServiceError>;
  /**
   * Reconcile a single automation-owned thread's latest turn outcome into its run
   * (succeeded / failed / interrupted / waiting-for-approval). Safe to call repeatedly.
   */
  readonly reconcileThread: (input: {
    readonly threadId: ThreadId;
  }) => Effect.Effect<void, AutomationServiceError>;
  /** Reconcile every in-flight run against its thread state (scheduler backstop). */
  readonly reconcileActiveRuns: () => Effect.Effect<void, AutomationServiceError>;
  /** Recover runs orphaned by a crash/restart, closing or re-reconciling them. */
  readonly recoverPendingRuns: () => Effect.Effect<void, AutomationServiceError>;
  readonly streamEvents: Stream.Stream<AutomationStreamEvent, never, never>;
}

export class AutomationService extends ServiceMap.Service<
  AutomationService,
  AutomationServiceShape
>()("djl/automation/Services/AutomationService") {}
