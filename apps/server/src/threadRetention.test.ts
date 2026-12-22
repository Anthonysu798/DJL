// FILE: threadRetention.test.ts
// Purpose: Verifies inactive-thread selection without running the server loop.
// Layer: Server maintenance tests
// Exports: Vitest coverage for threadRetention helpers.

import { ProjectId, ThreadId, type OrchestrationReadModel } from "@djl/contracts";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";

import { ServerLifecycleEvents } from "./serverLifecycleEvents";
import {
  getInactiveThreadIdsForRetention,
  runThreadRetentionSweep,
  THREAD_RETENTION_UNUSED_MS,
} from "./threadRetention";

function makeReadModelThread(
  overrides: Partial<OrchestrationReadModel["threads"][number]> = {},
): OrchestrationReadModel["threads"][number] {
  return {
    id: ThreadId.makeUnsafe("thread-active"),
    projectId: ProjectId.makeUnsafe("project-1"),
    title: "Thread",
    createdAt: "2026-04-01T00:00:00.000Z",
    updatedAt: "2026-04-01T00:00:00.000Z",
    latestUserMessageAt: null,
    deletedAt: null,
    archivedAt: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    latestTurn: null,
    session: null,
    messages: [],
    proposedPlans: [],
    activities: [],
    checkpoints: [],
    ...overrides,
  } as OrchestrationReadModel["threads"][number];
}

function makeReadModel(threads: OrchestrationReadModel["threads"]): OrchestrationReadModel {
  return {
    snapshotSequence: 0,
    projects: [],
    threads,
    updatedAt: "2026-04-20T00:00:00.000Z",
  };
}

describe("thread retention", () => {
  it("selects inactive threads older than the seven-day hide window", () => {
    const nowMs = Date.parse("2026-04-20T00:00:00.000Z");
    const staleThread = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-stale"),
      latestUserMessageAt: new Date(nowMs - THREAD_RETENTION_UNUSED_MS - 1).toISOString(),
    });
    const recentThread = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-recent"),
      latestUserMessageAt: new Date(nowMs - THREAD_RETENTION_UNUSED_MS + 1).toISOString(),
    });

    expect(
      getInactiveThreadIdsForRetention(makeReadModel([staleThread, recentThread]), nowMs),
    ).toEqual([staleThread.id]);
  });

  it("does not select busy or pending threads even when they are old", () => {
    const nowMs = Date.parse("2026-04-20T00:00:00.000Z");
    const oldActivityAt = new Date(nowMs - THREAD_RETENTION_UNUSED_MS - 1).toISOString();

    expect(
      getInactiveThreadIdsForRetention(
        makeReadModel([
          makeReadModelThread({
            id: ThreadId.makeUnsafe("thread-running"),
            latestUserMessageAt: oldActivityAt,
            session: {
              threadId: ThreadId.makeUnsafe("thread-running"),
              status: "running",
              providerName: "codex",
              runtimeMode: "full-access",
              activeTurnId: null,
              lastError: null,
              updatedAt: oldActivityAt,
            },
          }),
          makeReadModelThread({
            id: ThreadId.makeUnsafe("thread-pending"),
            latestUserMessageAt: oldActivityAt,
            hasPendingUserInput: true,
          }),
        ]),
        nowMs,
      ),
    ).toEqual([]);
  });

  it("does not select pinned threads even when they are old", () => {
    const nowMs = Date.parse("2026-04-20T00:00:00.000Z");
    const oldActivityAt = new Date(nowMs - THREAD_RETENTION_UNUSED_MS - 1).toISOString();
    const pinnedThread = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-pinned"),
      isPinned: true,
      latestUserMessageAt: oldActivityAt,
    });
    const unpinnedThread = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-unpinned"),
      latestUserMessageAt: oldActivityAt,
    });

    expect(
      getInactiveThreadIdsForRetention(makeReadModel([pinnedThread, unpinnedThread]), nowMs),
    ).toEqual([unpinnedThread.id]);
  });

  it("does not select enabled heartbeat automation target threads", () => {
    const nowMs = Date.parse("2026-04-20T00:00:00.000Z");
    const oldActivityAt = new Date(nowMs - THREAD_RETENTION_UNUSED_MS - 1).toISOString();
    const heartbeatTarget = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-heartbeat-target"),
      latestUserMessageAt: oldActivityAt,
    });
    const ordinaryThread = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-ordinary"),
      latestUserMessageAt: oldActivityAt,
    });

    expect(
      getInactiveThreadIdsForRetention(
        makeReadModel([heartbeatTarget, ordinaryThread]),
        nowMs,
        new Set([heartbeatTarget.id]),
      ),
    ).toEqual([ordinaryThread.id]);
  });

  it("never hides a group's chat, however long the group is unused", async () => {
    const oldActivityAt = new Date(Date.now() - THREAD_RETENTION_UNUSED_MS - 60_000).toISOString();
    const groupProjectId = ProjectId.makeUnsafe("project-group");
    const groupChat = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-group"),
      projectId: groupProjectId,
      latestUserMessageAt: oldActivityAt,
    });
    const unused = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-unused"),
      latestUserMessageAt: oldActivityAt,
    });
    const snapshot = {
      ...makeReadModel([groupChat, unused]),
      projects: [
        { id: groupProjectId, kind: "group" },
        { id: unused.projectId, kind: "project" },
      ],
    };
    const deleted: string[] = [];
    await Effect.runPromise(
      runThreadRetentionSweep(
        {
          dispatch: (command: { readonly threadId: string }) =>
            Effect.sync(() => {
              deleted.push(command.threadId);
              return { sequence: 0 };
            }),
        } as never,
        { getShellSnapshot: () => Effect.succeed(snapshot) } as never,
        { list: () => Effect.succeed({ definitions: [] }) } as never,
      ).pipe(
        Effect.provideService(ServerLifecycleEvents, {
          publish: () => Effect.succeed({} as never),
        } as never),
      ) as Effect.Effect<void, unknown, never>,
    );
    expect(deleted).toEqual([unused.id]);
  });

  it("keeps a chat brought in from another app this week even though its own dates are old", async () => {
    const oldActivityAt = new Date(Date.now() - THREAD_RETENTION_UNUSED_MS - 60_000).toISOString();
    const imported = makeReadModelThread({
      id: ThreadId.makeUnsafe("history-imported"),
      latestUserMessageAt: oldActivityAt,
      updatedAt: oldActivityAt,
    });
    const unused = makeReadModelThread({
      id: ThreadId.makeUnsafe("thread-unused"),
      latestUserMessageAt: oldActivityAt,
      updatedAt: oldActivityAt,
    });
    const deleted: string[] = [];
    await Effect.runPromise(
      runThreadRetentionSweep(
        {
          dispatch: (command: { readonly threadId: string }) =>
            Effect.sync(() => {
              deleted.push(command.threadId);
              return { sequence: 0 };
            }),
        } as never,
        { getShellSnapshot: () => Effect.succeed(makeReadModel([imported, unused])) } as never,
        { list: () => Effect.succeed({ definitions: [] }) } as never,
        Effect.succeed(new Set([imported.id])),
      ).pipe(
        Effect.provideService(ServerLifecycleEvents, {
          publish: () => Effect.succeed({} as never),
        } as never),
      ) as Effect.Effect<void, unknown, never>,
    );
    expect(deleted).toEqual([unused.id]);
  });
});
