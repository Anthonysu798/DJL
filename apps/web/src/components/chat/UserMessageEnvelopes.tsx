// FILE: UserMessageEnvelopes.tsx
// Purpose: Shows a user turn whose parts a coding tool wrapped (pasted text, a `!` shell run, a
//          teammate's message, a CI notice, a voice request, a picked element) as plain text plus
//          one quiet card per wrapped part, so nobody reads raw `<pasted_content>` markup.
// Layer: Web chat presentation component
// Exports: UserMessageEnvelopes

import { type CSSProperties, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  AnswerIcon,
  type LucideIcon,
  NoticeIcon,
  PastedTextIcon,
  PickedElementIcon,
  TeammateIcon,
  TerminalIcon,
  VoiceRequestIcon,
} from "~/lib/icons";
import { cn } from "~/lib/utils";

import type { UserMessageNoteKind, UserMessageSegment } from "./userMessageEnvelopeParser";

// A long part shows this many lines until it is opened.
const FOLDED_LINES = 8;

const NOTE_ICON: Record<UserMessageNoteKind, LucideIcon> = {
  teammate: TeammateIcon,
  ci: NoticeIcon,
  voice: VoiceRequestIcon,
  answer: AnswerIcon,
  element: PickedElementIcon,
};

function lineCount(text: string): number {
  return text.length === 0 ? 0 : text.split("\n").length;
}

/** A card for one wrapped part: a small labelled header, then its content, folded when long. */
function EnvelopeCard(props: {
  readonly icon: LucideIcon;
  readonly label: ReactNode;
  readonly meta?: string | undefined;
  readonly lines: number;
  readonly mono?: boolean;
  readonly children: ReactNode;
}) {
  const { t } = useTranslation("chat");
  const [open, setOpen] = useState(false);
  const foldable = props.lines > FOLDED_LINES;
  const Icon = props.icon;
  return (
    <div className="rounded-lg border border-[color:var(--color-border)] bg-[var(--color-background-surface)] text-left">
      <div className="flex items-center gap-1.5 px-3 pt-2 text-[12px] text-muted-foreground">
        <Icon className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate font-medium text-foreground/80">{props.label}</span>
        {props.meta ? <span className="shrink-0 tabular-nums">{props.meta}</span> : null}
      </div>
      <div
        className={cn(
          "px-3 pt-1 pb-2 whitespace-pre-wrap break-words",
          props.mono ? "font-chat-code text-[12px] leading-relaxed" : "text-[13px] leading-relaxed",
          foldable && !open && "line-clamp-8",
        )}
      >
        {props.children}
      </div>
      {foldable ? (
        <button
          type="button"
          className="mx-3 mb-2 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
        >
          {open ? t("timeline.showLess") : t("timeline.showMore")}
        </button>
      ) : null}
    </div>
  );
}

export function UserMessageEnvelopes(props: {
  readonly segments: readonly UserMessageSegment[];
  /** How plain text renders in a user turn (mentions, skill chips, links). */
  readonly renderText: (text: string, key: string) => ReactNode;
  readonly chatTypographyStyle: CSSProperties;
}) {
  const { t } = useTranslation("chat");
  return (
    <div className="flex max-w-full min-w-0 flex-col gap-2 text-foreground">
      {props.segments.map((segment, index) => {
        const key = `envelope:${index}`;
        if (segment.kind === "text") {
          return (
            <div
              key={key}
              className="block max-w-full min-w-0 whitespace-pre-wrap break-words font-system-ui"
              style={props.chatTypographyStyle}
            >
              {props.renderText(segment.text, key)}
            </div>
          );
        }
        if (segment.kind === "pasted") {
          const lines = lineCount(segment.text);
          return (
            <EnvelopeCard
              key={key}
              icon={PastedTextIcon}
              label={t("timeline.envelope.pasted")}
              meta={t("timeline.envelope.lines", { count: lines })}
              lines={lines}
            >
              {segment.text}
            </EnvelopeCard>
          );
        }
        if (segment.kind === "shell") {
          const body = [segment.output, segment.error].filter(Boolean).join("\n");
          return (
            <EnvelopeCard
              key={key}
              icon={TerminalIcon}
              label={t("timeline.envelope.shell")}
              lines={lineCount(body) + 1}
              mono
            >
              {segment.command !== null ? (
                <span className="text-foreground">
                  <span className="select-none text-muted-foreground">$ </span>
                  {segment.command}
                  {body ? "\n" : ""}
                </span>
              ) : null}
              {segment.output ? (
                <span className="text-muted-foreground">
                  {segment.output}
                  {segment.error ? "\n" : ""}
                </span>
              ) : null}
              {segment.error ? <span className="text-destructive/85">{segment.error}</span> : null}
            </EnvelopeCard>
          );
        }
        const label =
          segment.note === "teammate" ? (
            <span className="inline-flex items-center gap-1.5">
              {segment.color ? (
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: segment.color }}
                  aria-hidden="true"
                />
              ) : null}
              {segment.label
                ? t("timeline.envelope.teammate", { name: segment.label })
                : t("timeline.envelope.teammateUnnamed")}
            </span>
          ) : (
            t(`timeline.envelope.${segment.note}`)
          );
        return (
          <EnvelopeCard
            key={key}
            icon={NOTE_ICON[segment.note]}
            label={label}
            lines={lineCount(segment.text)}
            mono={segment.note === "element"}
          >
            {segment.text}
          </EnvelopeCard>
        );
      })}
    </div>
  );
}
