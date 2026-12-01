import {
  CommandId,
  EventId,
  MessageId,
  PROVIDER_HANDOFF_ACTIVITY_KIND,
  ProjectId,
  ThreadId,
  TurnId,
  type ModelSelection,
  type OrchestrationCommand,
  type OrchestrationEvent,
  type OrchestrationReadModel,
  type OrchestrationThread,
} from "@djl/contracts";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";

import { decideOrchestrationCommand } from "./decider.ts";
import { createEmptyReadModel, projectEvent } from "./projector.ts";

const now = "2026-12-01T10:00:00.000Z";
const later = "2026-12-01T10:05:00.000Z";
const threadId = ThreadId.makeUnsafe("thread-switch");
const codex: ModelSelection = { provider: "codex", model: "gpt-5-codex" };
const claude: ModelSelection = { provider: "claudeAgent", model: "claude-opus-4-6" };

const baseEvent = {
  occurredAt: now,
  causationEventId: null,
  correlationId: null,
  metadata: {},
} as const;

async function readModelWith(
  patch: Partial<OrchestrationThread> = {},
  modelSelection: ModelSelection = codex,
): Promise<OrchestrationReadModel> {
  const projectId = ProjectId.makeUnsafe("project-switch");
  const withProject = await Effect.runPromise(
    projectEvent(createEmptyReadModel(now), {
      ...baseEvent,
      sequence: 1,
      eventId: EventId.makeUnsafe("event-project"),
      aggregateKind: "project",
      aggregateId: projectId,
      type: "project.created",
      commandId: CommandId.makeUnsafe("command-project"),
      payload: {
        projectId,
        kind: "project",
        title: "Switch",
        workspaceRoot: "/tmp/djl-switch",
        defaultModelSelection: null,
        scripts: [],
        createdAt: now,
        updatedAt: now,
      },
    }),
  );
  const withThread = await Effect.runPromise(
    projectEvent(withProject, {
      ...baseEvent,
      sequence: 2,
      eventId: EventId.makeUnsafe("event-thread"),
      aggregateKind: "thread",
      aggregateId: threadId,
      type: "thread.created",
      commandId: CommandId.makeUnsafe("command-thread"),
      payload: {
        threadId,
        projectId,
        title: "Switch",
        modelSelection,
        runtimeMode: "full-access",
        interactionMode: "default",
        branch: null,
        worktreePath: null,
        handoff: null,
        createdAt: now,
        updatedAt: now,
      },
    }),
  );
  return {
    ...withThread,
    // eslint-disable-next-line oxc/no-map-spread -- Keep caller-owned records immutable.
    threads: withThread.threads.map((thread) => ({ ...thread, ...patch })),
  };
}

const startedThread: Partial<OrchestrationThread> = {
  messages: [
    {
      id: MessageId.makeUnsafe("message-1"),
      role: "user",
      text: "hi",
      turnId: null,
      streaming: false,
      source: "native",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: MessageId.makeUnsafe("message-2"),
      role: "assistant",
      text: "hello",
      turnId: TurnId.makeUnsafe("turn-1"),
      streaming: false,
      source: "native",
      createdAt: now,
      updatedAt: now,
    },
  ],
  session: {
    threadId,
    status: "ready",
    providerName: "codex",
    runtimeMode: "full-access",
    activeTurnId: null,
    lastError: null,
    updatedAt: now,
  },
};

function turnStart(
  overrides: Partial<Extract<OrchestrationCommand, { type: "thread.turn.start" }>> = {},
): Extract<OrchestrationCommand, { type: "thread.turn.start" }> {
  return {
    type: "thread.turn.start",
    commandId: CommandId.makeUnsafe("command-turn"),
    threadId,
    message: {
      messageId: MessageId.makeUnsafe("message-3"),
      role: "user",
      text: "What was my first message?",
      attachments: [],
    },
    modelSelection: claude,
    runtimeMode: "full-access",
    interactionMode: "default",
    createdAt: later,
    ...overrides,
  };
}

async function decide(readModel: OrchestrationReadModel, command: OrchestrationCommand) {
  const result = await Effect.runPromise(decideOrchestrationCommand({ readModel, command }));
  return (Array.isArray(result) ? result : [result]) as ReadonlyArray<
    Omit<OrchestrationEvent, "sequence">
  >;
}

async function decideError(readModel: OrchestrationReadModel, command: OrchestrationCommand) {
  return Effect.runPromise(
    decideOrchestrationCommand({ readModel, command }).pipe(
      Effect.match({
        onFailure: (error) => String((error as { detail?: string }).detail ?? error),
        onSuccess: () => null,
      }),
    ),
  );
}

describe("in-thread provider switch", () => {
  it("records the switch, the divider, the message and the turn in order", async () => {
    const events = await decide(await readModelWith(startedThread), turnStart());
    expect(events.map((event) => event.type)).toEqual([
      "thread.meta-updated",
      "thread.activity-appended",
      "thread.message-sent",
      "thread.turn-start-requested",
    ]);
    const [meta, activity, , turn] = events;
    expect(meta?.payload).toMatchObject({
      threadId,
      modelSelection: claude,
      handoff: {
        sourceThreadId: threadId,
        sourceProvider: "codex",
        sourceModelSelection: codex,
        importedAt: later,
        bootstrapStatus: "pending",
        mode: "in-place",
        switchId: expect.any(String),
      },
    });
    expect(activity?.payload).toMatchObject({
      threadId,
      activity: {
        kind: PROVIDER_HANDOFF_ACTIVITY_KIND,
        tone: "info",
        turnId: null,
        createdAt: later,
        payload: { from: codex, to: claude, messageId: "message-3" },
      },
    });
    // Full access becomes Claude's equivalent bypass mode.
    expect(turn?.payload).toMatchObject({
      modelSelection: claude,
      runtimeMode: "bypass-permissions",
    });
  });

  it("does not switch on the first turn or for the same provider", async () => {
    const firstTurn = await decide(await readModelWith(), turnStart());
    expect(firstTurn.map((event) => event.type)).toEqual([
      "thread.message-sent",
      "thread.turn-start-requested",
    ]);
    const sameProvider = await decide(
      await readModelWith(startedThread),
      turnStart({ modelSelection: { provider: "codex", model: "gpt-5.2" } }),
    );
    expect(sameProvider.map((event) => event.type)).toEqual([
      "thread.message-sent",
      "thread.turn-start-requested",
    ]);
  });

  it.each([
    [
      "the session is running",
      {
        session: {
          ...startedThread.session!,
          status: "running" as const,
          activeTurnId: TurnId.makeUnsafe("turn-2"),
        },
      },
    ],
    [
      "the latest turn is running",
      {
        latestTurn: {
          turnId: TurnId.makeUnsafe("turn-2"),
          state: "running" as const,
          requestedAt: now,
          startedAt: now,
          completedAt: null,
          assistantMessageId: null,
        },
      },
    ],
    [
      "a message is streaming",
      {
        messages: [
          ...startedThread.messages!,
          {
            ...startedThread.messages![1]!,
            id: MessageId.makeUnsafe("message-streaming"),
            streaming: true,
          },
        ],
      },
    ],
    [
      "an approval is pending",
      {
        activities: [
          {
            id: EventId.makeUnsafe("activity-approval"),
            tone: "approval" as const,
            kind: "approval.requested",
            summary: "Run command",
            payload: { requestId: "request-1", requestKind: "command" },
            turnId: TurnId.makeUnsafe("turn-1"),
            createdAt: now,
          },
        ],
      },
    ],
    ["it is a subagent thread", { parentThreadId: ThreadId.makeUnsafe("parent") }],
  ])("rejects a switch while %s", async (_label, patch) => {
    const detail = await decideError(
      await readModelWith({ ...startedThread, ...patch }),
      turnStart(),
    );
    expect(detail).toBeTruthy();
  });

  it("rejects a switch into or out of a group chat", async () => {
    expect(
      await decideError(
        await readModelWith(startedThread),
        turnStart({ modelSelection: { provider: "group", model: "group" } }),
      ),
    ).toBeTruthy();
    expect(
      await decideError(
        await readModelWith(startedThread, { provider: "group", model: "group" }),
        turnStart(),
      ),
    ).toBeTruthy();
  });

  it("keeps the thread's provider for automation and agent turns", async () => {
    for (const dispatchOrigin of ["automation", "agent"] as const) {
      const events = await decide(
        await readModelWith(startedThread),
        turnStart({ dispatchOrigin }),
      );
      expect(events.map((event) => event.type)).toEqual([
        "thread.message-sent",
        "thread.turn-start-requested",
      ]);
      expect(events[1]?.payload).not.toHaveProperty("modelSelection");
    }
  });

  it("only switches providers by sending a message", async () => {
    const readModel = await readModelWith(startedThread);
    expect(
      await decideError(readModel, {
        type: "thread.meta.update",
        commandId: CommandId.makeUnsafe("command-meta"),
        threadId,
        modelSelection: claude,
      }),
    ).toContain("Send a message to switch provider");
    expect(
      await decideError(readModel, {
        type: "thread.message.edit-and-resend",
        commandId: CommandId.makeUnsafe("command-edit"),
        threadId,
        messageId: MessageId.makeUnsafe("message-1"),
        text: "edited",
        modelSelection: claude,
        runtimeMode: "full-access",
        interactionMode: "default",
        createdAt: later,
      }),
    ).toContain("Send a message to switch provider");
    // Same-provider model changes and not-yet-started threads stay allowed.
    expect(
      await decideError(readModel, {
        type: "thread.meta.update",
        commandId: CommandId.makeUnsafe("command-meta-same"),
        threadId,
        modelSelection: { provider: "codex", model: "gpt-5.2" },
      }),
    ).toBeNull();
    expect(
      await decideError(await readModelWith(), {
        type: "thread.meta.update",
        commandId: CommandId.makeUnsafe("command-meta-new"),
        threadId,
        modelSelection: claude,
      }),
    ).toBeNull();
  });
});
