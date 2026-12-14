// FILE: timelineSteps.ts
// Purpose: Reads a turn's work into the steps a buddy's chat draws on one thread: a thought, a web
//          search (with its query), a page read (with its site), or any other tool step.
// Layer: Chat transcript logic

import { readableStepName } from "~/bots/useBotCurrentAction";
import { describeLinkChip } from "~/lib/linkChips";
import { extractWebFetchUrl } from "~/lib/toolCallLabel";
import type { WorkLogEntry } from "~/session-logic";

import { deriveWorkStatusKind, type WorkStatusKind } from "../MessagesTimeline.logic";

export type TimelineStep =
  | {
      readonly kind: "thought";
      readonly id: string;
      readonly text: string;
      readonly markdown: boolean;
    }
  | {
      readonly kind: "search";
      readonly id: string;
      readonly query: string | null;
      readonly entry: WorkLogEntry;
    }
  | {
      readonly kind: "read";
      readonly id: string;
      readonly url: string;
      readonly label: string;
      readonly entry: WorkLogEntry;
    }
  | {
      readonly kind: "tool";
      readonly id: string;
      readonly title: string;
      readonly detail: string | null;
      readonly status: WorkStatusKind;
      readonly entry: WorkLogEntry;
    }
  /** Kept as the chat already draws it: subagent runs and pictures carry more than one line. */
  | { readonly kind: "rich"; readonly id: string; readonly entry: WorkLogEntry };

const oneLine = (text: string | null | undefined) => text?.replace(/\s+/g, " ").trim() || null;

/**
 * The words searched for: the step's own query, Claude's `WebSearch: {"query": …}`, or a plain
 * detail. Null when the step does not say, so the chat reads "Searched the web".
 */
export function searchQueryOf(
  entry: Pick<WorkLogEntry, "detail" | "preview" | "label" | "searchQuery">,
): string | null {
  if (entry.searchQuery) return oneLine(entry.searchQuery);
  const detail = entry.detail ?? "";
  const json = detail.indexOf("{");
  if (json >= 0) {
    try {
      const parsed = JSON.parse(detail.slice(json)) as { query?: unknown };
      if (typeof parsed.query === "string" && parsed.query.trim()) return oneLine(parsed.query)!;
    } catch {
      // Not JSON after all: fall through to the plain text.
    }
  }
  return oneLine(json === 0 ? null : detail) ?? oneLine(entry.preview);
}

function isWebSearch(entry: WorkLogEntry): boolean {
  const tool = (entry.toolName ?? "").toLowerCase().replace(/[^a-z]/g, "");
  return entry.itemType === "web_search" || tool === "websearch" || tool === "searchweb";
}

/** Notes about the chat itself (a provider goal, an account switch, a fresh session), not work. */
export function isTimelineNote(entry: WorkLogEntry): boolean {
  return (
    entry.providerGoal !== undefined ||
    entry.accountSwitch !== undefined ||
    entry.freshSession !== undefined
  );
}

/** The steps among these entries, notes left out. */
export function timelineStepsOf(entries: readonly WorkLogEntry[]): TimelineStep[] {
  return entries.filter((entry) => !isTimelineNote(entry)).map(describeWorkStep);
}

export function describeWorkStep(entry: WorkLogEntry): TimelineStep {
  if ((entry.subagents?.length ?? 0) > 0 || entry.itemType === "image_view") {
    return { kind: "rich", id: entry.id, entry };
  }
  if (entry.tone === "thinking" || entry.activityKind === "task.progress") {
    const text = entry.detail?.trim() || entry.preview?.trim() || entry.label;
    return { kind: "thought", id: entry.id, text, markdown: false };
  }
  const url = extractWebFetchUrl({ toolName: entry.toolName, detail: entry.detail });
  if (url) {
    return { kind: "read", id: entry.id, url, label: describeLinkChip(url).label, entry };
  }
  if (isWebSearch(entry)) {
    return { kind: "search", id: entry.id, query: searchQueryOf(entry), entry };
  }
  const detail = oneLine(entry.command) ?? oneLine(entry.detail);
  const title = readableStepName(entry.toolTitle ?? entry.label);
  return {
    kind: "tool",
    id: entry.id,
    title,
    // A detail that is raw JSON arguments reads as noise; the title already says what it did.
    detail: detail && !detail.startsWith("{") && detail !== title ? detail : null,
    status: deriveWorkStatusKind(entry),
    entry,
  };
}

/** How many of these steps went to the web, for the fold's "· 3 searches". */
export function countLookups(steps: readonly TimelineStep[]): number {
  return steps.filter((step) => step.kind === "search" || step.kind === "read").length;
}
