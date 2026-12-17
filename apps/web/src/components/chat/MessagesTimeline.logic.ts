// FILE: MessagesTimeline.logic.ts
// Purpose: Owns the pure row-derivation helpers used by the transcript hot path.
// Layer: Web chat presentation helpers
// Exports: row derivation, structural sharing, copy/timer helpers

import type { VoiceCallLine } from "../../voice/voiceCallStore";
import { t } from "~/i18n";
import {
  STUDIO_OUTPUTS_ACTIVITY_KIND,
  type AgentComputerToolLabel,
  type MessageId,
  type TurnId,
} from "@djl/contracts";
import { isProviderProtocolOnlyText } from "@djl/shared/chatThreads";
import {
  type ProviderHandoffMarker,
  type TimelineEntry,
  type WorkLogEntry,
  formatElapsed,
  isProviderGoalProgress,
} from "../../session-logic";
import { normalizeCompactToolLabel as normalizeCompactToolLabelValue } from "../../lib/toolCallLabel";
import {
  type ChatMessage,
  type ProposedPlan,
  type TurnDiffSummary,
  type WorktreeSetupSnapshot,
  type WorktreeSetupStep,
} from "../../types";

export const MAX_VISIBLE_WORK_LOG_ENTRIES = 6;

/** A computer tool call in plain words: "Click “5” in Calculator", "Type 42 characters in Word". */
export function agentComputerToolHeading(
  label: AgentComputerToolLabel,
  translate: typeof t = t,
): string {
  const app = label.app;
  if (label.tool === "apps") return translate("chat:computerTool.apps");
  if (label.tool !== "act")
    return app
      ? translate(`chat:computerTool.${label.tool}`, { app })
      : translate(`chat:computerTool.${label.tool}Unknown`);
  const first = label.first;
  const named = (key: string) =>
    first?.label
      ? translate(`chat:computerTool.steps.${key}`, { label: first.label })
      : translate(`chat:computerTool.steps.${key}Unnamed`);
  let step: string;
  switch (first?.kind) {
    case "click":
      step = named("click");
      break;
    case "set_value":
      step = named("setValue");
      break;
    case "select":
      step = named("select");
      break;
    case "focus":
      step = named("focus");
      break;
    case "type":
      step = translate("chat:computerTool.steps.type", { count: first.chars ?? 0 });
      break;
    case "press":
      step = translate("chat:computerTool.steps.press", { key: first.key ?? "" });
      break;
    case "scroll":
      step = translate("chat:computerTool.steps.scroll");
      break;
    case "launch":
      return translate("chat:computerTool.steps.launch", { app: app ?? "" });
    case "wait":
      step = translate("chat:computerTool.steps.wait");
      break;
    default:
      step = translate("chat:computerTool.steps.act");
  }
  const more = (label.count ?? 1) - 1;
  if (more > 0) step = translate("chat:computerTool.more", { step, count: more });
  return app ? translate("chat:computerTool.inApp", { step, app }) : step;
}

/** A work row for one of DJL's computer tools; Claude names its MCP tools only in the title. */
export function isAgentComputerWorkEntry(entry: {
  readonly toolName?: string | undefined;
  readonly toolTitle?: string | undefined;
  readonly label: string;
}): boolean {
  return [entry.toolName, entry.toolTitle, entry.label].some(isAgentComputerToolName);
}

/** DJL's own computer-use tools, as each provider names an MCP tool of the chat's Work server. */
export function isAgentComputerToolName(toolName: string | undefined): boolean {
  const name = toolName?.trim().toLowerCase() ?? "";
  return /^(?:.*djl_work_[0-9a-f]+(?:__|[_.:/]))?computer_(?:apps|observe|act|screenshot)$/.test(
    name,
  );
}

// Ordered item folded into a settled turn's single "Worked for Xs" disclosure.
// A turn can interleave tool work and intermediate assistant narration
// (preambles), so the collapsed panel keeps both in chronological order.
export type CollapsedTurnItem =
  | { kind: "work"; id: string; entry: WorkLogEntry }
  | { kind: "narration"; id: string; message: ChatMessage };

export interface TimelineDurationMessage {
  id: string;
  role: "user" | "assistant" | "system";
  createdAt: string;
  turnId?: string | null;
  completedAt?: string | undefined;
}

interface TimelineDiffMessage {
  id: MessageId;
  role: "user" | "assistant" | "system";
  turnId: TurnId | null;
}

export type MessagesTimelineRow =
  | {
      kind: "work";
      id: string;
      createdAt: string;
      groupedEntries: WorkLogEntry[];
    }
  | {
      kind: "message";
      id: string;
      createdAt: string;
      message: ChatMessage;
      leadingWorkEntries?: WorkLogEntry[];
      leadingWorkGroupId?: string;
      inlineWorkEntries?: WorkLogEntry[];
      inlineWorkGroupId?: string;
      collapsedTurnItems?: CollapsedTurnItem[];
      collapsedWorkElapsed?: string | null;
      durationStart: string;
      showAssistantCopyButton: boolean;
      assistantCopyStreaming: boolean;
      assistantTurnDiffSummary?: TurnDiffSummary | undefined;
      // True while this row's turn is still running. The end-of-turn changes
      // card (Undo / Review) is held back until the turn settles so it cannot
      // pre-empt the composer's live changes strip mid-turn.
      assistantTurnInProgress?: boolean | undefined;
      revertTurnCount?: number | undefined;
    }
  | {
      kind: "proposed-plan";
      id: string;
      createdAt: string;
      proposedPlan: ProposedPlan;
    }
  | {
      // Divider where the chat moved to another provider in place.
      kind: "provider-handoff";
      id: string;
      createdAt: string;
      handoff: ProviderHandoffMarker;
    }
  | {
      // A line from a voice call started in this chat.
      kind: "voice-call";
      id: string;
      createdAt: string;
      line: VoiceCallLine;
    }
  // `status` is set only in the simple view, where this row is the whole live turn.
  | {
      kind: "working";
      id: string;
      createdAt: string | null;
      status?: WorkStatusKind;
      /** A buddy's chat: the live turn's steps so far, oldest first, shown as a timeline. */
      liveSteps?: WorkLogEntry[];
    }
  | {
      // Live-turn header that mirrors the settled "Worked for Xs" disclosure
      // (label + full-width divider), but is non-collapsible and counts up while
      // the turn is still running. Sits at the top of the active turn.
      kind: "working-header";
      id: string;
      createdAt: string;
    }
  | {
      // Transient "Preparing worktree..." step card shown during the New
      // worktree first-send setup. `open` drives the shared disclosure close
      // animation while the presentation hook keeps the row mounted.
      kind: "worktree-setup";
      id: string;
      steps: ReadonlyArray<WorktreeSetupStep>;
      open: boolean;
    };

export interface StableMessagesTimelineRowsState {
  byId: Map<string, MessagesTimelineRow>;
  result: MessagesTimelineRow[];
}

export function computeMessageDurationStart(
  messages: ReadonlyArray<TimelineDurationMessage>,
): Map<string, string> {
  const result = new Map<string, string>();
  let lastBoundary: string | null = null;

  for (const message of messages) {
    if (message.role === "user") {
      lastBoundary = message.createdAt;
    }
    result.set(message.id, lastBoundary ?? message.createdAt);
    if (message.role === "assistant" && message.completedAt) {
      lastBoundary = message.completedAt;
    }
  }

  return result;
}

export function normalizeCompactToolLabel(value: string): string {
  return normalizeCompactToolLabelValue(value);
}

export function resolveAssistantMessageCopyState({
  text,
  showCopyButton,
  streaming,
}: {
  text: string | null;
  showCopyButton: boolean;
  streaming: boolean;
}) {
  const normalizedText = text?.trim() && !isProviderProtocolOnlyText(text) ? text : null;
  return {
    text: normalizedText,
    visible: showCopyButton && normalizedText !== null && !streaming,
  };
}

type AssistantMessageDisplayInput = {
  readonly message: Pick<ChatMessage, "text" | "streaming">;
  readonly emptyResponseLabel: string;
  readonly protocolRecoveryLabel?: string;
  readonly leadingWorkEntries?: ReadonlyArray<WorkLogEntry>;
  readonly inlineWorkEntries?: ReadonlyArray<WorkLogEntry>;
  readonly collapsedTurnItems?: ReadonlyArray<CollapsedTurnItem>;
};

function isVisibleGeneratedImageEntry(entry: WorkLogEntry): boolean {
  return (
    entry.itemType === "image_generation" &&
    entry.activityKind === "tool.completed" &&
    entry.tone !== "error"
  );
}

/**
 * Resolves the markdown body for an assistant row. A completed image-generation
 * work item is already visible non-text output, so an adjacent empty provider
 * message must not add the misleading "(empty response)" placeholder. Truly
 * empty settled turns retain the placeholder, and live empty text stays blank.
 */
export function resolveAssistantMessageDisplayText(
  input: AssistantMessageDisplayInput,
): string | null {
  if (isProviderProtocolOnlyText(input.message.text)) {
    return input.protocolRecoveryLabel ?? null;
  }
  if (input.message.text) {
    return input.message.text;
  }
  if (input.message.streaming) {
    return "";
  }

  const hasVisibleGeneratedImage = [
    ...(input.leadingWorkEntries ?? []),
    ...(input.inlineWorkEntries ?? []),
    ...(input.collapsedTurnItems ?? []).flatMap((item) =>
      item.kind === "work" ? [item.entry] : [],
    ),
  ].some(isVisibleGeneratedImageEntry);

  return hasVisibleGeneratedImage ? null : input.emptyResponseLabel;
}

// Builds the "Files changed" lookup keyed by the last assistant row in the
// user-visible response segment. Provider mini-turns can emit diffs before the
// final answer, so the card follows the segment tail instead of the raw turn.
export function buildTurnDiffSummaryByAssistantMessageId(input: {
  turnDiffSummaries: ReadonlyArray<TurnDiffSummary>;
  messages: ReadonlyArray<TimelineDiffMessage>;
}): Map<MessageId, TurnDiffSummary> {
  const byMessageId = new Map<MessageId, TurnDiffSummary>();
  if (input.turnDiffSummaries.length === 0) return byMessageId;

  const summaryByTurnId = new Map<string, TurnDiffSummary>();
  for (const summary of input.turnDiffSummaries) {
    summaryByTurnId.set(summary.turnId, summary);
  }

  const messageIndexByTurnId = new Map<string, number>();
  for (let index = 0; index < input.messages.length; index += 1) {
    const message = input.messages[index]!;
    if (message.role !== "assistant" || !message.turnId) continue;
    messageIndexByTurnId.set(message.turnId, index);
  }

  for (const [turnId, summary] of summaryByTurnId) {
    const anchorIndex = messageIndexByTurnId.get(turnId);
    if (anchorIndex === undefined) continue;
    let terminalAssistantMessageId: MessageId | null = null;
    for (let index = anchorIndex; index < input.messages.length; index += 1) {
      const message = input.messages[index]!;
      if (index > anchorIndex && message.role === "user") break;
      if (message.role === "assistant") {
        terminalAssistantMessageId = message.id;
      }
    }
    if (!terminalAssistantMessageId) continue;

    byMessageId.set(
      terminalAssistantMessageId,
      mergeTurnDiffSummaries(byMessageId.get(terminalAssistantMessageId), summary),
    );
  }
  return byMessageId;
}

// Keeps multi-turn provider responses from losing earlier "Files changed" rows
// when several turn-diff summaries anchor to the same final assistant message.
function mergeTurnDiffSummaries(
  existing: TurnDiffSummary | undefined,
  next: TurnDiffSummary,
): TurnDiffSummary {
  if (!existing) {
    const checkpointTurnCounts = checkpointTurnCountsFor(next);
    return { ...next, checkpointTurnCounts };
  }

  const filesByPath = new Map(existing.files.map((file) => [file.path, file]));
  for (const file of next.files) {
    filesByPath.set(file.path, file);
  }
  const checkpointTurnCounts = new Set([
    ...checkpointTurnCountsFor(existing),
    ...checkpointTurnCountsFor(next),
  ]);
  const undoMetadata =
    checkpointTurnCountsFor(next).length > 0
      ? next
      : checkpointTurnCountsFor(existing).length > 0
        ? existing
        : next;
  const allDisplayedFilesUndoable = [existing, next].every(
    (summary) => summary.files.length === 0 || checkpointTurnCountsFor(summary).length > 0,
  );

  return {
    ...next,
    files: [...filesByPath.values()],
    checkpointRef: undoMetadata.checkpointRef,
    status: undoMetadata.status,
    checkpointTurnCount: undoMetadata.checkpointTurnCount,
    checkpointTurnCounts: allDisplayedFilesUndoable
      ? [...checkpointTurnCounts].toSorted((left, right) => left - right)
      : [],
  };
}

/** What a Work chat says the agent is doing, in place of the tool rows a Code chat shows. */
export type WorkStatusKind =
  | "reading"
  | "searching"
  | "writing"
  | "running"
  | "thinking"
  | "working";

// Mirrors workEntryIcon's reading of an entry, reduced to an everyday phrase.
export function deriveWorkStatusKind(entry: WorkLogEntry | undefined): WorkStatusKind {
  if (!entry || entry.tone === "thinking") return "thinking";
  const tool = (entry.toolName ?? "").toLowerCase().replace(/[^a-z]/g, "");
  if (entry.itemType === "web_search" || tool.startsWith("web")) return "searching";
  if (
    entry.requestKind === "file-change" ||
    entry.itemType === "file_change" ||
    (entry.changedFiles?.length ?? 0) > 0 ||
    ["write", "edit", "multiedit", "notebookedit"].includes(tool)
  )
    return "writing";
  if (
    entry.requestKind === "file-read" ||
    entry.itemType === "image_view" ||
    ["read", "readfile", "viewfile", "grep", "glob", "ls"].includes(tool)
  )
    return "reading";
  if (
    entry.requestKind === "command" ||
    entry.itemType === "command_execution" ||
    entry.command ||
    tool === "bash"
  )
    return "running";
  return "working";
}

// Codex reports a file it made with its own markup, `:codex-file-citation{path="…"}`, which
// DJL does not render. In a Work chat the file already has its card below the answer, and the
// raw line would put a full folder path in front of someone who should never see one.
export function hideAgentFileCitations(text: string): string {
  return text
    .replace(/[ \t]*:{1,2}codex-file-citation(?:\{[^}\n]*\}|\[[^\]\n]*\])[ \t]*/g, (match) =>
      /^[ \t]/.test(match) && /[ \t]$/.test(match) ? " " : "",
    )
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// The Code view shows the cited file as an openable chip instead: each citation becomes a markdown
// link to its path (named by the file), which ChatMarkdown renders as a file chip that opens the
// file in DJL's own viewer. Citations without a path are dropped like in Work.
const AGENT_FILE_CITATION_PATTERN = /:{1,2}codex-file-citation(?:\{([^}\n]*)\}|\[([^\]\n]*)\])/g;
const CITATION_PATH_ATTRIBUTE_PATTERN = /(?:^|\s)path="([^"\n]+)"/;

export function linkAgentFileCitations(text: string): string {
  return text.replace(
    AGENT_FILE_CITATION_PATTERN,
    (_match, braced?: string, bracketed?: string) => {
      const filePath = CITATION_PATH_ATTRIBUTE_PATTERN.exec(braced ?? bracketed ?? "")?.[1]?.trim();
      if (!filePath) return "";
      const name = filePath.split(/[\\/]/).findLast(Boolean) ?? filePath;
      // `[`/`]` in a file name would end the link text early; `<…>` keeps spaces in the target.
      return `[${name.replaceAll(/[[\]]/g, "")}](<${filePath}>)`;
    },
  );
}

interface StudioOutputActivity {
  readonly kind: string;
  readonly turnId: TurnId | null;
  readonly payload: unknown;
}

// The files each Work turn produced, keyed by the reply's final answer: the same anchor the
// Code view's changes card uses (buildTurnDiffSummaryByAssistantMessageId).
export function buildStudioOutputPathsByAssistantMessageId(input: {
  activities: ReadonlyArray<StudioOutputActivity>;
  messages: ReadonlyArray<TimelineDiffMessage>;
}): Map<MessageId, string[]> {
  const pathsByTurnId = new Map<string, Set<string>>();
  for (const activity of input.activities) {
    if (activity.kind !== STUDIO_OUTPUTS_ACTIVITY_KIND || !activity.turnId) continue;
    const files = (activity.payload as { data?: { files?: unknown } } | null)?.data?.files;
    if (!Array.isArray(files)) continue;
    const paths = pathsByTurnId.get(activity.turnId) ?? new Set<string>();
    for (const file of files) {
      const path = (file as { path?: unknown } | null)?.path;
      if (typeof path === "string" && path.trim()) paths.add(path.trim());
    }
    pathsByTurnId.set(activity.turnId, paths);
  }

  const byMessageId = new Map<MessageId, string[]>();
  for (let index = 0; index < input.messages.length; index += 1) {
    const message = input.messages[index]!;
    const paths = message.turnId ? pathsByTurnId.get(message.turnId) : undefined;
    if (message.role !== "assistant" || !paths || paths.size === 0) continue;
    // Walk to the last assistant message before the next user message.
    let terminal = message.id;
    for (let next = index + 1; next < input.messages.length; next += 1) {
      const following = input.messages[next]!;
      if (following.role === "user") break;
      if (following.role === "assistant") terminal = following.id;
    }
    byMessageId.set(terminal, [...new Set([...(byMessageId.get(terminal) ?? []), ...paths])]);
    pathsByTurnId.delete(message.turnId!);
  }
  return byMessageId;
}

// In the simple view a result the user asked for, or a failure they must know about, stays in
// sight; a failed tool call is a detail of the work and folds away with the rest.
function isSimpleViewResultEntry(entry: WorkLogEntry): boolean {
  return (
    isVisibleGeneratedImageEntry(entry) ||
    entry.automation !== undefined ||
    // Cards the person acts on: a site to publish, a hand-off, a routine to turn on, a draft to
    // approve, a plan, a pull request.
    entry.siteReady !== undefined ||
    entry.botHandoff !== undefined ||
    entry.botRoutine !== undefined ||
    entry.botApprovalId !== undefined ||
    entry.taskList !== undefined ||
    entry.pullRequest !== undefined ||
    (entry.tone === "error" && !entry.itemType)
  );
}

export function deriveTerminalAssistantMessageIds(
  messages: ReadonlyArray<TimelineDurationMessage>,
): Set<string> {
  const terminalAssistantMessageIds = new Set<string>();
  let latestAssistantMessageId: string | null = null;

  for (const message of messages) {
    if (message.role !== "assistant") {
      if (latestAssistantMessageId) {
        terminalAssistantMessageIds.add(latestAssistantMessageId);
        latestAssistantMessageId = null;
      }
      continue;
    }
    latestAssistantMessageId = message.id;
  }

  if (latestAssistantMessageId) {
    terminalAssistantMessageIds.add(latestAssistantMessageId);
  }

  return terminalAssistantMessageIds;
}

// Derives transcript rows from timeline entries while keeping live narration and
// tool rows in visual chronology. Work already waiting when assistant text
// arrives renders above that text; trailing work renders below it.
export function deriveMessagesTimelineRows(input: {
  timelineEntries: ReadonlyArray<TimelineEntry>;
  isWorking: boolean;
  worktreeSetup: WorktreeSetupSnapshot | null;
  worktreeSetupOpen: boolean;
  activeTurnInProgress?: boolean;
  activeTurnId?: TurnId | null | undefined;
  activeTurnStartedAt: string | null;
  turnDiffSummaryByAssistantMessageId: ReadonlyMap<MessageId, TurnDiffSummary>;
  revertTurnCountByUserMessageId: ReadonlyMap<MessageId, number>;
  /** Work chats: no tool rows or narration, one status row while a turn runs. */
  simpleView?: boolean;
  /** Buddy chats (simple view too): the live turn's steps stay, as a timeline on the status row. */
  liveSteps?: boolean;
}): MessagesTimelineRow[] {
  const nextRows: MessagesTimelineRow[] = [];
  const timelineMessages = input.timelineEntries.flatMap((entry) =>
    entry.kind === "message" ? [entry.message] : [],
  );
  const durationStartByMessageId = computeMessageDurationStart(timelineMessages);
  const terminalAssistantMessageIds = deriveTerminalAssistantMessageIds(timelineMessages);
  let pendingWorkGroup: Extract<MessagesTimelineRow, { kind: "work" }> | null = null;

  const appendWorkEntriesToPreviousAssistant = (
    groupedEntries: WorkLogEntry[],
    groupId: string,
  ): boolean => {
    const previousRow = nextRows.at(-1);
    if (
      !previousRow ||
      previousRow.kind !== "message" ||
      previousRow.message.role !== "assistant"
    ) {
      return false;
    }

    const nextInlineWorkEntries = previousRow.inlineWorkEntries
      ? [...previousRow.inlineWorkEntries, ...groupedEntries]
      : groupedEntries;

    if (groupedEntriesEqual(previousRow.inlineWorkEntries ?? [], nextInlineWorkEntries)) {
      return true;
    }

    previousRow.inlineWorkEntries = nextInlineWorkEntries;
    previousRow.inlineWorkGroupId ??= groupId;
    return true;
  };

  const flushPendingWorkGroup = (options?: { attachToPreviousAssistant?: boolean }) => {
    if (!pendingWorkGroup) return;
    const shouldAttachToPreviousAssistant = options?.attachToPreviousAssistant ?? true;
    if (
      !shouldAttachToPreviousAssistant ||
      !appendWorkEntriesToPreviousAssistant(pendingWorkGroup.groupedEntries, pendingWorkGroup.id)
    ) {
      nextRows.push(pendingWorkGroup);
    }
    pendingWorkGroup = null;
  };

  for (let index = 0; index < input.timelineEntries.length; index += 1) {
    const timelineEntry = input.timelineEntries[index];
    if (!timelineEntry) {
      continue;
    }

    if (timelineEntry.kind === "work") {
      const groupedEntries = [timelineEntry.entry];
      let cursor = index + 1;
      while (cursor < input.timelineEntries.length) {
        const nextEntry = input.timelineEntries[cursor];
        if (!nextEntry || nextEntry.kind !== "work") break;
        groupedEntries.push(nextEntry.entry);
        cursor += 1;
      }
      flushPendingWorkGroup();
      pendingWorkGroup = {
        kind: "work",
        id: timelineEntry.id,
        createdAt: timelineEntry.createdAt,
        groupedEntries,
      };
      index = cursor - 1;
      continue;
    }

    if (timelineEntry.kind === "voice-call") {
      flushPendingWorkGroup();
      nextRows.push({
        kind: "voice-call",
        id: timelineEntry.id,
        createdAt: timelineEntry.createdAt,
        line: timelineEntry.line,
      });
      continue;
    }

    if (timelineEntry.kind === "provider-handoff") {
      // Earlier work still belongs to the answer before the switch.
      flushPendingWorkGroup();
      nextRows.push({
        kind: "provider-handoff",
        id: timelineEntry.id,
        createdAt: timelineEntry.createdAt,
        handoff: timelineEntry.handoff,
      });
      continue;
    }

    if (timelineEntry.kind === "proposed-plan") {
      // A plan card is a visible mid-turn artifact. Keep adjacent work as its
      // own row so final turn collapse can preserve the true chronology.
      flushPendingWorkGroup({ attachToPreviousAssistant: false });
      nextRows.push({
        kind: "proposed-plan",
        id: timelineEntry.id,
        createdAt: timelineEntry.createdAt,
        proposedPlan: timelineEntry.proposedPlan,
      });
      continue;
    }

    const leadingWorkEntries =
      timelineEntry.message.role === "assistant" ? pendingWorkGroup?.groupedEntries : undefined;
    const leadingWorkGroupId =
      timelineEntry.message.role === "assistant" ? pendingWorkGroup?.id : undefined;
    if (timelineEntry.message.role === "assistant") {
      pendingWorkGroup = null;
    } else {
      flushPendingWorkGroup();
    }

    const assistantTurnStillInProgress =
      timelineEntry.message.role === "assistant" &&
      input.activeTurnInProgress === true &&
      input.activeTurnId != null &&
      timelineEntry.message.turnId === input.activeTurnId;

    nextRows.push({
      kind: "message",
      id: timelineEntry.id,
      createdAt: timelineEntry.createdAt,
      message: timelineEntry.message,
      ...(leadingWorkEntries ? { leadingWorkEntries } : {}),
      ...(leadingWorkGroupId ? { leadingWorkGroupId } : {}),
      durationStart:
        durationStartByMessageId.get(timelineEntry.message.id) ?? timelineEntry.message.createdAt,
      showAssistantCopyButton:
        timelineEntry.message.role === "assistant" &&
        terminalAssistantMessageIds.has(timelineEntry.message.id),
      assistantCopyStreaming: timelineEntry.message.streaming || assistantTurnStillInProgress,
      assistantTurnInProgress: assistantTurnStillInProgress,
      assistantTurnDiffSummary:
        timelineEntry.message.role === "assistant"
          ? input.turnDiffSummaryByAssistantMessageId.get(timelineEntry.message.id)
          : undefined,
      revertTurnCount:
        timelineEntry.message.role === "user"
          ? input.revertTurnCountByUserMessageId.get(timelineEntry.message.id)
          : undefined,
    });
  }

  // Keep any trailing work summary visually attached to the last answer so a
  // completed chat does not end with a detached tool-log footer.
  flushPendingWorkGroup();

  if (input.worktreeSetup) {
    nextRows.push({
      kind: "worktree-setup",
      id: "worktree-setup-row",
      steps: input.worktreeSetup.steps,
      open: input.worktreeSetupOpen,
    });
  }

  // The generic Thinking shimmer remains the single live status. Provider work
  // rows are transcript history and must never replace it.
  if (input.isWorking && !(input.worktreeSetup && input.worktreeSetupOpen)) {
    nextRows.push({
      kind: "working",
      id: "working-indicator-row",
      createdAt: input.activeTurnStartedAt,
    });
  }

  collapseSettledTurns(nextRows, {
    terminalAssistantMessageIds,
    activeTurnInProgress: input.activeTurnInProgress ?? false,
    activeTurnId: input.activeTurnId ?? null,
    simpleView: input.simpleView ?? false,
  });

  if (input.simpleView) {
    const { status, liveEntries } = hideWorkDetail(nextRows, input.isWorking);
    const working = nextRows.at(-1);
    if (working?.kind === "working") {
      working.status = status;
      if (input.liveSteps && liveEntries.length > 0) {
        working.liveSteps = liveEntries.slice(-LIVE_STEPS_SHOWN);
      }
    }
    return nextRows;
  }

  // The live turn wears a "Working for Xs" header + divider — the counting-up
  // twin of a settled turn's "Worked for Xs" disclosure. It anchors to the top
  // of the active turn (right after the user message that opened it) and needs a
  // real start time to count from; the trailing "Thinking" shimmer covers the
  // gap before one exists. Inserted after collapse so folding is untouched.
  if (
    input.isWorking &&
    input.activeTurnStartedAt &&
    !(input.worktreeSetup && input.worktreeSetupOpen)
  ) {
    nextRows.splice(findLiveTurnHeaderInsertIndex(nextRows), 0, {
      kind: "working-header",
      id: "working-header-row",
      createdAt: input.activeTurnStartedAt,
    });
  }

  return nextRows;
}

// The live turn starts at the most recent user message, so its header slots in
// right after it. Absent any user message (degenerate transcripts) the header
// leads the transcript so the "Working for" copy is never lost.
function findLiveTurnHeaderInsertIndex(rows: ReadonlyArray<MessagesTimelineRow>): number {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]!;
    if (row.kind === "message" && row.message.role === "user") {
      return index + 1;
    }
  }
  return 0;
}

// Returns the terminal assistant only when it is still the transcript tail.
// A newer user message means the next turn has begun but has not produced text yet.
function findTailTerminalAssistantMessageId(
  rows: ReadonlyArray<MessagesTimelineRow>,
  terminalAssistantMessageIds: ReadonlySet<string>,
): string | null {
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]!;
    if (row.kind !== "message") {
      continue;
    }
    return row.message.role === "assistant" && terminalAssistantMessageIds.has(row.message.id)
      ? row.message.id
      : null;
  }
  return null;
}

// Post-pass: collapse each *settled* turn into a single "Worked for Xs"
// disclosure on the turn's terminal assistant message. Unlike a per-message
// collapse, this folds every non-terminal assistant narration (preambles) AND
// the turn's tool work into one ordered group, so the transcript shows a single
// toggle + the final answer per turn (Remodex-style). The live turn stays
// expanded/inline so streaming output is never hidden behind a toggle.
function collapseSettledTurns(
  rows: MessagesTimelineRow[],
  options: {
    terminalAssistantMessageIds: ReadonlySet<string>;
    activeTurnInProgress: boolean;
    activeTurnId: TurnId | null;
    simpleView: boolean;
  },
): void {
  const { terminalAssistantMessageIds, activeTurnInProgress, activeTurnId } = options;
  const lastTerminalAssistantMessageId = activeTurnInProgress
    ? findTailTerminalAssistantMessageId(rows, terminalAssistantMessageIds)
    : null;

  for (let pass = rows.length - 1; pass >= 0; pass -= 1) {
    const row = rows[pass]!;
    if (row.kind !== "message" || row.message.role !== "assistant") continue;
    // Only the terminal message of a turn owns the collapsed group.
    if (!terminalAssistantMessageIds.has(row.message.id)) continue;
    // Never collapse the live turn: streaming text or the in-progress turn stays
    // inline so the user sees output as it arrives.
    if (row.message.streaming) continue;
    const turnId = row.message.turnId ?? null;
    const turnIsActive =
      activeTurnInProgress &&
      (activeTurnId != null
        ? (turnId != null && turnId === activeTurnId) ||
          row.message.id === lastTerminalAssistantMessageId
        : row.message.id === lastTerminalAssistantMessageId);
    if (turnIsActive) continue;

    // Scan back to the response boundary collecting rows to fold. Provider
    // mini-turns can have distinct turnIds inside one assistant answer, so the
    // user message boundary is the stable UI grouping point.
    const foldIndices: number[] = [];
    for (let scan = pass - 1; scan >= 0; scan -= 1) {
      const prev = rows[scan]!;
      if (prev.kind === "work") {
        foldIndices.push(scan);
        continue;
      }
      if (prev.kind === "message" && prev.message.role === "assistant") {
        foldIndices.push(scan);
        continue;
      }
      if (prev.kind === "proposed-plan") {
        // The plan card stays visible, but it should not strand earlier
        // narration/work outside the final "Worked for..." disclosure.
        continue;
      }
      break;
    }
    foldIndices.reverse();

    const collapsedItems: CollapsedTurnItem[] = [];
    // The disclosure folds everything back to the user boundary, so "Worked
    // for" must start where the folded segment starts. The terminal row's own
    // durationStart advances past intermediate *completed* assistant messages
    // (e.g. a failed attempt before a retry), which would report only the tail
    // of the turn instead of the full run.
    let collapsedStart = row.durationStart;
    for (const index of foldIndices) {
      const folded = rows[index]!;
      if (folded.kind === "work") {
        collapsedStart = earliestTimestamp(collapsedStart, folded.createdAt);
        collectWorkItems(folded.groupedEntries, collapsedItems);
      } else if (folded.kind === "message" && folded.message.role === "assistant") {
        collapsedStart = earliestTimestamp(collapsedStart, folded.durationStart);
        if (folded.assistantTurnDiffSummary) {
          row.assistantTurnDiffSummary = mergeTurnDiffSummaries(
            folded.assistantTurnDiffSummary,
            row.assistantTurnDiffSummary ?? folded.assistantTurnDiffSummary,
          );
        }
        if (folded.leadingWorkEntries) collectWorkItems(folded.leadingWorkEntries, collapsedItems);
        if (folded.collapsedTurnItems) collapsedItems.push(...folded.collapsedTurnItems);
        collapsedItems.push({ kind: "narration", id: folded.message.id, message: folded.message });
        if (folded.inlineWorkEntries) collectWorkItems(folded.inlineWorkEntries, collapsedItems);
      }
    }
    // The terminal's own work rows are details around the final answer; fold
    // them into the disclosure so completed chats do not end with tool-log rows.
    if (row.leadingWorkEntries) collectWorkItems(row.leadingWorkEntries, collapsedItems);
    if (row.inlineWorkEntries) collectWorkItems(row.inlineWorkEntries, collapsedItems);

    // Rows the user should still see stay above the answer: a site ready to publish, a task
    // handed to another bot, a routine the bot saved, and a note that the chat moved to another
    // subscription account.
    const isPinned = (item: (typeof collapsedItems)[number]) =>
      item.kind === "work" &&
      Boolean(
        item.entry.siteReady ||
        item.entry.botHandoff ||
        item.entry.botRoutine ||
        item.entry.botApprovalId ||
        item.entry.taskList ||
        item.entry.pullRequest ||
        item.entry.accountSwitch ||
        item.entry.freshSession ||
        (item.entry.providerGoal && !isProviderGoalProgress(item.entry.providerGoal)) ||
        (options.simpleView && isSimpleViewResultEntry(item.entry)),
      );
    const pinned = collapsedItems.flatMap((item) =>
      item.kind === "work" && isPinned(item) ? [item.entry] : [],
    );
    const details = collapsedItems.filter((item) => !isPinned(item));

    if (collapsedItems.length > 0) {
      const elapsed = formatElapsed(collapsedStart, row.message.completedAt);
      if (details.length > 0) {
        row.collapsedTurnItems = details;
        row.collapsedWorkElapsed = elapsed ?? null;
      }
      delete row.leadingWorkEntries;
      delete row.leadingWorkGroupId;
      if (pinned.length > 0) {
        row.leadingWorkEntries = pinned;
        row.leadingWorkGroupId = `${row.id}:pinned`;
      }
      delete row.inlineWorkEntries;
      delete row.inlineWorkGroupId;

      for (const index of foldIndices.toSorted((a, b) => b - a)) {
        rows.splice(index, 1);
      }
      pass -= foldIndices.length;
    }
  }
}

// Simple view, after settled turns are folded: whatever tool rows and running narration are left
// belong to the live turn (or to one that failed before answering). They are removed, leaving
// results and real errors, and the live turn's latest step is returned for the status row.
function hideWorkDetail(
  rows: MessagesTimelineRow[],
  isWorking: boolean,
): { status: WorkStatusKind; liveEntries: WorkLogEntry[] } {
  const liveStart = findLiveTurnHeaderInsertIndex(rows);
  let latestLiveEntry: WorkLogEntry | undefined;
  // Collected newest first while walking back, then put in order.
  const liveEntries: WorkLogEntry[] = [];
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index]!;
    if (row.kind === "work") {
      if (index >= liveStart) latestLiveEntry ??= row.groupedEntries.at(-1);
      if (index >= liveStart && isWorking) {
        liveEntries.push(
          ...row.groupedEntries.filter((entry) => !isSimpleViewResultEntry(entry)).toReversed(),
        );
      }
      const results = row.groupedEntries.filter(isSimpleViewResultEntry);
      if (results.length > 0) row.groupedEntries = results;
      else rows.splice(index, 1);
    } else if (
      row.kind === "message" &&
      row.message.role === "assistant" &&
      isWorking &&
      (index >= liveStart || row.assistantTurnInProgress || row.message.streaming)
    ) {
      if (index >= liveStart) {
        latestLiveEntry ??= (row.inlineWorkEntries ?? row.leadingWorkEntries)?.at(-1);
        liveEntries.push(
          ...[...(row.leadingWorkEntries ?? []), ...(row.inlineWorkEntries ?? [])]
            .filter((entry) => !isSimpleViewResultEntry(entry))
            .toReversed(),
        );
      }
      rows.splice(index, 1);
    }
  }
  return {
    status: deriveWorkStatusKind(isWorking ? latestLiveEntry : undefined),
    liveEntries: liveEntries.toReversed(),
  };
}

/** How many of the live turn's latest steps a buddy's chat shows while it works. */
const LIVE_STEPS_SHOWN = 6;

// Reuses stable row references so streaming updates only invalidate rows whose
// visible content actually changed.
export function computeStableMessagesTimelineRows(
  rows: MessagesTimelineRow[],
  previous: StableMessagesTimelineRowsState,
): StableMessagesTimelineRowsState {
  const next = new Map<string, MessagesTimelineRow>();
  let anyChanged = rows.length !== previous.byId.size;

  const result = rows.map((row, index) => {
    const prevRow = previous.byId.get(row.id);
    const nextRow = prevRow && isRowUnchanged(prevRow, row) ? prevRow : row;
    next.set(row.id, nextRow);
    if (!anyChanged && previous.result[index] !== nextRow) {
      anyChanged = true;
    }
    return nextRow;
  });

  return anyChanged ? { byId: next, result } : previous;
}

function stringArraysEqual(
  left: ReadonlyArray<string> | undefined,
  right: ReadonlyArray<string> | undefined,
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  return left.length === right.length && left.every((entry, index) => entry === right[index]);
}

function workLogSubagentActionsEqual(
  a: WorkLogEntry["subagentAction"],
  b: WorkLogEntry["subagentAction"],
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.tool === b.tool &&
    a.status === b.status &&
    a.summaryText === b.summaryText &&
    a.model === b.model &&
    a.prompt === b.prompt
  );
}

function workLogSubagentsEqual(
  left: WorkLogEntry["subagents"],
  right: WorkLogEntry["subagents"],
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  if (left.length !== right.length) return false;
  return left.every((a, index) => {
    const b = right[index];
    return (
      b !== undefined &&
      a.threadId === b.threadId &&
      a.providerThreadId === b.providerThreadId &&
      a.resolvedThreadId === b.resolvedThreadId &&
      a.agentId === b.agentId &&
      a.nickname === b.nickname &&
      a.role === b.role &&
      a.model === b.model &&
      a.prompt === b.prompt &&
      a.rawStatus === b.rawStatus &&
      a.latestUpdate === b.latestUpdate &&
      a.title === b.title &&
      a.statusLabel === b.statusLabel &&
      a.isActive === b.isActive
    );
  });
}

// Automation card fields are visible row content, so stale equality would freeze the transcript UI.
function workLogAutomationsEqual(a: WorkLogEntry["automation"], b: WorkLogEntry["automation"]) {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.id === b.id && a.name === b.name && a.cadenceLabel === b.cadenceLabel;
}

function workLogToolOutputsEqual(
  a: NonNullable<WorkLogEntry["toolDetails"]>["output"],
  b: NonNullable<WorkLogEntry["toolDetails"]>["output"],
) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.output === b.output &&
    a.stdout === b.stdout &&
    a.stderr === b.stderr &&
    a.exitCode === b.exitCode &&
    a.truncated === b.truncated
  );
}

function workLogToolEditsEqual(
  left: NonNullable<WorkLogEntry["toolDetails"]>["edits"],
  right: NonNullable<WorkLogEntry["toolDetails"]>["edits"],
) {
  if (left === right) return true;
  if (!left || !right) return false;
  if (left.length !== right.length) return false;
  return left.every((edit, index) => {
    const other = right[index];
    return (
      other !== undefined &&
      edit.path === other.path &&
      edit.oldText === other.oldText &&
      edit.newText === other.newText
    );
  });
}

function workLogToolDetailsEqual(a: WorkLogEntry["toolDetails"], b: WorkLogEntry["toolDetails"]) {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.kind === b.kind &&
    a.title === b.title &&
    a.command === b.command &&
    a.diff === b.diff &&
    a.content === b.content &&
    stringArraysEqual(a.files, b.files) &&
    workLogToolOutputsEqual(a.output, b.output) &&
    workLogToolEditsEqual(a.edits, b.edits)
  );
}

function workLogEntryContentEqual(a: WorkLogEntry, b: WorkLogEntry): boolean {
  return (
    a.id === b.id &&
    a.createdAt === b.createdAt &&
    a.turnId === b.turnId &&
    a.label === b.label &&
    a.detail === b.detail &&
    a.toolTitle === b.toolTitle &&
    a.command === b.command &&
    a.rawCommand === b.rawCommand &&
    a.preview === b.preview &&
    a.tone === b.tone &&
    a.itemType === b.itemType &&
    a.requestKind === b.requestKind &&
    a.activityKind === b.activityKind &&
    a.toolName === b.toolName &&
    a.toolCallId === b.toolCallId &&
    stringArraysEqual(a.changedFiles, b.changedFiles) &&
    workLogSubagentActionsEqual(a.subagentAction, b.subagentAction) &&
    workLogSubagentsEqual(a.subagents, b.subagents) &&
    workLogAutomationsEqual(a.automation, b.automation) &&
    JSON.stringify(a.siteReady) === JSON.stringify(b.siteReady) &&
    JSON.stringify(a.botHandoff) === JSON.stringify(b.botHandoff) &&
    JSON.stringify(a.botRoutine) === JSON.stringify(b.botRoutine) &&
    a.botApprovalId === b.botApprovalId &&
    JSON.stringify(a.taskList) === JSON.stringify(b.taskList) &&
    JSON.stringify(a.pullRequest) === JSON.stringify(b.pullRequest) &&
    a.searchQuery === b.searchQuery &&
    JSON.stringify(a.providerGoal) === JSON.stringify(b.providerGoal) &&
    workLogToolDetailsEqual(a.toolDetails, b.toolDetails)
  );
}

function workLogEntryArraysEqual(
  left: ReadonlyArray<WorkLogEntry> | undefined,
  right: ReadonlyArray<WorkLogEntry> | undefined,
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  if (left.length !== right.length) return false;
  return left.every((entry, index) => workLogEntryContentEqual(entry, right[index]!));
}

function collapsedTurnItemsEqual(
  left: ReadonlyArray<CollapsedTurnItem> | undefined,
  right: ReadonlyArray<CollapsedTurnItem> | undefined,
): boolean {
  if (left === right) return true;
  if (!left || !right) return false;
  if (left.length !== right.length) return false;
  return left.every((item, index) => {
    const other = right[index]!;
    if (item.kind !== other.kind || item.id !== other.id) return false;
    if (item.kind === "work" && other.kind === "work") {
      return workLogEntryContentEqual(item.entry, other.entry);
    }
    if (item.kind === "narration" && other.kind === "narration") {
      return item.message === other.message;
    }
    return false;
  });
}

function isRowUnchanged(a: MessagesTimelineRow, b: MessagesTimelineRow): boolean {
  if (a.kind !== b.kind || a.id !== b.id) return false;

  switch (a.kind) {
    case "working":
      return (
        a.createdAt === (b as typeof a).createdAt &&
        a.status === (b as typeof a).status &&
        workLogEntryArraysEqual(a.liveSteps, (b as typeof a).liveSteps)
      );

    case "working-header":
      return a.createdAt === (b as typeof a).createdAt;

    case "worktree-setup": {
      const bw = b as typeof a;
      return (
        a.open === bw.open &&
        a.steps.length === bw.steps.length &&
        a.steps.every((step, index) => {
          const other = bw.steps[index]!;
          return step.id === other.id && step.status === other.status && step.label === other.label;
        })
      );
    }

    case "proposed-plan":
      return a.proposedPlan === (b as typeof a).proposedPlan;

    case "provider-handoff":
      return a.handoff === (b as typeof a).handoff;

    case "voice-call":
      return a.line === (b as typeof a).line;

    case "work":
      return (
        a.createdAt === (b as typeof a).createdAt &&
        workLogEntryArraysEqual(a.groupedEntries, (b as typeof a).groupedEntries)
      );

    case "message": {
      const bm = b as typeof a;
      return (
        a.message === bm.message &&
        workLogEntryArraysEqual(a.leadingWorkEntries, bm.leadingWorkEntries) &&
        a.leadingWorkGroupId === bm.leadingWorkGroupId &&
        workLogEntryArraysEqual(a.inlineWorkEntries, bm.inlineWorkEntries) &&
        a.inlineWorkGroupId === bm.inlineWorkGroupId &&
        collapsedTurnItemsEqual(a.collapsedTurnItems, bm.collapsedTurnItems) &&
        a.collapsedWorkElapsed === bm.collapsedWorkElapsed &&
        a.durationStart === bm.durationStart &&
        a.showAssistantCopyButton === bm.showAssistantCopyButton &&
        a.assistantCopyStreaming === bm.assistantCopyStreaming &&
        a.assistantTurnInProgress === bm.assistantTurnInProgress &&
        a.assistantTurnDiffSummary === bm.assistantTurnDiffSummary &&
        a.revertTurnCount === bm.revertTurnCount
      );
    }
  }
}

const earliestTimestamp = (a: string, b: string): string => {
  const aMs = Date.parse(a);
  const bMs = Date.parse(b);
  if (Number.isNaN(aMs)) return b;
  if (Number.isNaN(bMs)) return a;
  return bMs < aMs ? b : a;
};

const collectWorkItems = (entries: ReadonlyArray<WorkLogEntry>, into: CollapsedTurnItem[]) => {
  for (const entry of entries) {
    into.push({ kind: "work", id: entry.id, entry });
  }
};

const groupedEntriesEqual = (
  left: ReadonlyArray<WorkLogEntry>,
  right: ReadonlyArray<WorkLogEntry>,
) => left.length === right.length && left.every((entry, index) => entry === right[index]);

const checkpointTurnCountsFor = (summary: TurnDiffSummary): number[] => {
  if (
    summary.files.length === 0 ||
    summary.status === "missing" ||
    summary.status === "error" ||
    summary.checkpointRef === undefined ||
    summary.checkpointRef.startsWith("provider-diff:")
  ) {
    return [];
  }
  return (
    summary.checkpointTurnCounts ??
    (summary.checkpointTurnCount === undefined ? [] : [summary.checkpointTurnCount])
  );
};
