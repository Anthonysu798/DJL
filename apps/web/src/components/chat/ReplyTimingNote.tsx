import {
  PROVIDER_DISPLAY_NAMES,
  type RuntimeTurnTiming,
  type RuntimeTurnTimingHook,
} from "@djl/contracts";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { replyTimingPhases } from "~/lib/replyTiming";
import { cn } from "~/lib/utils";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

// Parts shorter than this are noise in a sentence about where the wait went.
const MIN_PART_MS = 50;
// Servers still connecting when the message arrived explain only a wait longer than this.
export const MCP_WAIT_MS = 2_000;

// Chinese and Japanese separate list items with their own commas.
export const listSeparator = (locale: string) =>
  locale.startsWith("zh") ? "，" : locale.startsWith("ja") ? "、" : ", ";

export const formatSeconds = (ms: number, locale: string) =>
  new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "second",
    unitDisplay: "narrow",
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(ms / 1000);

export const hookLabel = (
  hook: { source: RuntimeTurnTimingHook["source"]; name?: string | undefined },
  t: TFunction,
) =>
  hook.name ??
  t(hook.source === "settings" ? "replyTiming.settingsHook" : "replyTiming.unnamedHook");

/** "Started in 2.8 s — Claude startup 1.1 s, plugin hooks 1.4 s (stripe 1.1 s), model 0.3 s". */
export function describeReplyTiming(timing: RuntimeTurnTiming, t: TFunction, locale: string) {
  const phases = replyTimingPhases(timing);
  const seconds = (ms: number) => formatSeconds(ms, locale);
  const provider = PROVIDER_DISPLAY_NAMES[timing.provider];
  const parts = [
    phases.djlMs >= MIN_PART_MS ? t("replyTiming.djl", { duration: seconds(phases.djlMs) }) : null,
    phases.startupMs >= MIN_PART_MS
      ? t("replyTiming.startup", { provider, duration: seconds(phases.startupMs) })
      : null,
    phases.hooksMs >= MIN_PART_MS
      ? phases.slowestHook
        ? t("replyTiming.hooksSlowest", {
            duration: seconds(phases.hooksMs),
            name: hookLabel(phases.slowestHook, t),
            slowest: seconds(phases.slowestHook.ms),
          })
        : t("replyTiming.hooks", { duration: seconds(phases.hooksMs) })
      : null,
    phases.preparingMs >= MIN_PART_MS
      ? timing.mcpPending?.length && phases.preparingMs >= MCP_WAIT_MS
        ? t("replyTiming.preparingMcp", {
            provider,
            duration: seconds(phases.preparingMs),
            names: timing.mcpPending.join(listSeparator(locale)),
          })
        : t("replyTiming.preparing", { provider, duration: seconds(phases.preparingMs) })
      : null,
    phases.modelMs !== undefined
      ? t("replyTiming.model", { duration: seconds(phases.modelMs) })
      : null,
  ].filter((part): part is string => part !== null);
  const started = phases.startedMs !== undefined;
  const duration = seconds(phases.startedMs ?? phases.doneMs);
  return {
    short: started ? t("replyTiming.startedIn", { duration }) : null,
    summary:
      parts.length === 0
        ? t(started ? "replyTiming.startedIn" : "replyTiming.finishedIn", { duration })
        : t(started ? "replyTiming.startedSummary" : "replyTiming.doneSummary", {
            duration,
            parts: parts.join(listSeparator(locale)),
          }),
    detail: t("replyTiming.detail", {
      start: t(`replyTiming.start.${timing.start}`, { provider }),
      duration: seconds(phases.doneMs),
    }),
  };
}

/** A reply's footer text, with how long it took to start and where that time went on hover. */
export function ReplyTimingNote(props: {
  timing: RuntimeTurnTiming;
  meta: string;
  className?: string;
}) {
  const { t, i18n } = useTranslation("chat");
  const text = describeReplyTiming(props.timing, t, i18n.language);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <p className={cn("tabular-nums", props.className)}>
            {text.short ? `${props.meta} • ${text.short}` : props.meta}
          </p>
        }
      />
      <TooltipPopup side="top" align="start" className="max-w-96 whitespace-normal">
        <p>{text.summary}</p>
        <p className="mt-1 text-muted-foreground">{text.detail}</p>
      </TooltipPopup>
    </Tooltip>
  );
}
