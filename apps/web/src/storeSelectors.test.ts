import { describe, expect, it } from "vitest";

import type { MessageId, ProjectId, ThreadId } from "@djl/contracts";

import type { AppState } from "./store";
import {
  createAllThreadsMessagelessSelector,
  createThreadExistsSelector,
  createThreadProjectIdSelector,
  createThreadShellSelector,
  createThreadShellsSelector,
  createThreadWorkspaceMetadataSelector,
} from "./storeSelectors";
import type { Thread, ThreadShell } from "./types";

const threadIdA = "thread-a" as ThreadId;
const threadIdB = "thread-b" as ThreadId;
const messageId = "message-1" as MessageId;
const projectId = "project-1" as ProjectId;

const shellA = { id: threadIdA, projectId, title: "A" } as ThreadShell;
const shellB = { id: threadIdB, projectId, title: "B" } as ThreadShell;

interface TestStateSlices {
  threadIds?: readonly ThreadId[];
  threadShellById?: Readonly<Record<string, ThreadShell>>;
  messageIdsByThreadId?: Readonly<Record<string, readonly MessageId[]>>;
}

function makeState(slices: TestStateSlices): AppState {
  return {
    threadIds: slices.threadIds ?? [],
    threadShellById: slices.threadShellById ?? {},
    messageIdsByThreadId: slices.messageIdsByThreadId ?? {},
  } as unknown as AppState;
}

describe("createThreadShellsSelector", () => {
  it("returns shells in threadIds order", () => {
    const selectShells = createThreadShellsSelector();
    const state = makeState({
      threadIds: [threadIdB, threadIdA],
      threadShellById: { [threadIdA]: shellA, [threadIdB]: shellB },
    });

    expect(selectShells(state).map((shell) => shell.id)).toEqual([threadIdB, threadIdA]);
  });

  it("stays reference-stable when unrelated state changes (e.g. streaming messages)", () => {
    const selectShells = createThreadShellsSelector();
    const threadIds = [threadIdA];
    const threadShellById = { [threadIdA]: shellA };

    const before = selectShells(makeState({ threadIds, threadShellById }));
    const after = selectShells(
      makeState({
        threadIds,
        threadShellById,
        messageIdsByThreadId: { [threadIdA]: [messageId] },
      }),
    );

    expect(after).toBe(before);
  });

  it("returns a new array when shells change", () => {
    const selectShells = createThreadShellsSelector();
    const threadIds = [threadIdA];

    const before = selectShells(makeState({ threadIds, threadShellById: { [threadIdA]: shellA } }));
    const after = selectShells(
      makeState({
        threadIds,
        threadShellById: { [threadIdA]: { ...shellA, title: "renamed" } },
      }),
    );

    expect(after).not.toBe(before);
    expect(after[0]?.title).toBe("renamed");
  });
});

describe("createAllThreadsMessagelessSelector", () => {
  it("is vacuously true with no threads", () => {
    const selectMessageless = createAllThreadsMessagelessSelector();
    expect(selectMessageless(makeState({}))).toBe(true);
  });

  it("is true when every thread has no message ids", () => {
    const selectMessageless = createAllThreadsMessagelessSelector();
    const state = makeState({
      threadIds: [threadIdA, threadIdB],
      messageIdsByThreadId: { [threadIdA]: [] },
    });
    expect(selectMessageless(state)).toBe(true);
  });

  it("is false once any thread has a message", () => {
    const selectMessageless = createAllThreadsMessagelessSelector();
    const state = makeState({
      threadIds: [threadIdA, threadIdB],
      messageIdsByThreadId: { [threadIdB]: [messageId] },
    });
    expect(selectMessageless(state)).toBe(false);
  });
});

describe("thread shell route selectors", () => {
  it("resolve existence and project id without reading detail slices", () => {
    const state = makeState({
      threadIds: [threadIdA],
      threadShellById: { [threadIdA]: shellA },
    });
    Object.defineProperty(state, "messageIdsByThreadId", {
      get() {
        throw new Error("detail messages should not be read");
      },
    });

    expect(createThreadExistsSelector(threadIdA)(state)).toBe(true);
    expect(createThreadProjectIdSelector(threadIdA)(state)).toBe(projectId);
  });

  it("keeps workspace metadata stable while streaming messages change", () => {
    const selectWorkspaceMetadata = createThreadWorkspaceMetadataSelector(threadIdA);
    const threadIds = [threadIdA];
    const threadShellById = {
      [threadIdA]: {
        ...shellA,
        envMode: "worktree" as const,
        worktreePath: "/repo/.worktrees/feature",
      },
    };

    const before = selectWorkspaceMetadata(makeState({ threadIds, threadShellById }));
    const after = selectWorkspaceMetadata(
      makeState({
        threadIds,
        threadShellById,
        messageIdsByThreadId: { [threadIdA]: [messageId] },
      }),
    );

    expect(after).toBe(before);
    expect(after).toEqual({
      envMode: "worktree",
      worktreePath: "/repo/.worktrees/feature",
    });
  });
});

describe("createThreadShellSelector", () => {
  it("keeps the shell while a streamed reply only moves updatedAt", () => {
    const selectShell = createThreadShellSelector(threadIdA);
    const threadIds = [threadIdA];
    const before = selectShell(
      makeState({ threadIds, threadShellById: { [threadIdA]: { ...shellA, updatedAt: "t1" } } }),
    );
    const after = selectShell(
      makeState({ threadIds, threadShellById: { [threadIdA]: { ...shellA, updatedAt: "t2" } } }),
    );

    expect(after).toBe(before);
  });

  it("returns a new shell when keys are swapped at the same count", () => {
    const selectShell = createThreadShellSelector(threadIdA);
    const threadIds = [threadIdA];
    const before = selectShell(
      makeState({
        threadIds,
        threadShellById: { [threadIdA]: { ...shellA, notes: "old", updatedAt: "t1" } },
      }),
    );
    const after = selectShell(
      makeState({
        threadIds,
        threadShellById: {
          // An explicit undefined is outside the type; the store never writes one today.
          [threadIdA]: {
            ...shellA,
            hasPendingApprovals: undefined,
            updatedAt: "t2",
          } as unknown as ThreadShell,
        },
      }),
    );

    expect(after).not.toBe(before);
    expect(after).not.toHaveProperty("notes");
  });

  it.each([
    ["title", "renamed"],
    ["branch", "feature/x"],
    ["worktreePath", "/repo/.worktrees/x"],
    ["modelSelection", { provider: "codex", model: "gpt-5-codex" }],
    ["isPinned", true],
    ["archivedAt", "2026-12-06T00:00:00.000Z"],
  ] as const)("returns a new shell when %s changes", (field, value) => {
    const selectShell = createThreadShellSelector(threadIdA);
    const threadIds = [threadIdA];
    const initial = {
      ...shellA,
      branch: null,
      worktreePath: null,
      modelSelection: { provider: "codex", model: "gpt-5-codex" },
      isPinned: false,
      archivedAt: null,
    } as ThreadShell;
    const before = selectShell(makeState({ threadIds, threadShellById: { [threadIdA]: initial } }));
    const after = selectShell(
      makeState({ threadIds, threadShellById: { [threadIdA]: { ...initial, [field]: value } } }),
    );

    expect(after).not.toBe(before);
    expect(after?.[field]).toBe(value);
  });

  it("falls back to the full thread when the shell map has no entry", () => {
    const thread = { ...shellA, updatedAt: "t1", messages: [] } as unknown as Thread;
    const state = { ...makeState({}), threads: [thread] } as AppState;

    const { updatedAt: _updatedAt, ...expected } = thread;
    expect(createThreadShellSelector(threadIdA)(state)).toEqual(expected);
    expect(createThreadShellSelector(null)(state)).toBeUndefined();
  });
});
