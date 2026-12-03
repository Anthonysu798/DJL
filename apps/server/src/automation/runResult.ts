// FILE: runResult.ts
// Purpose: Builds and normalizes automation run-history result payloads.
// Layer: Server automation helper
// Exports: summary/reason normalizers, AI completion-evaluation result builders, and the
//          result a routine reports itself (`djl_report_result`).
// Depends on: automation run-result contracts shared with the web app.

import {
  AUTOMATION_RUN_HEADLINE_MAX_CHARS,
  AUTOMATION_RUN_METRICS_MAX,
  type AutomationRunMetric,
  type AutomationRunResult,
} from "@djl/contracts";

const AUTOMATION_RUN_RESULT_SUMMARY_MAX_CHARS = 2_000;
const AUTOMATION_COMPLETION_REASON_MAX_CHARS = 1_000;

export type AutomationCompletionEvaluation = NonNullable<
  AutomationRunResult["completionEvaluation"]
>;

export function automationRunResultSummary(
  value: string | null | undefined,
  fallback?: string,
): string | null {
  const summary = value ?? fallback ?? null;
  const trimmed = summary?.trim();
  return trimmed ? trimmed.slice(0, AUTOMATION_RUN_RESULT_SUMMARY_MAX_CHARS) : null;
}

export function normalizeAutomationCompletionReason(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed.slice(0, AUTOMATION_COMPLETION_REASON_MAX_CHARS) : "No reason given.";
}

export function failedAutomationCompletionEvaluation(
  reason: string,
): AutomationCompletionEvaluation {
  return {
    stopMatched: false,
    confidence: 0,
    reason: normalizeAutomationCompletionReason(reason),
  };
}

// Merges a stop-check evaluation into the latest run result without clobbering read/archive state.
export function automationCompletionRunResult(input: {
  readonly baseResult: AutomationRunResult | null;
  readonly evaluation: AutomationCompletionEvaluation;
  readonly matched: boolean;
  readonly summary?: string;
  readonly severity?: NonNullable<AutomationRunResult["severity"]>;
  readonly unread?: boolean;
}): AutomationRunResult {
  const base = input.baseResult ?? {
    outcome: "unknown" as const,
    summary: null,
    unread: true,
    archivedAt: null,
  };

  return {
    ...base,
    outcome: input.matched ? "no-findings" : base.outcome,
    summary: input.matched
      ? automationRunResultSummary(`Stopped: ${input.evaluation.reason}`)
      : input.summary !== undefined
        ? automationRunResultSummary(input.summary)
        : automationRunResultSummary(input.evaluation.reason),
    severity: input.matched ? "info" : (input.severity ?? base.severity),
    unread: input.unread ?? base.unread,
    completionEvaluation: input.evaluation,
  };
}

/** What a routine run says about itself through `djl_report_result`. */
export interface AutomationRunReport {
  readonly headline: string;
  readonly summary: string;
  readonly metrics: ReadonlyArray<AutomationRunMetric>;
  readonly severity: NonNullable<AutomationRunResult["severity"]>;
}

const METRIC_LABEL_MAX_CHARS = 40;
const METRIC_UNIT_MAX_CHARS = 12;

function requiredText(value: unknown, field: string, max: number): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new Error(`"${field}" is required: a short line of text.`);
  return text.slice(0, max);
}

/**
 * Reads the tool's arguments into a report. Long text is cut to what the run result stores; a
 * missing field, a metric without a number or an unknown severity is an error the bot can fix.
 * "alert" is stored as "error", the strongest severity a run result has.
 */
export function parseAutomationRunReport(raw: unknown): AutomationRunReport {
  const input = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  const headline = requiredText(input.headline, "headline", AUTOMATION_RUN_HEADLINE_MAX_CHARS);
  const summary = requiredText(input.summary, "summary", AUTOMATION_RUN_RESULT_SUMMARY_MAX_CHARS);
  const rawMetrics = input.metrics ?? [];
  if (!Array.isArray(rawMetrics)) throw new Error('"metrics" must be a list.');
  if (rawMetrics.length > AUTOMATION_RUN_METRICS_MAX) {
    throw new Error(
      `Report at most ${AUTOMATION_RUN_METRICS_MAX} metrics; pick the ones that matter most.`,
    );
  }
  const metrics = rawMetrics.map((entry: unknown): AutomationRunMetric => {
    const metric =
      typeof entry === "object" && entry !== null ? (entry as Record<string, unknown>) : {};
    const label = requiredText(metric.label, "metrics[].label", METRIC_LABEL_MAX_CHARS);
    if (typeof metric.value !== "number" || !Number.isFinite(metric.value)) {
      throw new Error(`Metric "${label}" needs a number as its value.`);
    }
    const unit =
      typeof metric.unit === "string" ? metric.unit.trim().slice(0, METRIC_UNIT_MAX_CHARS) : "";
    return { label, value: metric.value, ...(unit ? { unit } : {}) };
  });
  const severity = input.severity ?? "info";
  if (severity !== "info" && severity !== "warning" && severity !== "alert") {
    throw new Error('"severity" must be "info", "warning" or "alert".');
  }
  return { headline, summary, metrics, severity: severity === "alert" ? "error" : severity };
}

// Merges a routine's own report into its run result without clobbering read/archive state.
export function automationReportedRunResult(input: {
  readonly baseResult: AutomationRunResult | null;
  readonly report: AutomationRunReport;
}): AutomationRunResult {
  const base = input.baseResult ?? {
    outcome: "unknown" as const,
    summary: null,
    unread: true,
    archivedAt: null,
  };
  return {
    ...base,
    outcome: input.report.severity === "info" ? "findings" : "needs-attention",
    summary: input.report.summary,
    severity: input.report.severity,
    headline: input.report.headline,
    metrics: input.report.metrics,
  };
}

/** A run that reported its own result keeps it when it finishes, instead of a blank "unknown". */
export function keepReportedRunResult(
  next: AutomationRunResult,
  previous: AutomationRunResult | null,
): AutomationRunResult {
  if (!previous?.headline) return next;
  return {
    ...next,
    outcome: previous.outcome,
    summary: previous.summary,
    ...(previous.severity ? { severity: previous.severity } : {}),
    headline: previous.headline,
    ...(previous.metrics ? { metrics: previous.metrics } : {}),
  };
}
