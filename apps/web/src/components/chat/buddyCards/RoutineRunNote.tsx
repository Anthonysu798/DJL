// FILE: RoutineRunNote.tsx
// Purpose: In a buddy's chat, a routine run's message (the routine's instruction, plus the event
//          or link data that started it) reads as one quiet note, "Routine ran · q4-report.pdf in
//          inbox", instead of the whole instruction in a bubble. The full text is one tap away.
// Layer: Chat transcript UI

import { memo, useState } from "react";
import { useTranslation } from "react-i18next";

import { ChevronRightIcon, RepeatIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";

export interface RoutineRunMessage {
  /** The routine's name, from the line the run adds at the end, when it has one. */
  readonly name: string | null;
  /** The routine's instruction, as the run sent it. */
  readonly instruction: string;
  /** What started it (a new file, a GitHub change, text sent to its link), when anything did. */
  readonly trigger: string | null;
  readonly source: "event" | "link" | null;
}

// wrapExternalInput on the server: "<prompt>\n\n---\n<heading> (block <nonce>; …):\n```text\n<body>\n```\nEnd of block <nonce>."
const BLOCK =
  /\n\n---\n(The event that started this run|Data sent to this routine's link) \(block [0-9a-f]+;[^\n]*\n```text\n([\s\S]*?)\n```\nEnd of block [0-9a-f]+\./;
// The line the automation adds after everything: `(Routine "<name>". When you're done, …)`.
const FOOTER = /\n*\(Routine "([^"\n]+)"\.[^\n]*\)\s*$/;

export function parseRoutineRunMessage(text: string): RoutineRunMessage {
  const footer = FOOTER.exec(text);
  const body = footer ? text.slice(0, footer.index) : text;
  const name = footer?.[1]?.trim() || null;
  const match = BLOCK.exec(body);
  if (!match) return { name, instruction: body.trim(), trigger: null, source: null };
  return {
    name,
    instruction: body.slice(0, match.index).trim(),
    trigger: match[2]!.trim() || null,
    source: match[1]!.startsWith("The event") ? "event" : "link",
  };
}

/** The trigger on one line, paths cut to their last part: "New file in inbox: q4-report.pdf". */
export function summarizeRoutineTrigger(trigger: string): string {
  return trigger
    .split("\n")
    .map((line) => line.replace(/^\s*-\s+/, "").trim())
    .filter(Boolean)
    .map((line) => line.replace(/(?:~|\/)[^\s:]*\/([^\s/:]+)/g, "$1"))
    .join(" ")
    .replace(/:\s+/g, ": ")
    .slice(0, 160);
}

/** The instruction's first sentence or line, short, standing in for the routine's name. */
function routineHeadline(instruction: string): string {
  const first = instruction.split(/\n|(?<=[.!?])\s/)[0]?.trim() ?? "";
  return first.length > 72 ? `${first.slice(0, 71).trimEnd()}…` : first;
}

export const RoutineRunNote = memo(function RoutineRunNote(props: { readonly text: string }) {
  const { t } = useTranslation("chat");
  const [open, setOpen] = useState(false);
  const run = parseRoutineRunMessage(props.text);
  const summary = run.trigger
    ? summarizeRoutineTrigger(run.trigger)
    : routineHeadline(run.instruction);

  return (
    <div data-testid="routine-run-note" className="flex w-full flex-col items-center gap-2 py-1">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="group flex max-w-full items-center gap-2 rounded-full px-3 py-1 text-[13px] text-muted-foreground transition-colors hover:bg-[var(--sidebar-accent)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]/60 focus-visible:outline-none"
      >
        <RepeatIcon aria-hidden className="size-3.5 shrink-0" />
        <span className="max-w-[45%] shrink-0 truncate font-medium text-foreground/85">
          {run.name
            ? t("routineRun.ranNamed", { name: run.name })
            : run.source === "link"
              ? t("routineRun.fromLink")
              : t("routineRun.ran")}
        </span>
        <span className="min-w-0 truncate">{summary}</span>
        <ChevronRightIcon
          aria-hidden
          className={cn(
            "size-3.5 shrink-0 transition-transform duration-200 motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
      </button>
      {open ? (
        <div className="w-full max-w-[560px] rounded-[14px] border border-[color:var(--color-border-light)] bg-[var(--color-background-elevated-primary)] px-4 py-3 text-[13px] leading-5">
          <p className="whitespace-pre-wrap text-foreground/90">{run.instruction}</p>
          {run.trigger ? (
            <p className="mt-2.5 border-t border-[color:var(--color-border-light)] pt-2.5 font-mono text-[12px] leading-[18px] whitespace-pre-wrap text-muted-foreground">
              {run.trigger}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});
