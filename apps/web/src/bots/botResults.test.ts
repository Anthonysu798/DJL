import {
  type AutomationDefinition,
  type AutomationRun,
  type AutomationRunResult,
  type Bot,
  ProjectId,
} from "@djl/contracts";
import { describe, expect, it } from "vitest";

import { botWeekSummaries, metricChanges, reportedRuns } from "./botResults";
import { TIDY_MEMORY_PROMPT } from "./botRoutines";

const result = (overrides: Partial<AutomationRunResult> = {}): AutomationRunResult => ({
  outcome: "findings",
  summary: "Summary.",
  severity: "info",
  headline: "Headline",
  unread: true,
  archivedAt: null,
  ...overrides,
});

let counter = 0;
const run = (
  at: string,
  overrides: {
    automationId?: string;
    projectId?: string;
    result?: AutomationRunResult | null;
  } = {},
) =>
  ({
    id: `run-${++counter}`,
    automationId: overrides.automationId ?? "routine-a",
    projectId: overrides.projectId ?? "p-scout",
    status: "succeeded",
    scheduledFor: at,
    startedAt: at,
    finishedAt: at,
    result: overrides.result === undefined ? result() : overrides.result,
  }) as unknown as AutomationRun;

describe("reportedRuns", () => {
  it("keeps the routine's runs that reported a result, newest first", () => {
    const old = run("2026-12-01T09:00:00.000Z");
    const blank = run("2026-12-02T08:00:00.000Z", {
      result: result({ headline: undefined }),
    });
    const other = run("2026-12-02T09:00:00.000Z", { automationId: "routine-b" });
    const latest = run("2026-12-02T10:00:00.000Z");
    expect(reportedRuns([old, blank, other, latest], "routine-a")).toEqual([latest, old]);
  });
});

describe("metricChanges", () => {
  it("compares each metric with the newest earlier run that has the same label", () => {
    const latest = run("2026-12-03T09:00:00.000Z", {
      result: result({
        metrics: [
          { label: "Leads", value: 12 },
          { label: "Revenue", value: 900, unit: "USD" },
          { label: "Refunds", value: 2 },
          { label: "New", value: 5 },
        ],
      }),
    });
    const previous = run("2026-12-02T09:00:00.000Z", {
      result: result({ metrics: [{ label: "Leads", value: 10 }] }),
    });
    const older = run("2026-12-01T09:00:00.000Z", {
      result: result({
        metrics: [
          { label: "Revenue", value: 1000 },
          { label: "Refunds", value: 2 },
        ],
      }),
    });
    expect(metricChanges(latest, [previous, older])).toEqual([
      { label: "Leads", value: 12, change: { direction: "up", percent: 20 } },
      { label: "Revenue", value: 900, unit: "USD", change: { direction: "down", percent: -10 } },
      { label: "Refunds", value: 2, change: { direction: "same", percent: 0 } },
      { label: "New", value: 5, change: null },
    ]);
  });

  it("gives no percent when the earlier value was zero", () => {
    const latest = run("2026-12-03T09:00:00.000Z", {
      result: result({ metrics: [{ label: "Leads", value: 3 }] }),
    });
    const previous = run("2026-12-02T09:00:00.000Z", {
      result: result({ metrics: [{ label: "Leads", value: 0 }] }),
    });
    expect(metricChanges(latest, [previous])[0]?.change).toEqual({
      direction: "up",
      percent: null,
    });
  });
});

describe("botWeekSummaries", () => {
  const now = new Date("2026-12-08T12:00:00.000Z");
  const bot = (id: string) =>
    ({ id, name: id, projectId: ProjectId.makeUnsafe(`p-${id}`) }) as unknown as Bot;
  const tidy = {
    id: "tidy",
    projectId: "p-scout",
    prompt: TIDY_MEMORY_PROMPT,
  } as unknown as AutomationDefinition;

  it("counts each bot's runs this week, those needing attention, and its latest headline", () => {
    const runs = [
      run("2026-11-30T09:00:00.000Z", { result: result({ headline: "Too old" }) }),
      run("2026-12-03T09:00:00.000Z", { result: result({ headline: "Quiet day" }) }),
      run("2026-12-05T09:00:00.000Z", {
        result: result({ outcome: "needs-attention", severity: "error", headline: "2 refunds" }),
      }),
      run("2026-12-06T09:00:00.000Z", { result: null }),
      run("2026-12-07T03:00:00.000Z", { automationId: "tidy" }),
    ];
    expect(botWeekSummaries([bot("scout"), bot("idle")], [tidy], runs, now)).toEqual([
      { bot: bot("scout"), runs: 3, attention: 1, headline: "2 refunds" },
    ]);
  });
});
