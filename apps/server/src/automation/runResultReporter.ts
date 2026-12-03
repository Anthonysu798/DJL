// FILE: runResultReporter.ts
// Purpose: Lets a chat's Work tools record a routine run's own result (`djl_report_result`).
// Layer: Server automation helper
// Exports: registerAutomationRunReporter, reportAutomationRunResult.
//
// The Work MCP server is built inside the provider runtime, which the automation service itself
// depends on, so the server cannot ask for the service. The service registers here when it
// starts instead, the same way video transcription reaches the marketing tools.

import type { ThreadId } from "@djl/contracts";

import { parseAutomationRunReport, type AutomationRunReport } from "./runResult.ts";

export type AutomationRunReporter = (
  threadId: ThreadId,
  report: AutomationRunReport,
) => Promise<void>;

let reporter: AutomationRunReporter | null = null;

export function registerAutomationRunReporter(next: AutomationRunReporter): () => void {
  reporter = next;
  return () => {
    if (reporter === next) reporter = null;
  };
}

/** Checks the tool's arguments, then records them on the chat's running routine run. */
export async function reportAutomationRunResult(threadId: ThreadId, raw: unknown) {
  const report = parseAutomationRunReport(raw);
  if (!reporter) throw new Error("Routine results are unavailable in this runtime.");
  await reporter(threadId, report);
  return {
    recorded: true,
    headline: report.headline,
    next: "The result card is saved. Finish with a short reply; do not report again for this run.",
  };
}
