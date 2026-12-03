import { describe, expect, it } from "vitest";

import {
  automationReportedRunResult,
  keepReportedRunResult,
  parseAutomationRunReport,
} from "./runResult.ts";

describe("parseAutomationRunReport", () => {
  it("reads a full report and maps alert to error", () => {
    expect(
      parseAutomationRunReport({
        headline: "  3 new leads ",
        summary: "Three leads came in overnight.",
        metrics: [
          { label: "New leads", value: 3 },
          { label: "Revenue", value: 1250, unit: "USD" },
        ],
        severity: "alert",
      }),
    ).toEqual({
      headline: "3 new leads",
      summary: "Three leads came in overnight.",
      metrics: [
        { label: "New leads", value: 3 },
        { label: "Revenue", value: 1250, unit: "USD" },
      ],
      severity: "error",
    });
  });

  it("defaults severity to info and metrics to none", () => {
    expect(parseAutomationRunReport({ headline: "All quiet", summary: "Nothing new." })).toEqual({
      headline: "All quiet",
      summary: "Nothing new.",
      metrics: [],
      severity: "info",
    });
  });

  it("cuts long text to the stored limits", () => {
    const report = parseAutomationRunReport({
      headline: "h".repeat(200),
      summary: "s".repeat(3000),
      metrics: [{ label: "l".repeat(60), value: 1, unit: "u".repeat(20) }],
    });
    expect(report.headline).toHaveLength(120);
    expect(report.summary).toHaveLength(2000);
    expect(report.metrics[0]?.label).toHaveLength(40);
    expect(report.metrics[0]?.unit).toHaveLength(12);
  });

  it("rejects a missing headline, bad metrics and unknown severity with plain errors", () => {
    expect(() => parseAutomationRunReport({ summary: "x" })).toThrow(/headline/);
    expect(() => parseAutomationRunReport({ headline: "x", summary: " " })).toThrow(/summary/);
    expect(() =>
      parseAutomationRunReport({ headline: "x", summary: "y", metrics: [{ label: "a" }] }),
    ).toThrow(/number/);
    expect(() =>
      parseAutomationRunReport({
        headline: "x",
        summary: "y",
        metrics: Array.from({ length: 9 }, (_, index) => ({ label: `m${index}`, value: index })),
      }),
    ).toThrow(/8/);
    expect(() =>
      parseAutomationRunReport({ headline: "x", summary: "y", severity: "panic" }),
    ).toThrow(/severity/);
  });
});

describe("automationReportedRunResult", () => {
  const report = parseAutomationRunReport({
    headline: "2 overdue invoices",
    summary: "Two invoices are past due.",
    metrics: [{ label: "Overdue", value: 2 }],
    severity: "warning",
  });

  it("marks warnings and alerts as needing attention", () => {
    expect(automationReportedRunResult({ baseResult: null, report })).toEqual({
      outcome: "needs-attention",
      summary: "Two invoices are past due.",
      severity: "warning",
      headline: "2 overdue invoices",
      metrics: [{ label: "Overdue", value: 2 }],
      unread: true,
      archivedAt: null,
    });
  });

  it("keeps read and archive state from the existing result", () => {
    const merged = automationReportedRunResult({
      baseResult: {
        outcome: "unknown",
        summary: null,
        unread: false,
        archivedAt: "2026-12-01T00:00:00.000Z",
      },
      report: { ...report, severity: "info" },
    });
    expect(merged.outcome).toBe("findings");
    expect(merged.unread).toBe(false);
    expect(merged.archivedAt).toBe("2026-12-01T00:00:00.000Z");
  });
});

describe("keepReportedRunResult", () => {
  const succeeded = {
    outcome: "unknown" as const,
    summary: null,
    unread: true,
    archivedAt: null,
  };

  it("keeps what the run reported when the run finishes", () => {
    const reported = automationReportedRunResult({
      baseResult: null,
      report: parseAutomationRunReport({ headline: "All quiet", summary: "Nothing new." }),
    });
    expect(keepReportedRunResult(succeeded, reported)).toEqual({ ...succeeded, ...reported });
  });

  it("changes nothing when the run reported nothing", () => {
    expect(keepReportedRunResult(succeeded, null)).toBe(succeeded);
  });
});
