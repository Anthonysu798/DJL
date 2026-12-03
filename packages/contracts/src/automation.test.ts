import { assert, it } from "@effect/vitest";
import { Effect, Schema } from "effect";

import {
  AutomationCreateInput,
  AutomationDefinition,
  AutomationCompletionPolicy,
  AutomationRun,
  AutomationRunResult,
  AutomationSchedule,
  AutomationRunStatus,
  AutomationStreamEvent,
  AutomationTrigger,
  AutomationWebhookEnableInput,
  DEFAULT_AUTOMATION_RUNTIME_MODE,
  DEFAULT_AUTOMATION_STOP_CONFIDENCE_THRESHOLD,
} from "./automation";

const decode = <S extends Schema.Top>(
  schema: S,
  input: unknown,
): Effect.Effect<Schema.Schema.Type<S>, Schema.SchemaError, never> =>
  Schema.decodeUnknownEffect(schema as never)(input) as Effect.Effect<
    Schema.Schema.Type<S>,
    Schema.SchemaError,
    never
  >;

it.effect("defaults automation runtime mode to approval-required", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationCreateInput, {
      name: "Nightly maintenance",
      projectId: "project-1",
      prompt: "Check for stale dependencies.",
      schedule: { type: "manual" },
      modelSelection: {
        provider: "opencode",
        model: "openai/gpt-5-codex",
      },
    });

    assert.strictEqual(DEFAULT_AUTOMATION_RUNTIME_MODE, "approval-required");
    assert.strictEqual(parsed.runtimeMode, "approval-required");
    assert.strictEqual(parsed.minimumIntervalSeconds, 60);
    assert.strictEqual(parsed.maxRuntimeSeconds, 60 * 60);
    assert.deepStrictEqual(parsed.retryPolicy, { type: "none" });
    assert.strictEqual(parsed.misfirePolicy, "coalesce");
    assert.deepStrictEqual(parsed.completionPolicy, { type: "none" });
    assert.deepStrictEqual(parsed.acknowledgedRisks, []);
  }),
);

it.effect("decodes legacy automation definitions without completion policies", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationDefinition, {
      id: "automation-legacy",
      projectId: "project-1",
      sourceThreadId: null,
      name: "Legacy automation",
      prompt: "Check the PR.",
      schedule: { type: "manual" },
      enabled: true,
      nextRunAt: null,
      modelSelection: {
        provider: "codex",
        model: "gpt-5-codex",
      },
      runtimeMode: "approval-required",
      interactionMode: "default",
      worktreeMode: "auto",
      mode: "heartbeat",
      targetThreadId: "thread-1",
      maxIterations: null,
      stopOnError: true,
      minimumIntervalSeconds: 60,
      maxRuntimeSeconds: 3600,
      retryPolicy: { type: "none" },
      misfirePolicy: "coalesce",
      acknowledgedRisks: [],
      iterationCount: 0,
      createdAt: "2026-06-16T10:00:00.000Z",
      updatedAt: "2026-06-16T10:00:00.000Z",
      archivedAt: null,
    });

    assert.deepStrictEqual(parsed.completionPolicy, { type: "none" });
    assert.strictEqual(parsed.completionPolicyVersion, 0);
    assert.strictEqual(parsed.completionPolicyUpdatedAt, "1970-01-01T00:00:00.000Z");
  }),
);

it.effect("accepts AI-evaluated automation completion policies", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationCompletionPolicy, {
      type: "ai-evaluated",
      stopWhen: "the PR is ready to merge",
      confidenceThreshold: DEFAULT_AUTOMATION_STOP_CONFIDENCE_THRESHOLD,
    });

    assert.strictEqual(parsed.type, "ai-evaluated");
    if (parsed.type !== "ai-evaluated") {
      assert.fail("Expected AI-evaluated completion policy.");
    }
    assert.strictEqual(parsed.confidenceThreshold, DEFAULT_AUTOMATION_STOP_CONFIDENCE_THRESHOLD);
  }),
);

it.effect("accepts automation runs with immutable permission snapshots", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationRun, {
      id: "run-1",
      automationId: "automation-1",
      projectId: "project-1",
      threadId: "thread-1",
      trigger: { type: "manual" },
      status: "running",
      scheduledFor: "2026-06-16T10:00:00.000Z",
      claimedBy: "server-1",
      claimedAt: "2026-06-16T10:00:01.000Z",
      leaseExpiresAt: "2026-06-16T10:01:01.000Z",
      startedAt: "2026-06-16T10:00:02.000Z",
      finishedAt: null,
      threadCreateCommandId: "automation:run-1:thread-create",
      turnStartCommandId: "automation:run-1:turn-start",
      messageId: "automation:run-1:message",
      error: null,
      result: null,
      permissionSnapshot: {
        provider: "codex",
        modelSelection: {
          provider: "codex",
          model: "gpt-5-codex",
        },
        completionPolicyVersion: 7,
        runtimeMode: "approval-required",
        interactionMode: "default",
        worktreeMode: "worktree",
        allowedCapabilities: ["send-turn"],
        createdAt: "2026-06-16T10:00:00.000Z",
      },
      createdAt: "2026-06-16T10:00:00.000Z",
      updatedAt: "2026-06-16T10:00:02.000Z",
    });

    assert.strictEqual(parsed.permissionSnapshot.runtimeMode, "approval-required");
    assert.strictEqual(parsed.permissionSnapshot.completionPolicyVersion, 7);
    assert.strictEqual(parsed.status, "running");
  }),
);

it.effect("records webhook-started runs and still reads manual and scheduled ones", () =>
  Effect.gen(function* () {
    for (const type of ["webhook", "manual", "scheduled"] as const) {
      const parsed = yield* decode(AutomationTrigger, { type });
      assert.strictEqual(parsed.type, type);
    }
    const unknown = yield* Effect.exit(decode(AutomationTrigger, { type: "email" }));
    assert.strictEqual(unknown._tag, "Failure");
  }),
);

it.effect("accepts one-shot automation schedules", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationSchedule, {
      type: "once",
      runAt: "2026-06-19T10:00:15.000Z",
    });

    assert.strictEqual(parsed.type, "once");
  }),
);

it.effect("rejects invalid one-shot timestamps", () =>
  Effect.gen(function* () {
    const result = yield* Effect.exit(
      decode(AutomationSchedule, {
        type: "once",
        runAt: "tomorrow",
      }),
    );

    assert.strictEqual(result._tag, "Failure");
  }),
);

it.effect("accepts legacy UTC and timezone-aware wall-clock schedules", () =>
  Effect.gen(function* () {
    const legacy = yield* decode(AutomationSchedule, {
      type: "daily",
      timeOfDay: "09:00",
    });
    const timezoneAware = yield* decode(AutomationSchedule, {
      type: "weekly",
      dayOfWeek: 1,
      timeOfDay: "09:00",
      timezone: "Europe/Rome",
    });
    const cron = yield* decode(AutomationSchedule, {
      type: "cron",
      expression: "0 9 * * *",
      timezone: "Europe/Rome",
    });

    assert.strictEqual(legacy.type, "daily");
    assert.strictEqual(timezoneAware.type, "weekly");
    assert.strictEqual(cron.type, "cron");
  }),
);

it.effect("accepts typed automation run results", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationRunResult, {
      outcome: "needs-attention",
      summary: "Approval required.",
      severity: "warning",
      unread: true,
      archivedAt: null,
    });

    assert.strictEqual(parsed.outcome, "needs-attention");
    assert.strictEqual(parsed.unread, true);
  }),
);

it.effect("accepts automation run result completion evaluations", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationRunResult, {
      outcome: "no-findings",
      summary: "Stopped: PR is ready.",
      severity: "info",
      unread: true,
      archivedAt: null,
      completionEvaluation: {
        stopMatched: true,
        confidence: 0.94,
        reason: "The assistant says the PR is ready.",
      },
    });

    assert.strictEqual(parsed.completionEvaluation?.stopMatched, true);
  }),
);

it.effect("accepts a reported headline and metrics on a run result", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationRunResult, {
      outcome: "findings",
      summary: "Three new leads came in.",
      severity: "info",
      headline: "3 new leads, 1 overdue invoice",
      metrics: [
        { label: "New leads", value: 3 },
        { label: "Revenue", value: 1250.5, unit: "USD" },
      ],
      unread: true,
      archivedAt: null,
    });

    assert.strictEqual(parsed.headline, "3 new leads, 1 overdue invoice");
    assert.strictEqual(parsed.metrics?.[1]?.unit, "USD");
  }),
);

it.effect("rejects run results with too many metrics or a long headline", () =>
  Effect.gen(function* () {
    const base = { outcome: "findings", summary: null, unread: true, archivedAt: null };
    const tooMany = yield* Effect.exit(
      decode(AutomationRunResult, {
        ...base,
        metrics: Array.from({ length: 9 }, (_, index) => ({ label: `m${index}`, value: index })),
      }),
    );
    const longHeadline = yield* Effect.exit(
      decode(AutomationRunResult, { ...base, headline: "x".repeat(121) }),
    );
    const notANumber = yield* Effect.exit(
      decode(AutomationRunResult, { ...base, metrics: [{ label: "Leads", value: Number.NaN }] }),
    );
    assert.strictEqual(tooMany._tag, "Failure");
    assert.strictEqual(longHeadline._tag, "Failure");
    assert.strictEqual(notANumber._tag, "Failure");
  }),
);

it.effect("rejects invalid automation result outcomes", () =>
  Effect.gen(function* () {
    const result = yield* Effect.exit(
      decode(AutomationRunResult, {
        outcome: "surprise",
        summary: "Nope",
        unread: true,
        archivedAt: null,
      }),
    );
    assert.strictEqual(result._tag, "Failure");
  }),
);

it.effect("rejects unknown automation run status values", () =>
  Effect.gen(function* () {
    const result = yield* Effect.exit(decode(AutomationRunStatus, "unknown"));
    assert.strictEqual(result._tag, "Failure");
  }),
);

it.effect("accepts automation stream run updates", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationStreamEvent, {
      type: "run-upserted",
      run: {
        id: "run-1",
        automationId: "automation-1",
        projectId: "project-1",
        threadId: null,
        trigger: { type: "scheduled" },
        status: "pending",
        scheduledFor: "2026-06-16T10:00:00.000Z",
        claimedBy: null,
        claimedAt: null,
        leaseExpiresAt: null,
        startedAt: null,
        finishedAt: null,
        threadCreateCommandId: null,
        turnStartCommandId: null,
        messageId: null,
        error: null,
        result: null,
        permissionSnapshot: {
          provider: "codex",
          modelSelection: {
            provider: "codex",
            model: "gpt-5-codex",
          },
          runtimeMode: "approval-required",
          interactionMode: "default",
          worktreeMode: "worktree",
          allowedCapabilities: ["send-turn"],
          createdAt: "2026-06-16T10:00:00.000Z",
        },
        createdAt: "2026-06-16T10:00:00.000Z",
        updatedAt: "2026-06-16T10:00:00.000Z",
      },
    });

    assert.strictEqual(parsed.type, "run-upserted");
  }),
);

it.effect("turning on a routine's link needs the outside-input acknowledgement", () =>
  Effect.gen(function* () {
    const parsed = yield* decode(AutomationWebhookEnableInput, {
      id: "automation-1",
      acknowledgeOutsideInput: true,
    });
    assert.strictEqual(parsed.acknowledgeOutsideInput, true);

    const missing = yield* Effect.exit(
      decode(AutomationWebhookEnableInput, { id: "automation-1" }),
    );
    assert.strictEqual(missing._tag, "Failure");
    const declined = yield* Effect.exit(
      decode(AutomationWebhookEnableInput, { id: "automation-1", acknowledgeOutsideInput: false }),
    );
    assert.strictEqual(declined._tag, "Failure");
  }),
);
