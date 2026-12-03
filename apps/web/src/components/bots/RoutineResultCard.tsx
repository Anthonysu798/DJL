// FILE: RoutineResultCard.tsx
// Purpose: A routine's latest reported result under its row in the bot's details pane: the
//          headline, a short summary, the numbers with their change since earlier runs, and a
//          tint when it needs a look.
// Layer: UI component
// Depends on: botResults (reportedRuns, metricChanges).

import type { AutomationRun } from "@djl/contracts";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { type MetricWithChange, metricChanges, reportedRuns, runTime } from "~/bots/botResults";
import { formatLocaleNumber, useSelectedLocale } from "~/i18n/intl";
import { formatDateTime } from "~/lib/automationForm";
import { cn } from "~/lib/utils";

const SEVERITY_CLASS_NAME = {
  info: "border-[color:var(--color-border-light)]",
  warning: "border-warning/40 bg-warning/8",
  error: "border-destructive/30 bg-destructive/5",
} as const;

function MetricChangeMark(props: { readonly change: NonNullable<MetricWithChange["change"]> }) {
  const { t } = useTranslation("shell");
  const locale = useSelectedLocale();
  const { direction, percent } = props.change;
  const shown =
    percent === null
      ? null
      : formatLocaleNumber(Math.abs(percent) / 100, locale, {
          style: "percent",
          maximumFractionDigits: 1,
        });
  // Up is not always good (refunds), so the mark stays neutral; the words say which way.
  const spoken =
    direction === "same"
      ? t("bots.routines.result.same")
      : shown === null
        ? t(
            direction === "up"
              ? "bots.routines.result.upNoPercent"
              : "bots.routines.result.downNoPercent",
          )
        : t(direction === "up" ? "bots.routines.result.up" : "bots.routines.result.down", {
            percent: shown,
          });
  return (
    <span className="text-muted-foreground tabular-nums" title={spoken}>
      <span aria-hidden="true">
        {direction === "up" ? "▲" : direction === "down" ? "▼" : "="}
        {direction !== "same" && shown !== null ? ` ${shown}` : null}
      </span>
      <span className="sr-only">{spoken}</span>
    </span>
  );
}

export function RoutineResultCard(props: {
  readonly automationId: string;
  readonly name: string;
  readonly runs: readonly AutomationRun[];
}) {
  const { t } = useTranslation("shell");
  const locale = useSelectedLocale();
  const reported = useMemo(
    () => reportedRuns(props.runs, props.automationId),
    [props.runs, props.automationId],
  );
  const latest = reported[0];
  const result = latest?.result;
  if (!latest || !result?.headline) return null;
  const metrics = metricChanges(latest, reported.slice(1));
  const severity = result.severity ?? "info";
  return (
    <section
      aria-label={t("bots.routines.result.label", { name: props.name })}
      data-severity={severity}
      className={cn(
        "ml-[17px] flex flex-col gap-1 rounded-[10px] border px-3 py-2",
        SEVERITY_CLASS_NAME[severity],
      )}
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="min-w-0 text-[13px] leading-5 font-medium">{result.headline}</p>
        <span className="shrink-0 text-[11px] leading-4 text-muted-foreground tabular-nums">
          <time dateTime={runTime(latest)}>{formatDateTime(runTime(latest), locale)}</time>
          {latest.trigger.type === "webhook" ? ` · ${t("bots.routines.result.fromWebhook")}` : null}
        </span>
      </div>
      {severity === "info" ? null : (
        <span
          className={cn(
            "self-start text-[11px] leading-4 font-medium",
            severity === "error" ? "text-destructive" : "text-warning-foreground",
          )}
        >
          {t(
            severity === "error" ? "bots.routines.result.alert" : "bots.routines.result.attention",
          )}
        </span>
      )}
      {result.summary ? (
        <p className="line-clamp-2 text-[12px] leading-[17px] text-muted-foreground">
          {result.summary}
        </p>
      ) : null}
      {metrics.length > 0 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-[12px] leading-4">
          {metrics.map((metric) => (
            <li key={metric.label} className="flex items-baseline gap-1.5">
              <span className="text-muted-foreground">{metric.label}</span>
              <span className="font-medium tabular-nums">
                {formatLocaleNumber(metric.value, locale)}
                {metric.unit ? ` ${metric.unit}` : null}
              </span>
              {metric.change ? <MetricChangeMark change={metric.change} /> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
