import { CheckpointRef, MessageId, OrchestrationProposedPlanId, TurnId } from "@djl/contracts";
import { beforeAll, describe, expect, it } from "vitest";
import {
  buildStudioOutputPathsByAssistantMessageId,
  buildTurnDiffSummaryByAssistantMessageId,
  computeMessageDurationStart,
  computeStableMessagesTimelineRows,
  deriveMessagesTimelineRows,
  deriveTerminalAssistantMessageIds,
  deriveWorkStatusKind,
  hideAgentFileCitations,
  linkAgentFileCitations,
  normalizeCompactToolLabel,
  resolveAssistantMessageCopyState,
  resolveAssistantMessageDisplayText,
  type MessagesTimelineRow,
  type StableMessagesTimelineRowsState,
  isAgentComputerToolName,
  isAgentComputerWorkEntry,
  agentComputerToolHeading,
} from "./MessagesTimeline.logic";
import { changeRendererLocale, t } from "~/i18n";
import type { TimelineEntry, WorkLogEntry } from "../../session-logic";
import type { TurnDiffSummary, WorktreeSetupSnapshot } from "../../types";

function makeSummary(
  overrides: Omit<Partial<TurnDiffSummary>, "turnId"> & { turnId: string },
): TurnDiffSummary {
  const { turnId, ...rest } = overrides;
  return {
    turnId: TurnId.makeUnsafe(turnId),
    status: "ready",
    completedAt: "2026-01-01T00:00:10Z",
    files: [{ path: "src/app.ts", kind: "modified", additions: 1, deletions: 0 }],
    checkpointRef: CheckpointRef.makeUnsafe(`checkpoint-${turnId}`),
    checkpointTurnCount: 1,
    assistantMessageId: null,
    ...rest,
  } as TurnDiffSummary;
}

describe("computeMessageDurationStart", () => {
  it("returns message createdAt when there is no preceding user message", () => {
    const result = computeMessageDurationStart([
      {
        id: "a1",
        role: "assistant",
        createdAt: "2026-01-01T00:00:05Z",
        completedAt: "2026-01-01T00:00:10Z",
      },
    ]);
    expect(result).toEqual(new Map([["a1", "2026-01-01T00:00:05Z"]]));
  });

  it("uses the user message createdAt for the first assistant response", () => {
    const result = computeMessageDurationStart([
      { id: "u1", role: "user", createdAt: "2026-01-01T00:00:00Z" },
      {
        id: "a1",
        role: "assistant",
        createdAt: "2026-01-01T00:00:30Z",
        completedAt: "2026-01-01T00:00:30Z",
      },
    ]);

    expect(result).toEqual(
      new Map([
        ["u1", "2026-01-01T00:00:00Z"],
        ["a1", "2026-01-01T00:00:00Z"],
      ]),
    );
  });

  it("uses the previous assistant completedAt for subsequent assistant responses", () => {
    const result = computeMessageDurationStart([
      { id: "u1", role: "user", createdAt: "2026-01-01T00:00:00Z" },
      {
        id: "a1",
        role: "assistant",
        createdAt: "2026-01-01T00:00:30Z",
        completedAt: "2026-01-01T00:00:30Z",
      },
      {
        id: "a2",
        role: "assistant",
        createdAt: "2026-01-01T00:00:55Z",
        completedAt: "2026-01-01T00:00:55Z",
      },
    ]);

    expect(result).toEqual(
      new Map([
        ["u1", "2026-01-01T00:00:00Z"],
        ["a1", "2026-01-01T00:00:00Z"],
        ["a2", "2026-01-01T00:00:30Z"],
      ]),
    );
  });

  it("does not advance the boundary for a streaming message without completedAt", () => {
    const result = computeMessageDurationStart([
      { id: "u1", role: "user", createdAt: "2026-01-01T00:00:00Z" },
      { id: "a1", role: "assistant", createdAt: "2026-01-01T00:00:30Z" },
      {
        id: "a2",
        role: "assistant",
        createdAt: "2026-01-01T00:00:55Z",
        completedAt: "2026-01-01T00:00:55Z",
      },
    ]);

    expect(result).toEqual(
      new Map([
        ["u1", "2026-01-01T00:00:00Z"],
        ["a1", "2026-01-01T00:00:00Z"],
        ["a2", "2026-01-01T00:00:00Z"],
      ]),
    );
  });

  it("resets the boundary on a new user message", () => {
    const result = computeMessageDurationStart([
      { id: "u1", role: "user", createdAt: "2026-01-01T00:00:00Z" },
      {
        id: "a1",
        role: "assistant",
        createdAt: "2026-01-01T00:00:30Z",
        completedAt: "2026-01-01T00:00:30Z",
      },
      { id: "u2", role: "user", createdAt: "2026-01-01T00:01:00Z" },
      {
        id: "a2",
        role: "assistant",
        createdAt: "2026-01-01T00:01:20Z",
        completedAt: "2026-01-01T00:01:20Z",
      },
    ]);

    expect(result).toEqual(
      new Map([
        ["u1", "2026-01-01T00:00:00Z"],
        ["a1", "2026-01-01T00:00:00Z"],
        ["u2", "2026-01-01T00:01:00Z"],
        ["a2", "2026-01-01T00:01:00Z"],
      ]),
    );
  });

  it("handles system messages without affecting the boundary", () => {
    const result = computeMessageDurationStart([
      { id: "u1", role: "user", createdAt: "2026-01-01T00:00:00Z" },
      { id: "s1", role: "system", createdAt: "2026-01-01T00:00:01Z" },
      {
        id: "a1",
        role: "assistant",
        createdAt: "2026-01-01T00:00:30Z",
        completedAt: "2026-01-01T00:00:30Z",
      },
    ]);

    expect(result).toEqual(
      new Map([
        ["u1", "2026-01-01T00:00:00Z"],
        ["s1", "2026-01-01T00:00:00Z"],
        ["a1", "2026-01-01T00:00:00Z"],
      ]),
    );
  });

  it("returns empty map for empty input", () => {
    expect(computeMessageDurationStart([])).toEqual(new Map());
  });
});

describe("normalizeCompactToolLabel", () => {
  it("removes trailing completion wording from command labels", () => {
    expect(normalizeCompactToolLabel("Ran command complete")).toBe("Ran command");
  });

  it("removes trailing completion wording from other labels", () => {
    expect(normalizeCompactToolLabel("Read file completed")).toBe("Read file");
  });
});

describe("computeStableMessagesTimelineRows", () => {
  type MessageTimelineRow = Extract<MessagesTimelineRow, { kind: "message" }>;
  type WorkTimelineRow = Extract<MessagesTimelineRow, { kind: "work" }>;

  it("replaces work rows when later tool metadata adds visible details", () => {
    const firstRows: MessagesTimelineRow[] = [
      {
        kind: "work",
        id: "work-group-1",
        createdAt: "2026-05-09T10:00:00.000Z",
        groupedEntries: [
          {
            id: "activity-read",
            createdAt: "2026-05-09T10:00:00.000Z",
            label: "Read",
            tone: "tool",
            itemType: "dynamic_tool_call",
            toolTitle: "Read",
          },
        ],
      },
    ];
    const first = computeStableMessagesTimelineRows(firstRows, emptyStableRows());

    const enrichedRows: MessagesTimelineRow[] = [
      {
        kind: "work",
        id: "work-group-1",
        createdAt: "2026-05-09T10:00:00.000Z",
        groupedEntries: [
          {
            id: "activity-read",
            createdAt: "2026-05-09T10:00:00.000Z",
            label: "Read",
            tone: "tool",
            itemType: "dynamic_tool_call",
            toolTitle: "Read",
            detail: "apps/server/src/orchestration/Layers/ProviderRuntimeIngestion.ts:12",
            changedFiles: ["apps/server/src/orchestration/Layers/ProviderRuntimeIngestion.ts"],
          },
        ],
      },
    ];

    const second = computeStableMessagesTimelineRows(enrichedRows, first);

    expect(second).not.toBe(first);
    expect(second.result[0]).toBe(enrichedRows[0]);
  });

  it("reuses worktree-setup rows until a step status or open state changes", () => {
    const first = computeStableMessagesTimelineRows([makeRow("active", true)], emptyStableRows());
    const unchanged = computeStableMessagesTimelineRows([makeRow("active", true)], first);
    expect(unchanged).toBe(first);

    const statusChanged = computeStableMessagesTimelineRows([makeRow("done", true)], unchanged);
    expect(statusChanged).not.toBe(unchanged);
    expect(statusChanged.result[0]).not.toBe(unchanged.result[0]);

    const openChanged = computeStableMessagesTimelineRows([makeRow("done", false)], statusChanged);
    expect(openChanged).not.toBe(statusChanged);
    expect(openChanged.result[0]).not.toBe(statusChanged.result[0]);
  });

  it("replaces work rows when the activity kind changes", () => {
    const firstRow: WorkTimelineRow = {
      kind: "work",
      id: "work-group-user-input",
      createdAt: "2026-05-09T10:00:00.000Z",
      groupedEntries: [
        {
          id: "activity-user-input",
          createdAt: "2026-05-09T10:00:00.000Z",
          label: "Needs input",
          tone: "info",
        },
      ],
    };
    const firstRows: MessagesTimelineRow[] = [firstRow];
    const first = computeStableMessagesTimelineRows(firstRows, emptyStableRows());

    const enrichedRows: MessagesTimelineRow[] = [
      {
        ...firstRow,
        groupedEntries: [
          {
            ...firstRow.groupedEntries[0]!,
            activityKind: "user-input.requested",
          },
        ],
      },
    ];

    const second = computeStableMessagesTimelineRows(enrichedRows, first);

    expect(second).not.toBe(first);
    expect(second.result[0]).toBe(enrichedRows[0]);
  });

  it("replaces work rows when automation card fields are added", () => {
    const firstRows: MessagesTimelineRow[] = [
      {
        kind: "work",
        id: "work-group-automation",
        createdAt: "2026-05-09T10:00:00.000Z",
        groupedEntries: [
          {
            id: "automation-created",
            createdAt: "2026-05-09T10:00:00.000Z",
            label: "Created automation",
            tone: "info",
          },
        ],
      },
    ];
    const first = computeStableMessagesTimelineRows(firstRows, emptyStableRows());

    const enrichedRows: MessagesTimelineRow[] = [
      {
        kind: "work",
        id: "work-group-automation",
        createdAt: "2026-05-09T10:00:00.000Z",
        groupedEntries: [
          {
            id: "automation-created",
            createdAt: "2026-05-09T10:00:00.000Z",
            label: "Created automation",
            tone: "info",
            automation: {
              id: "automation-7",
              name: "Watch DJL PR 231",
              cadenceLabel: "Every 5m",
            },
          },
        ],
      },
    ];

    const second = computeStableMessagesTimelineRows(enrichedRows, first);

    expect(second).not.toBe(first);
    expect(second.result[0]).toBe(enrichedRows[0]);
  });

  it("replaces assistant rows when inline tool metadata becomes richer", () => {
    const assistantMessage = {
      id: MessageId.makeUnsafe("assistant-1"),
      role: "assistant" as const,
      text: "Working on it.",
      createdAt: "2026-05-09T10:00:01.000Z",
      streaming: true,
    };
    const firstRows: MessageTimelineRow[] = [
      {
        kind: "message",
        id: "assistant-1",
        createdAt: "2026-05-09T10:00:01.000Z",
        message: assistantMessage,
        inlineWorkEntries: [
          {
            id: "activity-command",
            createdAt: "2026-05-09T10:00:00.000Z",
            label: "Ran command",
            tone: "tool",
            itemType: "command_execution",
            toolTitle: "Ran",
          },
        ],
        inlineWorkGroupId: "activity-command",
        durationStart: "2026-05-09T10:00:01.000Z",
        showAssistantCopyButton: false,
        assistantCopyStreaming: true,
      },
    ];
    const first = computeStableMessagesTimelineRows(firstRows, emptyStableRows());

    const enrichedRows: MessageTimelineRow[] = [
      {
        ...firstRows[0]!,
        inlineWorkEntries: [
          {
            id: "activity-command",
            createdAt: "2026-05-09T10:00:00.000Z",
            label: "Ran command",
            tone: "tool",
            itemType: "command_execution",
            toolTitle: "Ran",
            command: 'git grep -n "model.rerouted"',
            rawCommand: "/bin/zsh -lc 'git grep -n \"model.rerouted\"'",
            requestKind: "command",
          },
        ],
      },
    ];

    const second = computeStableMessagesTimelineRows(enrichedRows, first);

    expect(second).not.toBe(first);
    expect(second.result[0]).toBe(enrichedRows[0]);
  });
});

describe("deriveTerminalAssistantMessageIds", () => {
  it("keeps only the latest assistant message in a user-visible response segment", () => {
    expect(
      deriveTerminalAssistantMessageIds([
        { id: "u1", role: "user", createdAt: "2026-01-01T00:00:00Z" },
        { id: "a1", role: "assistant", createdAt: "2026-01-01T00:00:01Z", turnId: "t1" },
        { id: "a2", role: "assistant", createdAt: "2026-01-01T00:00:02Z", turnId: "t1" },
        { id: "a3", role: "assistant", createdAt: "2026-01-01T00:00:03Z", turnId: "t2" },
      ]),
    ).toEqual(new Set(["a3"]));
  });

  it("treats assistant messages without turn ids as one response per user boundary", () => {
    expect(
      deriveTerminalAssistantMessageIds([
        { id: "u1", role: "user", createdAt: "2026-01-01T00:00:00Z" },
        { id: "a1", role: "assistant", createdAt: "2026-01-01T00:00:01Z" },
        { id: "a2", role: "assistant", createdAt: "2026-01-01T00:00:02Z" },
        { id: "u2", role: "user", createdAt: "2026-01-01T00:00:03Z" },
        { id: "a3", role: "assistant", createdAt: "2026-01-01T00:00:04Z" },
      ]),
    ).toEqual(new Set(["a2", "a3"]));
  });
});

describe("buildTurnDiffSummaryByAssistantMessageId", () => {
  it("attaches each summary to the terminal assistant message of its response segment", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [makeSummary({ turnId: "turn-1" }), makeSummary({ turnId: "turn-2" })],
      messages: [
        { id: MessageId.makeUnsafe("u-1"), role: "user", turnId: null },
        {
          id: MessageId.makeUnsafe("a-turn-1"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-1"),
        },
        {
          id: MessageId.makeUnsafe("a-turn-2"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-2"),
        },
      ],
    });

    expect(result.get(MessageId.makeUnsafe("a-turn-2"))?.turnId).toBe(TurnId.makeUnsafe("turn-2"));
    expect(result.has(MessageId.makeUnsafe("a-turn-1"))).toBe(false);
    expect(result.size).toBe(1);
  });

  it("moves an earlier mini-turn diff to a later final answer in the same response segment", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [makeSummary({ turnId: "turn-files" })],
      messages: [
        { id: MessageId.makeUnsafe("u-1"), role: "user", turnId: null },
        {
          id: MessageId.makeUnsafe("a-files"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-files"),
        },
        {
          id: MessageId.makeUnsafe("a-final"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-final"),
        },
      ],
    });

    expect(result.get(MessageId.makeUnsafe("a-final"))?.turnId).toBe(
      TurnId.makeUnsafe("turn-files"),
    );
    expect(result.has(MessageId.makeUnsafe("a-files"))).toBe(false);
  });

  it("keeps files from multiple mini-turn summaries on the final answer", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [
        makeSummary({
          turnId: "turn-files",
          checkpointTurnCount: 1,
          files: [{ path: "a.ts", additions: 1, deletions: 0 }],
        }),
        makeSummary({
          turnId: "turn-final",
          checkpointTurnCount: 2,
          files: [{ path: "b.ts", additions: 0, deletions: 1 }],
        }),
      ],
      messages: [
        { id: MessageId.makeUnsafe("u-1"), role: "user", turnId: null },
        {
          id: MessageId.makeUnsafe("a-files"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-files"),
        },
        {
          id: MessageId.makeUnsafe("a-final"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-final"),
        },
      ],
    });

    expect(result.get(MessageId.makeUnsafe("a-final"))?.files.map((file) => file.path)).toEqual([
      "a.ts",
      "b.ts",
    ]);
    expect(result.get(MessageId.makeUnsafe("a-final"))?.checkpointTurnCounts).toEqual([1, 2]);
  });

  it("preserves Undo metadata when an empty placeholder follows file changes", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [
        makeSummary({ turnId: "turn-files", checkpointTurnCount: 1 }),
        makeSummary({
          turnId: "turn-empty-placeholder",
          status: "missing",
          checkpointRef: CheckpointRef.makeUnsafe("provider-diff:event-empty"),
          files: [],
        }),
      ],
      messages: [
        { id: MessageId.makeUnsafe("u-1"), role: "user", turnId: null },
        {
          id: MessageId.makeUnsafe("a-files"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-files"),
        },
        {
          id: MessageId.makeUnsafe("a-empty-placeholder"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-empty-placeholder"),
        },
      ],
    });

    const summary = result.get(MessageId.makeUnsafe("a-empty-placeholder"));
    expect(summary?.checkpointTurnCounts).toEqual([1]);
    expect(summary?.status).toBe("ready");
    expect(summary?.checkpointRef).toBe(CheckpointRef.makeUnsafe("checkpoint-turn-files"));
  });

  it("excludes no-change and placeholder mini-turns from merged Undo targets", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [
        makeSummary({ turnId: "turn-files", checkpointTurnCount: 1 }),
        makeSummary({ turnId: "turn-no-files", checkpointTurnCount: 2, files: [] }),
        makeSummary({
          turnId: "turn-placeholder",
          checkpointTurnCount: 3,
          checkpointRef: CheckpointRef.makeUnsafe("provider-diff:event-3"),
        }),
        makeSummary({
          turnId: "turn-missing",
          checkpointTurnCount: 4,
          status: "missing",
          checkpointRef: CheckpointRef.makeUnsafe("checkpoint-turn-missing"),
        }),
      ],
      messages: [
        { id: MessageId.makeUnsafe("u-1"), role: "user", turnId: null },
        {
          id: MessageId.makeUnsafe("a-files"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-files"),
        },
        {
          id: MessageId.makeUnsafe("a-no-files"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-no-files"),
        },
        {
          id: MessageId.makeUnsafe("a-placeholder"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-placeholder"),
        },
        {
          id: MessageId.makeUnsafe("a-missing"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-missing"),
        },
      ],
    });

    expect(result.has(MessageId.makeUnsafe("a-placeholder"))).toBe(false);
    expect(result.get(MessageId.makeUnsafe("a-missing"))?.checkpointTurnCounts).toEqual([]);
  });

  it("keeps separate cards for response segments split by user messages", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [makeSummary({ turnId: "turn-1" }), makeSummary({ turnId: "turn-2" })],
      messages: [
        { id: MessageId.makeUnsafe("u-1"), role: "user", turnId: null },
        {
          id: MessageId.makeUnsafe("a-turn-1"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-1"),
        },
        { id: MessageId.makeUnsafe("u-2"), role: "user", turnId: null },
        {
          id: MessageId.makeUnsafe("a-turn-2"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-2"),
        },
      ],
    });

    expect(result.get(MessageId.makeUnsafe("a-turn-1"))?.turnId).toBe(TurnId.makeUnsafe("turn-1"));
    expect(result.get(MessageId.makeUnsafe("a-turn-2"))?.turnId).toBe(TurnId.makeUnsafe("turn-2"));
    expect(result.size).toBe(2);
  });

  it("does not leak a summary to an unrelated message even when ids look similar", () => {
    // Regression for the "Files changed on wrong thread" bug: before the fix,
    // the server synthesized `assistant:<turnId>` ids that could collide with
    // the real message id of a different turn. Anchoring by the matching turn's
    // response segment prevents the card from attaching to unrelated rows.
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [makeSummary({ turnId: "turn-files-changed" })],
      messages: [
        {
          id: MessageId.makeUnsafe("a-unrelated"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-no-changes"),
        },
      ],
    });

    expect(result.size).toBe(0);
  });

  it("ignores summaries for turns that have no rendered assistant message yet", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [makeSummary({ turnId: "turn-1" })],
      messages: [],
    });

    expect(result.size).toBe(0);
  });

  it("attaches the summary to the LAST assistant message of a turn when multiple exist", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [makeSummary({ turnId: "turn-1" })],
      messages: [
        {
          id: MessageId.makeUnsafe("a-turn-1-first"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-1"),
        },
        {
          id: MessageId.makeUnsafe("a-turn-1-last"),
          role: "assistant",
          turnId: TurnId.makeUnsafe("turn-1"),
        },
      ],
    });

    expect(result.get(MessageId.makeUnsafe("a-turn-1-last"))?.turnId).toBe(
      TurnId.makeUnsafe("turn-1"),
    );
    expect(result.has(MessageId.makeUnsafe("a-turn-1-first"))).toBe(false);
    expect(result.size).toBe(1);
  });

  it("returns an empty map when there are no summaries", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [],
      messages: [
        { id: MessageId.makeUnsafe("a-1"), role: "assistant", turnId: TurnId.makeUnsafe("turn-1") },
      ],
    });

    expect(result.size).toBe(0);
  });

  it("ignores assistant messages without a turnId", () => {
    const result = buildTurnDiffSummaryByAssistantMessageId({
      turnDiffSummaries: [makeSummary({ turnId: "turn-1" })],
      messages: [{ id: MessageId.makeUnsafe("a-nullturn"), role: "assistant", turnId: null }],
    });

    expect(result.size).toBe(0);
  });
});

describe("deriveWorkStatusKind", () => {
  it.each([
    [undefined, "thinking"],
    [statusEntry({ tone: "thinking" }), "thinking"],
    [statusEntry({ toolName: "Read" }), "reading"],
    [statusEntry({ toolName: "Grep" }), "reading"],
    [statusEntry({ requestKind: "file-read" }), "reading"],
    [statusEntry({ itemType: "image_view" }), "reading"],
    [statusEntry({ itemType: "web_search" }), "searching"],
    [statusEntry({ toolName: "WebFetch" }), "searching"],
    [statusEntry({ toolName: "Write" }), "writing"],
    [statusEntry({ itemType: "file_change" }), "writing"],
    [statusEntry({ changedFiles: ["report.docx"] }), "writing"],
    [statusEntry({ toolName: "Bash" }), "running"],
    [statusEntry({ itemType: "command_execution" }), "running"],
    [statusEntry({ command: "ls" }), "running"],
    [statusEntry({ itemType: "mcp_tool_call" }), "working"],
  ] as const)("describes %o as %s", (workEntry, expected) => {
    expect(deriveWorkStatusKind(workEntry)).toBe(expected);
  });
});

describe("hideAgentFileCitations", () => {
  it("drops Codex's file-citation lines and keeps the reply around them", () => {
    expect(
      hideAgentFileCitations(
        'I wrote the summary.\n\n:codex-file-citation{path="/Users/me/Studio/Tasks/task-1/Outbox/Backups.docx" purpose="output"}\n\nIt is ready.',
      ),
    ).toBe("I wrote the summary.\n\nIt is ready.");
  });

  it("drops a citation written inline and leaves ordinary text alone", () => {
    expect(
      hideAgentFileCitations('Done ::codex-file-citation[path="/a/b.pdf"] — see the card.'),
    ).toBe("Done — see the card.");
    expect(hideAgentFileCitations("Use ::before in CSS [like this].")).toBe(
      "Use ::before in CSS [like this].",
    );
  });
});

describe("linkAgentFileCitations", () => {
  it("turns Codex's file citation into a markdown link named by the file", () => {
    expect(
      linkAgentFileCitations(
        'Your PDF is ready!\n\n:codex-file-citation{path="/Users/me/DJL/output/pdf/Why Vibe Code.pdf" purpose="output"}',
      ),
    ).toBe(
      "Your PDF is ready!\n\n[Why Vibe Code.pdf](</Users/me/DJL/output/pdf/Why Vibe Code.pdf>)",
    );
  });

  it("links the bracketed form, drops citations without a path and leaves other text alone", () => {
    expect(linkAgentFileCitations('See ::codex-file-citation[path="/a/b.xlsx"] now.')).toBe(
      "See [b.xlsx](</a/b.xlsx>) now.",
    );
    expect(linkAgentFileCitations(':codex-file-citation{purpose="output"} Done.')).toBe(" Done.");
    expect(linkAgentFileCitations("Use ::before in CSS [like this].")).toBe(
      "Use ::before in CSS [like this].",
    );
  });
});

describe("buildStudioOutputPathsByAssistantMessageId", () => {
  const message = (id: string, role: "user" | "assistant", turnId: string | null) => ({
    id: MessageId.makeUnsafe(id),
    role,
    turnId: turnId ? TurnId.makeUnsafe(turnId) : null,
  });
  const captured = (turnId: string | null, paths: string[], kind = "studio.outputs.captured") => ({
    kind,
    turnId: turnId ? TurnId.makeUnsafe(turnId) : null,
    payload: { itemType: "studio_outputs", data: { files: paths.map((path) => ({ path })) } },
  });

  it("puts each turn's files on that reply's final answer, without duplicates", () => {
    const byMessageId = buildStudioOutputPathsByAssistantMessageId({
      activities: [
        captured("t1", ["Outbox/report.docx"]),
        captured("t1", ["Outbox/report.docx", "Outbox/chart.png"]),
        captured("t2", ["Outbox/notes.md"]),
        captured("t1", ["ignored.txt"], "tool.completed"),
        captured(null, ["no-turn.txt"]),
      ],
      messages: [
        message("u1", "user", null),
        message("a1", "assistant", "t1"),
        message("a2", "assistant", "t1"),
        message("u2", "user", null),
        message("a3", "assistant", "t2"),
      ],
    });
    expect([...byMessageId]).toEqual([
      ["a2", ["Outbox/report.docx", "Outbox/chart.png"]],
      ["a3", ["Outbox/notes.md"]],
    ]);
  });
});

describe("resolveAssistantMessageCopyState", () => {
  it("shows copy only for non-empty settled assistant text", () => {
    expect(
      resolveAssistantMessageCopyState({
        text: "Hello",
        showCopyButton: true,
        streaming: false,
      }),
    ).toEqual({ text: "Hello", visible: true });
  });

  it("hides copy while the active assistant response is still streaming", () => {
    expect(
      resolveAssistantMessageCopyState({
        text: "Hello",
        showCopyButton: true,
        streaming: true,
      }),
    ).toEqual({ text: "Hello", visible: false });
  });

  it("hides copy for empty responses", () => {
    expect(
      resolveAssistantMessageCopyState({
        text: "   ",
        showCopyButton: true,
        streaming: false,
      }),
    ).toEqual({ text: null, visible: false });
  });

  it("does not offer leaked DSML protocol text for copying", () => {
    expect(
      resolveAssistantMessageCopyState({
        text: '<｜｜DSML｜｜tool_calls><｜｜DSML｜｜invoke name="websearch"></｜｜DSML｜｜invoke></｜｜DSML｜｜tool_calls>',
        showCopyButton: true,
        streaming: false,
      }),
    ).toEqual({ text: null, visible: false });
  });
});

describe("resolveAssistantMessageDisplayText", () => {
  it("suppresses the empty placeholder when the turn visibly completed an image", () => {
    expect(
      resolveAssistantMessageDisplayText({
        message: { text: "", streaming: false },
        emptyResponseLabel: "(empty response)",
        collapsedTurnItems: [
          {
            kind: "work",
            id: "generated-image",
            entry: {
              id: "generated-image",
              createdAt: "2026-07-08T10:00:00.000Z",
              label: "Generated image",
              tone: "tool",
              itemType: "image_generation",
              activityKind: "tool.completed",
            },
          },
        ],
      }),
    ).toBeNull();
  });

  it("keeps the placeholder when a settled turn produced no visible content", () => {
    expect(
      resolveAssistantMessageDisplayText({
        message: { text: "", streaming: false },
        emptyResponseLabel: "(empty response)",
      }),
    ).toBe("(empty response)");
  });

  it("does not mistake an unfinished or failed image tool row for produced content", () => {
    const imageEntry = {
      id: "generated-image",
      createdAt: "2026-07-08T10:00:00.000Z",
      label: "Generating image",
      tone: "tool" as const,
      itemType: "image_generation" as const,
      activityKind: "tool.started",
    };
    expect(
      resolveAssistantMessageDisplayText({
        message: { text: "", streaming: false },
        emptyResponseLabel: "(empty response)",
        leadingWorkEntries: [imageEntry],
      }),
    ).toBe("(empty response)");
    expect(
      resolveAssistantMessageDisplayText({
        message: { text: "", streaming: false },
        emptyResponseLabel: "(empty response)",
        leadingWorkEntries: [
          { ...imageEntry, activityKind: "tool.completed", tone: "error" as const },
        ],
      }),
    ).toBe("(empty response)");
  });

  it("preserves real assistant text even when the same turn generated an image", () => {
    expect(
      resolveAssistantMessageDisplayText({
        message: { text: "Here is your image.", streaming: false },
        emptyResponseLabel: "(empty response)",
        inlineWorkEntries: [
          {
            id: "generated-image",
            createdAt: "2026-07-08T10:00:00.000Z",
            label: "Generated image",
            tone: "tool",
            itemType: "image_generation",
            activityKind: "tool.completed",
          },
        ],
      }),
    ).toBe("Here is your image.");
  });

  it("replaces legacy DSML-only assistant text with a recovery notice", () => {
    expect(
      resolveAssistantMessageDisplayText({
        message: {
          text: '<｜｜DSML｜｜tool_calls><｜｜DSML｜｜invoke name="websearch"></｜｜DSML｜｜invoke></｜｜DSML｜｜tool_calls>',
          streaming: false,
        },
        emptyResponseLabel: "(empty response)",
        protocolRecoveryLabel:
          "An older DJL build saved a tool call as text. It was not executed. Send the request again if you still need the result.",
      }),
    ).toBe(
      "An older DJL build saved a tool call as text. It was not executed. Send the request again if you still need the result.",
    );
  });
});

describe("deriveMessagesTimelineRows", () => {
  type MessageTimelineRow = Extract<MessagesTimelineRow, { kind: "message" }>;

  const baseInput = {
    isWorking: false,
    worktreeSetup: null as WorktreeSetupSnapshot | null,
    worktreeSetupOpen: false,
    activeTurnStartedAt: null as string | null,
    turnDiffSummaryByAssistantMessageId: new Map(),
    revertTurnCountByUserMessageId: new Map(),
  };

  const userEntry = (id: string, createdAt: string): TimelineEntry => ({
    id: `entry-${id}`,
    kind: "message",
    createdAt,
    message: {
      id: MessageId.makeUnsafe(id),
      role: "user",
      text: "ask",
      createdAt,
      streaming: false,
    },
  });

  const assistantEntry = (
    id: string,
    createdAt: string,
    opts: { turnId?: string; text?: string; streaming?: boolean; completedAt?: string },
  ): TimelineEntry => ({
    id: `entry-${id}`,
    kind: "message",
    createdAt,
    message: {
      id: MessageId.makeUnsafe(id),
      role: "assistant",
      text: opts.text ?? "reply",
      createdAt,
      streaming: opts.streaming ?? false,
      ...(opts.turnId ? { turnId: TurnId.makeUnsafe(opts.turnId) } : {}),
      ...(opts.completedAt ? { completedAt: opts.completedAt } : {}),
    },
  });

  const proposedPlanEntry = (id: string, createdAt: string, turnId: string): TimelineEntry => ({
    id: `entry-${id}`,
    kind: "proposed-plan",
    createdAt,
    proposedPlan: {
      id: OrchestrationProposedPlanId.makeUnsafe(id),
      turnId: TurnId.makeUnsafe(turnId),
      planMarkdown: "# Plan",
      implementedAt: null,
      implementationThreadId: null,
      createdAt,
      updatedAt: createdAt,
    },
  });

  const messageRow = (rows: MessagesTimelineRow[], id: string): MessageTimelineRow | undefined =>
    rows.find(
      (row): row is MessageTimelineRow =>
        row.kind === "message" && row.message.id === MessageId.makeUnsafe(id),
    );

  it("folds a settled turn's narration and work into one collapsed group on the terminal message", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        assistantEntry("a1", "2026-01-01T00:00:01Z", {
          turnId: "t1",
          text: "Looking into it",
          completedAt: "2026-01-01T00:00:01Z",
        }),
        workEntry("w1", "2026-01-01T00:00:02Z", "tool 1"),
        assistantEntry("a2", "2026-01-01T00:00:03Z", {
          turnId: "t1",
          text: "Almost there",
          completedAt: "2026-01-01T00:00:03Z",
        }),
        workEntry("w2", "2026-01-01T00:00:04Z", "tool 2"),
        assistantEntry("a3", "2026-01-01T00:00:05Z", {
          turnId: "t1",
          text: "All done",
          completedAt: "2026-01-01T00:00:06Z",
        }),
      ],
    });

    const visibleMessageIds = rows
      .filter((row): row is MessageTimelineRow => row.kind === "message")
      .map((row) => String(row.message.id));
    expect(visibleMessageIds).toEqual(["u1", "a3"]);

    const terminal = messageRow(rows, "a3");
    expect(terminal).toBeDefined();
    expect(collapsedSignature(terminal!)).toEqual([
      "narration:a1",
      "work:w1",
      "narration:a2",
      "work:w2",
    ]);
    expect(terminal!.inlineWorkEntries).toBeUndefined();
    // Timed from the user message, not from the last intermediate narration.
    expect(terminal!.collapsedWorkElapsed).toBe("6.0s");
    expect(rows.some((row) => row.kind === "work")).toBe(false);
  });

  it("keeps a provider switch divider as its own row between the turns it separates", () => {
    const handoff = {
      id: "handoff-1",
      createdAt: "2026-01-01T00:00:10Z",
      from: { provider: "codex" as const, model: "gpt-5-codex" },
      to: { provider: "claudeAgent" as const, model: "claude-opus-4-6" },
      messageId: "u2",
    };
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        workEntry("w1", "2026-01-01T00:00:01Z", "tool 1"),
        assistantEntry("a1", "2026-01-01T00:00:02Z", {
          turnId: "t1",
          text: "Done on Codex",
          completedAt: "2026-01-01T00:00:03Z",
        }),
        workEntry("w2", "2026-01-01T00:00:04Z", "late tool"),
        { id: "handoff-1", kind: "provider-handoff", createdAt: handoff.createdAt, handoff },
        userEntry("u2", "2026-01-01T00:00:10Z"),
        assistantEntry("a2", "2026-01-01T00:00:11Z", {
          turnId: "t2",
          text: "Done on Claude",
          completedAt: "2026-01-01T00:00:12Z",
        }),
      ],
    });
    expect(rows.map((row) => `${row.kind}:${row.id}`)).toEqual([
      "message:entry-u1",
      "message:entry-a1",
      "provider-handoff:handoff-1",
      "message:entry-u2",
      "message:entry-a2",
    ]);
    // Work before the divider folds into the earlier answer, never into the next turn.
    expect(collapsedSignature(messageRow(rows, "a1")!)).toEqual(["work:w1", "work:w2"]);
    const stable = computeStableMessagesTimelineRows(rows, { byId: new Map(), result: [] });
    const again = computeStableMessagesTimelineRows(
      // eslint-disable-next-line oxc/no-map-spread -- fresh row objects with the same content
      rows.map((row) => ({ ...row })),
      stable,
    );
    expect(again.result[2]).toBe(stable.result[2]);
  });

  it("keeps the new-session note visible above the answer instead of folding it away", () => {
    const note = workEntry("fresh-1", "2026-01-01T00:00:01Z", "Started a new session", "info");
    if (note.kind === "work") note.entry = { ...note.entry, freshSession: true };
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        note,
        workEntry("w1", "2026-01-01T00:00:02Z", "tool 1"),
        assistantEntry("a1", "2026-01-01T00:00:03Z", {
          turnId: "t1",
          text: "ping",
          completedAt: "2026-01-01T00:00:04Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a1");
    expect(collapsedSignature(terminal!)).toEqual(["work:w1"]);
    expect(terminal!.leadingWorkEntries?.map((entry) => entry.id)).toEqual(["fresh-1"]);
  });

  it("keeps an account switch visible above the answer instead of folding it away", () => {
    const switched = workEntry("switch-1", "2026-01-01T00:00:01Z", "Switched account", "info");
    if (switched.kind === "work") {
      switched.entry = {
        ...switched.entry,
        accountSwitch: {
          provider: "codex",
          fromName: "",
          toName: "Work",
          toEmail: "work@example.com",
          resetsAt: null,
        },
      };
    }
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        switched,
        workEntry("w1", "2026-01-01T00:00:02Z", "tool 1"),
        assistantEntry("a1", "2026-01-01T00:00:03Z", {
          turnId: "t1",
          text: "ping",
          completedAt: "2026-01-01T00:00:04Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a1");
    expect(collapsedSignature(terminal!)).toEqual(["work:w1"]);
    expect(terminal!.leadingWorkEntries?.map((entry) => entry.id)).toEqual(["switch-1"]);
  });

  it("keeps goal status lines above the answer and folds the not-met-yet checks", () => {
    const goalEntry = (id: string, at: string, goal: Record<string, unknown>) => {
      const row = workEntry(id, at, "Goal", "info");
      if (row.kind === "work")
        row.entry = {
          ...row.entry,
          providerGoal: {
            provider: "codex",
            status: "active",
            objective: "ship it",
            iterations: null,
            lastReason: null,
            tokensUsed: null,
            tokenBudget: null,
            timeUsedSeconds: null,
            snapshot: false,
            ...goal,
          },
        };
      return row;
    };
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        goalEntry("goal-set", "2026-01-01T00:00:01Z", {}),
        goalEntry("goal-check", "2026-01-01T00:00:02Z", { iterations: 1, lastReason: "not yet" }),
        goalEntry("goal-done", "2026-01-01T00:00:03Z", { status: "complete" }),
        assistantEntry("a1", "2026-01-01T00:00:04Z", {
          turnId: "t1",
          text: "done",
          completedAt: "2026-01-01T00:00:05Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a1");
    expect(collapsedSignature(terminal!)).toEqual(["work:goal-check"]);
    expect(terminal!.leadingWorkEntries?.map((entry) => entry.id)).toEqual([
      "goal-set",
      "goal-done",
    ]);
  });

  it("shows only the account switch when it is the turn's sole detail", () => {
    const switched = workEntry("switch-1", "2026-01-01T00:00:01Z", "Switched account", "info");
    if (switched.kind === "work") {
      switched.entry = {
        ...switched.entry,
        accountSwitch: {
          provider: "codex",
          fromName: "",
          toName: "Work",
          toEmail: null,
          resetsAt: null,
        },
      };
    }
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        switched,
        assistantEntry("a1", "2026-01-01T00:00:03Z", {
          turnId: "t1",
          text: "ping",
          completedAt: "2026-01-01T00:00:04Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a1");
    expect(terminal!.collapsedTurnItems).toBeUndefined();
    expect(terminal!.leadingWorkEntries?.map((entry) => entry.id)).toEqual(["switch-1"]);
  });

  it("folds settled reasoning traces into the terminal turn disclosure", () => {
    const reasoning = workEntry("reasoning-1", "2026-01-01T00:00:02Z", "Reasoning trace");
    if (reasoning.kind === "work") {
      reasoning.entry = {
        ...reasoning.entry,
        detail: "Inspecting apps/web/src/store.ts",
        toolTitle: "Reasoning trace",
      };
    }

    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        reasoning,
        assistantEntry("a1", "2026-01-01T00:00:03Z", {
          turnId: "t1",
          text: "All done",
          completedAt: "2026-01-01T00:00:04Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a1");
    expect(collapsedSignature(terminal!)).toEqual(["work:reasoning-1"]);
    expect(rows.some((row) => row.kind === "work")).toBe(false);
  });

  it("times the collapsed disclosure from the turn start, not the last intermediate assistant message", () => {
    // Mirrors a provider failure + retry: the first attempt's assistant message
    // completes 22m20s in, the retry answers 40s later. The disclosure folds
    // the whole run, so the timer must cover it too — not just the retry tail.
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        workEntry("w1", "2026-01-01T00:00:05Z", "long tool work"),
        assistantEntry("a1", "2026-01-01T00:22:20Z", {
          turnId: "t1",
          text: "The provider run failed",
          completedAt: "2026-01-01T00:22:20Z",
        }),
        workEntry("w2", "2026-01-01T00:22:30Z", "retry work"),
        assistantEntry("a2", "2026-01-01T00:23:00Z", {
          turnId: "t2",
          text: "All done",
          completedAt: "2026-01-01T00:23:00Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a2");
    expect(terminal).toBeDefined();
    expect(collapsedSignature(terminal!)).toEqual(["work:w1", "narration:a1", "work:w2"]);
    expect(terminal!.collapsedWorkElapsed).toBe("23m");
  });

  it("keeps a site's Publish card visible when the turn's work folds away", () => {
    const site: TimelineEntry = {
      id: "entry-site",
      kind: "work",
      createdAt: "2026-01-01T00:00:08Z",
      entry: {
        id: "site",
        createdAt: "2026-01-01T00:00:08Z",
        label: "Website ready to publish",
        tone: "info",
        siteReady: {
          fileCount: 12,
          bytes: 40_000,
          suggestedName: "bakery",
          linkedSiteName: null,
          linkedSiteUrl: null,
        },
      },
    };
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        workEntry("w1", "2026-01-01T00:00:05Z", "npm run build"),
        site,
        assistantEntry("a1", "2026-01-01T00:00:10Z", {
          turnId: "t1",
          text: "Tap Publish on the card.",
          completedAt: "2026-01-01T00:00:10Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a1");
    expect(collapsedSignature(terminal!)).toEqual(["work:w1"]);
    expect(terminal!.leadingWorkEntries?.map((entry) => entry.id)).toEqual(["site"]);
  });

  it("keeps a bot's \"Handed to\" card visible when the turn's work folds away", () => {
    const handoff: TimelineEntry = {
      id: "entry-handoff",
      kind: "work",
      createdAt: "2026-01-01T00:00:08Z",
      entry: {
        id: "handoff",
        createdAt: "2026-01-01T00:00:08Z",
        label: "Handed to Writer",
        tone: "info",
        botHandoff: { botId: "writer", botName: "Writer", threadId: "writer-chat" },
      },
    };
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        workEntry("w1", "2026-01-01T00:00:05Z", "djl_hand_off"),
        handoff,
        assistantEntry("a1", "2026-01-01T00:00:10Z", {
          turnId: "t1",
          text: "Handed to the Writer.",
          completedAt: "2026-01-01T00:00:10Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a1");
    expect(collapsedSignature(terminal!)).toEqual(["work:w1"]);
    expect(terminal!.leadingWorkEntries?.map((entry) => entry.id)).toEqual(["handoff"]);
  });

  it("keeps the live turn expanded instead of collapsing while it streams", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      isWorking: true,
      activeTurnInProgress: true,
      activeTurnId: TurnId.makeUnsafe("t1"),
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        assistantEntry("a1", "2026-01-01T00:00:01Z", {
          turnId: "t1",
          text: "Looking into it",
          completedAt: "2026-01-01T00:00:01Z",
        }),
        workEntry("w1", "2026-01-01T00:00:02Z", "tool 1"),
        assistantEntry("a3", "2026-01-01T00:00:05Z", {
          turnId: "t1",
          text: "still going",
          streaming: true,
        }),
      ],
    });

    expect(messageRow(rows, "a1")).toBeDefined();
    const terminal = messageRow(rows, "a3");
    expect(terminal).toBeDefined();
    expect(terminal!.collapsedTurnItems).toBeUndefined();
  });

  it("keeps pre-existing tool work above the new live narration text", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      isWorking: true,
      activeTurnInProgress: true,
      activeTurnId: TurnId.makeUnsafe("t1"),
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        assistantEntry("a1", "2026-01-01T00:00:01Z", {
          turnId: "t1",
          text: "I will inspect it.",
          completedAt: "2026-01-01T00:00:01Z",
        }),
        workEntry("w1", "2026-01-01T00:00:02Z", "read files"),
        assistantEntry("a2", "2026-01-01T00:00:03Z", {
          turnId: "t1",
          text: "Here is what I found so far.",
          streaming: true,
        }),
        workEntry("w2", "2026-01-01T00:00:04Z", "search files"),
      ],
    });

    const streamingNarration = messageRow(rows, "a2");

    expect(streamingNarration?.leadingWorkEntries?.map((entry) => entry.id)).toEqual(["w1"]);
    expect(streamingNarration?.leadingWorkGroupId).toBe("entry-w1");
    expect(streamingNarration?.inlineWorkEntries?.map((entry) => entry.id)).toEqual(["w2"]);
    expect(streamingNarration?.inlineWorkGroupId).toBe("entry-w2");
  });

  it("keeps a just-settled tail assistant expanded when the active turn id is briefly unavailable", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      isWorking: true,
      activeTurnInProgress: true,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        workEntry("w1", "2026-01-01T00:00:01Z", "tool 1"),
        assistantEntry("a1", "2026-01-01T00:00:02Z", {
          turnId: "t1",
          text: "All done",
          completedAt: "2026-01-01T00:00:03Z",
        }),
      ],
    });

    const terminal = messageRow(rows, "a1");
    expect(terminal).toBeDefined();
    expect(terminal!.leadingWorkEntries?.map((entry) => entry.id)).toEqual(["w1"]);
    expect(terminal!.inlineWorkEntries).toBeUndefined();
    expect(terminal!.collapsedTurnItems).toBeUndefined();
    expect(rows.some((row) => row.kind === "work")).toBe(false);
  });

  it("collapses an older settled turn when a follow-up user message is waiting for output", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      isWorking: true,
      activeTurnInProgress: true,
      activeTurnStartedAt: "2026-01-01T00:00:05Z",
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        workEntry("w1", "2026-01-01T00:00:01Z", "tool 1"),
        assistantEntry("a1", "2026-01-01T00:00:02Z", {
          turnId: "t1",
          text: "All done",
          completedAt: "2026-01-01T00:00:03Z",
        }),
        userEntry("u2", "2026-01-01T00:00:05Z"),
      ],
    });

    const previousAssistant = messageRow(rows, "a1");
    expect(previousAssistant).toBeDefined();
    expect(collapsedSignature(previousAssistant!)).toEqual(["work:w1"]);
    expect(previousAssistant!.inlineWorkEntries).toBeUndefined();
    expect(messageRow(rows, "u2")).toBeDefined();
    expect(rows.some((row) => row.kind === "work")).toBe(false);
  });

  it("collapses adjacent provider mini-turns into the same user-visible response", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        assistantEntry("a1", "2026-01-01T00:00:01Z", {
          turnId: "t1",
          text: "first preamble",
          completedAt: "2026-01-01T00:00:01Z",
        }),
        workEntry("w1", "2026-01-01T00:00:02Z", "tool 1"),
        assistantEntry("a2", "2026-01-01T00:00:03Z", {
          turnId: "t1",
          text: "first final",
          completedAt: "2026-01-01T00:00:03Z",
        }),
        assistantEntry("a3", "2026-01-01T00:00:04Z", {
          turnId: "t2",
          text: "second preamble",
          completedAt: "2026-01-01T00:00:04Z",
        }),
        workEntry("w2", "2026-01-01T00:00:05Z", "tool 2"),
        assistantEntry("a4", "2026-01-01T00:00:06Z", {
          turnId: "t2",
          text: "second final",
          completedAt: "2026-01-01T00:00:06Z",
        }),
      ],
    });

    const visibleMessageIds = rows
      .filter((row): row is MessageTimelineRow => row.kind === "message")
      .map((row) => String(row.message.id));
    expect(visibleMessageIds).toEqual(["u1", "a4"]);

    expect(collapsedSignature(messageRow(rows, "a4")!)).toEqual([
      "narration:a1",
      "work:w1",
      "narration:a2",
      "narration:a3",
      "work:w2",
    ]);
  });

  it("collapses turn work across an intervening proposed plan card", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      timelineEntries: [
        userEntry("u1", "2026-01-01T00:00:00Z"),
        assistantEntry("a1", "2026-01-01T00:00:01Z", {
          turnId: "t1",
          text: "I have a plan",
          completedAt: "2026-01-01T00:00:01Z",
        }),
        workEntry("w1", "2026-01-01T00:00:02Z", "tool 1"),
        proposedPlanEntry("plan-1", "2026-01-01T00:00:03Z", "t1"),
        assistantEntry("a2", "2026-01-01T00:00:04Z", {
          turnId: "t1",
          text: "final",
          completedAt: "2026-01-01T00:00:05Z",
        }),
      ],
    });

    expect(rows.some((row) => row.kind === "proposed-plan")).toBe(true);
    expect(collapsedSignature(messageRow(rows, "a2")!)).toEqual(["narration:a1", "work:w1"]);
  });

  describe("simple view (Work chats)", () => {
    it("shows a live turn as one status row, with no tool rows or narration", () => {
      const rows = deriveMessagesTimelineRows({
        ...baseInput,
        simpleView: true,
        isWorking: true,
        activeTurnInProgress: true,
        activeTurnId: TurnId.makeUnsafe("t1"),
        activeTurnStartedAt: "2026-01-01T00:00:00Z",
        timelineEntries: [
          userEntry("u1", "2026-01-01T00:00:00Z"),
          assistantEntry("a1", "2026-01-01T00:00:01Z", {
            turnId: "t1",
            text: "I'll read the files first",
            completedAt: "2026-01-01T00:00:01Z",
          }),
          detailedWorkEntry("w1", "2026-01-01T00:00:02Z", { toolName: "Read" }),
          assistantEntry("a2", "2026-01-01T00:00:03Z", {
            turnId: "t1",
            text: "Now writing",
            streaming: true,
          }),
          detailedWorkEntry("w2", "2026-01-01T00:00:04Z", { toolName: "Write" }),
        ],
      });
      expect(rows.map((row) => row.kind)).toEqual(["message", "working"]);
      expect(rows[1]).toMatchObject({
        kind: "working",
        status: "writing",
        createdAt: "2026-01-01T00:00:00Z",
      });
    });

    it("leaves a live turn in Code exactly as before", () => {
      const rows = deriveMessagesTimelineRows({
        ...baseInput,
        isWorking: true,
        activeTurnInProgress: true,
        activeTurnId: TurnId.makeUnsafe("t1"),
        activeTurnStartedAt: "2026-01-01T00:00:00Z",
        timelineEntries: [
          userEntry("u1", "2026-01-01T00:00:00Z"),
          detailedWorkEntry("w1", "2026-01-01T00:00:02Z", { toolName: "Read" }),
        ],
      });
      expect(rows.map((row) => row.kind)).toEqual(["message", "working-header", "work", "working"]);
      expect(rows.at(-1)).not.toHaveProperty("status");
    });

    it("folds a finished turn behind the final answer but keeps results and real errors", () => {
      const rows = deriveMessagesTimelineRows({
        ...baseInput,
        simpleView: true,
        timelineEntries: [
          userEntry("u1", "2026-01-01T00:00:00Z"),
          assistantEntry("a1", "2026-01-01T00:00:01Z", {
            turnId: "t1",
            text: "Looking into it",
            completedAt: "2026-01-01T00:00:01Z",
          }),
          detailedWorkEntry("tool", "2026-01-01T00:00:02Z", { toolName: "Bash" }),
          detailedWorkEntry("failed-tool", "2026-01-01T00:00:02Z", {
            tone: "error",
            itemType: "command_execution",
          }),
          detailedWorkEntry("image", "2026-01-01T00:00:03Z", {
            itemType: "image_generation",
            activityKind: "tool.completed",
          }),
          detailedWorkEntry("automation", "2026-01-01T00:00:03Z", {
            automation: { id: "auto-1", name: "Daily report", cadenceLabel: "Daily" },
          }),
          detailedWorkEntry("runtime-error", "2026-01-01T00:00:04Z", { tone: "error" }),
          assistantEntry("a2", "2026-01-01T00:00:05Z", {
            turnId: "t1",
            text: "All done",
            completedAt: "2026-01-01T00:00:06Z",
          }),
        ],
      });
      expect(rows.map((row) => row.kind)).toEqual(["message", "message"]);
      const answer = messageRow(rows, "a2")!;
      expect(collapsedSignature(answer)).toEqual(["narration:a1", "work:tool", "work:failed-tool"]);
      expect(answer.leadingWorkEntries?.map((entry) => entry.id)).toEqual([
        "image",
        "automation",
        "runtime-error",
      ]);
    });

    it("keeps only the error from a turn that failed before any answer", () => {
      const rows = deriveMessagesTimelineRows({
        ...baseInput,
        simpleView: true,
        timelineEntries: [
          userEntry("u1", "2026-01-01T00:00:00Z"),
          detailedWorkEntry("tool", "2026-01-01T00:00:02Z", { toolName: "Bash" }),
          detailedWorkEntry("runtime-error", "2026-01-01T00:00:04Z", { tone: "error" }),
        ],
      });
      expect(rows.map((row) => row.kind)).toEqual(["message", "work"]);
      expect(rows[1]).toMatchObject({ groupedEntries: [{ id: "runtime-error" }] });
    });
  });

  it("appends an open worktree-setup row and suppresses the generic working shimmer", () => {
    const setup = worktreeSetupSnapshot();
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      isWorking: true,
      worktreeSetup: setup,
      worktreeSetupOpen: true,
      timelineEntries: [userEntry("u1", "2026-01-01T00:00:00Z")],
    });

    const setupRow = rows.at(-1);
    expect(setupRow).toMatchObject({
      kind: "worktree-setup",
      id: "worktree-setup-row",
      open: true,
      steps: setup.steps,
    });
    expect(rows.some((row) => row.kind === "working")).toBe(false);
  });

  it("restores the working shimmer while the worktree-setup row animates closed", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      isWorking: true,
      worktreeSetup: worktreeSetupSnapshot(),
      worktreeSetupOpen: false,
      timelineEntries: [userEntry("u1", "2026-01-01T00:00:00Z")],
    });

    expect(rows.map((row) => row.kind)).toEqual(["message", "worktree-setup", "working"]);
    expect(rows.find((row) => row.kind === "worktree-setup")).toMatchObject({ open: false });
  });

  it("omits the worktree-setup row entirely once the snapshot is gone", () => {
    const rows = deriveMessagesTimelineRows({
      ...baseInput,
      isWorking: true,
      timelineEntries: [userEntry("u1", "2026-01-01T00:00:00Z")],
    });

    expect(rows.map((row) => row.kind)).toEqual(["message", "working"]);
  });
});

const worktreeSetupSnapshot = (): WorktreeSetupSnapshot => ({
  steps: [
    { id: "create-worktree", label: "Creating branch and worktree", status: "done" },
    { id: "prepare-thread", label: "Linking thread workspace", status: "active" },
    { id: "start-session", label: "Starting session", status: "pending" },
  ],
});

const collapsedSignature = (row: Extract<MessagesTimelineRow, { kind: "message" }>): string[] =>
  (row.collapsedTurnItems ?? []).map((item) => `${item.kind}:${String(item.id)}`);

const workEntry = (
  id: string,
  createdAt: string,
  label: string,
  tone: "thinking" | "tool" | "info" | "error" = "tool",
): TimelineEntry => ({
  id: `entry-${id}`,
  kind: "work",
  createdAt,
  entry: { id, createdAt, label, tone },
});

const detailedWorkEntry = (
  id: string,
  createdAt: string,
  entry: Partial<WorkLogEntry>,
): TimelineEntry => ({
  id: `entry-${id}`,
  kind: "work",
  createdAt,
  entry: { id, createdAt, label: id, tone: "tool", ...entry },
});

const statusEntry = (fields: Partial<WorkLogEntry>): WorkLogEntry => ({
  id: "w",
  createdAt: "2026-01-01T00:00:00Z",
  label: "step",
  tone: "tool",
  ...fields,
});

const makeRow = (
  status: "active" | "done",
  open: boolean,
): Extract<MessagesTimelineRow, { kind: "worktree-setup" }> => ({
  kind: "worktree-setup",
  id: "worktree-setup-row",
  open,
  steps: [{ id: "create-worktree", label: "Creating branch and worktree", status }],
});

const emptyStableRows = (): StableMessagesTimelineRowsState => ({
  byId: new Map(),
  result: [],
});

describe("isAgentComputerToolName", () => {
  it("recognizes DJL's computer tools under every provider's naming", () => {
    for (const name of [
      "mcp__djl_work_0a1b2c3d4e5f__computer_act",
      "djl_work_0a1b2c3d4e5f_computer_observe",
      "computer_screenshot",
      "computer_apps",
    ])
      expect(isAgentComputerToolName(name)).toBe(true);
    for (const name of ["mcp__github__computer_act", "computer_click", "Bash", undefined])
      expect(isAgentComputerToolName(name)).toBe(false);
  });

  it("finds the tool in a Claude row, which names it only in the title", () => {
    expect(
      isAgentComputerWorkEntry({
        toolTitle: "Mcp__djl_work_f2ef6bc42df0__computer_observe",
        label: "Tool",
      }),
    ).toBe(true);
    expect(isAgentComputerWorkEntry({ toolTitle: "Bash", label: "Ran a command" })).toBe(false);
  });
});

describe("agentComputerToolHeading", () => {
  beforeAll(async () => {
    await changeRendererLocale("en");
  });

  it("says what a computer tool call does, in plain words, never with the typed text", () => {
    expect(agentComputerToolHeading({ tool: "observe", app: "Calculator" }, t)).toBe(
      "Observe Calculator",
    );
    expect(
      agentComputerToolHeading(
        { tool: "act", app: "Calculator", count: 1, first: { kind: "click", label: "5" } },
        t,
      ),
    ).toBe("Click “5” in Calculator");
    expect(
      agentComputerToolHeading(
        { tool: "act", app: "Word", count: 1, first: { kind: "type", label: "Page", chars: 42 } },
        t,
      ),
    ).toBe("Type 42 characters in Word");
    expect(
      agentComputerToolHeading(
        { tool: "act", app: "Calculator", count: 7, first: { kind: "click", label: "C" } },
        t,
      ),
    ).toBe("Click “C”, then 6 more steps in Calculator");
    expect(agentComputerToolHeading({ tool: "apps" }, t)).toBe("List open apps");
    expect(agentComputerToolHeading({ tool: "screenshot", app: "Notes" }, t)).toBe("Look at Notes");
    expect(agentComputerToolHeading({ tool: "observe" }, t)).toBe("Observe an app");
  });
});
