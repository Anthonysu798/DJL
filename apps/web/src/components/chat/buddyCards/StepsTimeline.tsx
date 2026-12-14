// FILE: StepsTimeline.tsx
// Purpose: A buddy's work as one thread of steps, the way an AI answer shows its reasoning: a
//          thought, "Searched <query>", "Read <site>", or a tool step, each on a node joined by a
//          line. While the turn runs the newest step's node is a live orb and its words shimmer.
//          Adapted from Kokonut UI's AI Reasoning (MIT, kokonutui.com) to DJL's own look.
// Layer: Chat transcript UI

import type { ReactNode } from "react";
import { memo } from "react";
import { useTranslation } from "react-i18next";

import { LinkChipIcon } from "~/components/LinkChipIcon";
import { openExternalLink } from "~/lib/linkChips";
import { FileIcon, PencilIcon, SearchIcon, TerminalIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { WorkLogEntry } from "~/session-logic";

import { AgentStateOrb, type AgentActivity } from "../AgentStateOrb";
import type { WorkStatusKind } from "../MessagesTimeline.logic";
import type { TimelineStep } from "./timelineSteps";
import { useBuddyTimeline } from "./timelineContext";

const TOOL_ICON: Partial<Record<WorkStatusKind, typeof TerminalIcon>> = {
  running: TerminalIcon,
  writing: PencilIcon,
  reading: FileIcon,
  searching: SearchIcon,
};

function liveActivity(step: TimelineStep): AgentActivity {
  if (step.kind === "thought") return "thinking";
  if (step.kind === "search" || step.kind === "read") return "searching";
  if (step.kind === "tool" && (step.status === "reading" || step.status === "searching")) {
    return "searching";
  }
  return "working";
}

function StepNode(props: { readonly step: TimelineStep; readonly live: boolean }) {
  const { agentColor } = useBuddyTimeline();
  const { step } = props;
  if (props.live) {
    return (
      <AgentStateOrb
        activity={liveActivity(step)}
        size={16}
        color={agentColor ?? undefined}
        className={agentColor ? undefined : "text-foreground/80"}
      />
    );
  }
  if (step.kind === "thought") {
    return <span className="size-[7px] rounded-full bg-muted-foreground/45" />;
  }
  if (step.kind === "search") return <SearchIcon className="size-3.5 text-muted-foreground" />;
  if (step.kind === "read") return <LinkChipIcon url={step.url} size={14} />;
  if (step.kind === "tool") {
    const Icon = TOOL_ICON[step.status];
    return Icon ? (
      <Icon className="size-3.5 text-muted-foreground" />
    ) : (
      <span className="size-[7px] rounded-full bg-muted-foreground/45" />
    );
  }
  return null;
}

export const StepsTimeline = memo(function StepsTimeline(props: {
  readonly steps: readonly TimelineStep[];
  /** The turn is still running: the last step is the live one. */
  readonly live?: boolean;
  readonly fontSizePx?: number;
  /** Draws a thought written in markdown (the agent's own words between steps). */
  readonly renderMarkdown?: (text: string) => ReactNode;
  /** Draws a step that keeps the chat's own row (a subagent run, a picture). */
  readonly renderRich?: (entry: WorkLogEntry) => ReactNode;
  readonly onOpenStep?: (entry: WorkLogEntry) => void;
}) {
  const { t } = useTranslation("chat");
  const { steps } = props;
  return (
    <ol
      data-testid="steps-timeline"
      className="flex flex-col"
      style={props.fontSizePx ? { fontSize: `${props.fontSizePx}px` } : undefined}
    >
      {steps.map((step, index) => {
        const last = index === steps.length - 1;
        const live = Boolean(props.live) && last;
        if (step.kind === "rich") {
          return (
            <li key={step.id} className="list-none pb-2.5 last:pb-0">
              {props.renderRich?.(step.entry)}
            </li>
          );
        }
        // A read step's site chip is its own button, so only searches and tool steps open.
        const openable = (step.kind === "search" || step.kind === "tool") && props.onOpenStep;
        const body =
          step.kind === "thought" ? (
            <div
              className={cn(
                "text-[0.95em] leading-[1.6] text-muted-foreground",
                !live && "line-clamp-6",
              )}
            >
              {step.markdown && props.renderMarkdown ? (
                props.renderMarkdown(step.text)
              ) : (
                <p className="whitespace-pre-line">{step.text}</p>
              )}
            </div>
          ) : step.kind === "search" ? (
            <p className="flex min-w-0 items-baseline gap-2 leading-[22px]">
              <span className="shrink-0 text-foreground/85">
                {live ? t("buddyCards.steps.searching") : t("buddyCards.steps.searched")}
              </span>
              <span className={cn("min-w-0 truncate text-muted-foreground", live && "shimmer")}>
                {step.query ?? t("buddyCards.steps.theWeb")}
              </span>
            </p>
          ) : step.kind === "read" ? (
            <p className="flex min-w-0 items-center gap-2 leading-[22px]">
              <span className="shrink-0 text-foreground/85">
                {live ? t("buddyCards.steps.reading") : t("buddyCards.steps.read")}
              </span>
              <button
                type="button"
                title={step.url}
                onClick={(event) => {
                  event.stopPropagation();
                  openExternalLink(step.url);
                }}
                className="inline-flex h-6 min-w-0 items-center gap-1.5 rounded-full border border-[color:var(--color-border-light)] bg-[var(--color-background-elevated-primary)] pr-2.5 pl-1.5 text-[0.9em] text-muted-foreground transition-colors hover:border-[color:var(--color-border)] hover:text-foreground"
              >
                <LinkChipIcon url={step.url} size={13} />
                <span className="truncate">{step.label}</span>
              </button>
            </p>
          ) : (
            <p className="flex min-w-0 items-baseline gap-2 leading-[22px]">
              <span className={cn("shrink-0 text-foreground/85", live && "shimmer")}>
                {step.title}
              </span>
              {step.detail ? (
                <span className="min-w-0 truncate font-mono text-[0.85em] text-muted-foreground">
                  {step.detail}
                </span>
              ) : null}
            </p>
          );
        return (
          <li
            key={step.id}
            data-step-kind={step.kind}
            data-state={live ? "live" : "done"}
            className="relative flex list-none gap-3 pb-2.5 last:pb-0"
          >
            {/* The thread between steps, drawn down from this node to the next. */}
            {last ? null : (
              <span
                aria-hidden
                className="absolute top-[22px] bottom-0.5 left-[9.5px] w-px bg-[color:var(--color-border)]"
              />
            )}
            <span
              aria-hidden
              className="relative flex h-[22px] w-5 shrink-0 items-center justify-center"
            >
              <StepNode step={step} live={live} />
            </span>
            <div className="min-w-0 flex-1">
              {openable ? (
                <button
                  type="button"
                  onClick={() => {
                    if (step.kind === "search" || step.kind === "tool")
                      props.onOpenStep?.(step.entry);
                  }}
                  className="block w-full min-w-0 rounded-md text-left transition-opacity hover:opacity-80 focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]/60 focus-visible:outline-none"
                >
                  {body}
                </button>
              ) : (
                body
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
});
