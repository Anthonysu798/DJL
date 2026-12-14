// FILE: primitives.tsx
// Purpose: The parts every buddy output card is built from, so a routine, an approval, a plan,
//          a pull request and a deploy read as one family: the card frame, its header (picture,
//          title, meta, status pill), check rows, a footer, and pill buttons.
// Layer: Chat transcript UI

import type { ButtonHTMLAttributes, ReactNode } from "react";

import { CheckIcon, XIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";

/** What a status pill says about the card: it drives the dot and the tint. */
export type BuddyCardTone = "neutral" | "working" | "attention" | "success" | "danger";

const TONE_PILL: Record<BuddyCardTone, string> = {
  neutral: "bg-[var(--color-background-elevated-secondary)] text-muted-foreground",
  working:
    "bg-[color-mix(in_srgb,var(--info)_12%,transparent)] text-[color-mix(in_srgb,var(--info)_88%,var(--foreground))]",
  // Text mixed from the hue and the foreground, so it reads on light and dark alike.
  attention:
    "bg-[color-mix(in_srgb,var(--warning)_15%,transparent)] text-[color-mix(in_srgb,var(--warning)_58%,var(--foreground))]",
  success:
    "bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-[color-mix(in_srgb,var(--success)_58%,var(--foreground))]",
  danger:
    "bg-[color-mix(in_srgb,var(--destructive)_12%,transparent)] text-[color-mix(in_srgb,var(--destructive)_70%,var(--foreground))]",
};

const TONE_DOT: Record<BuddyCardTone, string> = {
  neutral: "bg-muted-foreground/70",
  working: "bg-[var(--info)]",
  attention: "bg-[var(--warning)]",
  success: "bg-[var(--success)]",
  danger: "bg-[var(--destructive)]",
};

export function BuddyCardFrame(props: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly testId?: string;
  readonly state?: string;
}) {
  return (
    <div
      data-testid={props.testId}
      data-state={props.state}
      className={cn(
        "flex w-full max-w-[560px] flex-col gap-3 rounded-[16px] border border-[color:var(--color-border-light)] bg-[var(--color-background-elevated-primary)] p-4",
        props.className,
      )}
    >
      {props.children}
    </div>
  );
}

export function BuddyStatusPill(props: {
  readonly tone: BuddyCardTone;
  readonly children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium whitespace-nowrap",
        TONE_PILL[props.tone],
      )}
    >
      <span aria-hidden className={cn("size-1.5 rounded-full", TONE_DOT[props.tone])} />
      {props.children}
    </span>
  );
}

/** Picture (optional), title over meta, and the status pill on the right. */
export function BuddyCardHeader(props: {
  readonly picture?: ReactNode;
  readonly title: ReactNode;
  readonly meta?: ReactNode;
  readonly status?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      {props.picture ? <span className="mt-px flex shrink-0">{props.picture}</span> : null}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-[14px] leading-5 font-medium text-foreground">
          {props.title}
        </span>
        {props.meta ? (
          <span className="flex min-w-0 items-center gap-1.5 truncate text-[12px] leading-4 text-muted-foreground">
            {props.meta}
          </span>
        ) : null}
      </div>
      {props.status}
    </div>
  );
}

export type BuddyCheckState = "done" | "active" | "pending" | "failed";

/** One line of a checklist: a round mark, then the text. `active` takes any live mark. */
export function BuddyCheckRow(props: {
  readonly state: BuddyCheckState;
  readonly children: ReactNode;
  readonly activeMark?: ReactNode;
}) {
  const { state } = props;
  return (
    <li className="flex min-w-0 items-start gap-2.5 text-[13px] leading-5">
      <span aria-hidden className="mt-0.5 flex size-4 shrink-0 items-center justify-center">
        {state === "done" ? (
          <span className="flex size-4 items-center justify-center rounded-full bg-foreground text-background">
            <CheckIcon className="size-2.5" />
          </span>
        ) : state === "active" ? (
          (props.activeMark ?? (
            <span className="size-4 rounded-full border-[1.5px] border-foreground/70" />
          ))
        ) : state === "failed" ? (
          <span className="flex size-4 items-center justify-center rounded-full bg-[var(--destructive)] text-white">
            <XIcon className="size-2.5" />
          </span>
        ) : (
          <span className="size-4 rounded-full border-[1.5px] border-[color:var(--color-border)]" />
        )}
      </span>
      <span
        className={cn(
          "min-w-0 flex-1",
          state === "done"
            ? "text-muted-foreground"
            : state === "pending"
              ? "text-muted-foreground"
              : "text-foreground",
        )}
      >
        {props.children}
      </span>
    </li>
  );
}

/** A hairline, then quiet meta on the left and actions on the right. */
export function BuddyCardFooter(props: {
  readonly meta?: ReactNode;
  readonly children?: ReactNode;
}) {
  return (
    <div className="-mx-4 -mb-1 flex min-h-8 items-center gap-2 border-t border-[color:var(--color-border-light)] px-4 pt-3">
      <span className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground tabular-nums">
        {props.meta}
      </span>
      {props.children}
    </div>
  );
}

export function BuddyCardActions(props: { readonly children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{props.children}</div>;
}

type PillVariant = "primary" | "secondary" | "danger" | "quiet";

const PILL: Record<PillVariant, string> = {
  primary:
    "bg-foreground text-background hover:bg-foreground/88 active:scale-[0.97] disabled:bg-foreground/40",
  secondary:
    "border border-[color:var(--color-border)] bg-transparent text-foreground hover:bg-[var(--sidebar-accent)] active:scale-[0.97]",
  danger:
    "bg-[color-mix(in_srgb,var(--destructive)_11%,transparent)] text-[color-mix(in_srgb,var(--destructive)_70%,var(--foreground))] hover:bg-[color-mix(in_srgb,var(--destructive)_17%,transparent)] active:scale-[0.97]",
  quiet: "text-muted-foreground hover:bg-[var(--sidebar-accent)] hover:text-foreground",
};

export function BuddyPillButton(
  props: ButtonHTMLAttributes<HTMLButtonElement> & { readonly variant?: PillVariant },
) {
  const { variant = "secondary", className, type = "button", ...rest } = props;
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium whitespace-nowrap transition-[background-color,color,transform] duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]/60 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none [&_svg]:size-3.5 [&_svg]:shrink-0",
        PILL[variant],
        className,
      )}
      {...rest}
    />
  );
}
