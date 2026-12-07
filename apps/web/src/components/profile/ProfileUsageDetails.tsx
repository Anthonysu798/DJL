// FILE: ProfileUsageDetails.tsx
// Purpose: The detail half of Settings → Profile: the models used most recently (with the effort
//          each last ran at), each model's share of the work, and the tools the agents ran.
// Layer: web profile feature (presentation)

import {
  PROVIDER_DISPLAY_NAMES,
  type ProfileStats,
  type ProfileTokenStats,
  type ProviderKind,
} from "@djl/contracts";
import { formatModelDisplayName, getModelCapabilities } from "@djl/shared/model";
import { useTranslation } from "react-i18next";

import { formatRelativeTime } from "~/lib/relativeTime";
import { ProviderIcon } from "../ProviderIcon";
import { formatNumber } from "./profileFormatting";
import { selectProfileModelUsage } from "./profileSelectors";

function modelName(model: string): string {
  return formatModelDisplayName(model) ?? model;
}

function ProviderMark({ provider }: { provider: ProviderKind | "unknown" }) {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-muted/60">
      {provider === "unknown" ? null : <ProviderIcon provider={provider} className="size-3" />}
    </span>
  );
}

function Section(props: { title: string; empty: string; children: React.ReactNode[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h3 className="text-sm font-medium">{props.title}</h3>
      {props.children.length > 0 ? (
        <ul className="flex flex-col gap-2.5">{props.children}</ul>
      ) : (
        <p className="text-sm text-muted-foreground">{props.empty}</p>
      )}
    </section>
  );
}

export function ProfileUsageDetails({
  stats,
  tokenStats,
  locale,
}: {
  stats: ProfileStats;
  tokenStats: ProfileTokenStats | null;
  locale: string;
}) {
  const { t } = useTranslation("settings");
  const usage = selectProfileModelUsage(stats, tokenStats);

  return (
    <div className="grid gap-x-12 gap-y-7 @xl:grid-cols-2">
      <Section title={t("profile.recent.title")} empty={t("profile.models.empty")}>
        {stats.recentModels.map((entry) => (
          <li
            key={`${entry.provider}:${entry.model}`}
            className="flex items-center justify-between gap-3"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <ProviderMark provider={entry.provider} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm">{modelName(entry.model)}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {[
                    entry.provider === "unknown" ? null : PROVIDER_DISPLAY_NAMES[entry.provider],
                    entry.reasoning
                      ? t("profile.recent.effort", {
                          effort: effortLabel(entry.provider, entry.model, entry.reasoning),
                        })
                      : null,
                    t("profile.recent.turns", { count: entry.turnCount }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
            </span>
            <time
              dateTime={entry.lastUsedAt}
              className="shrink-0 text-sm tabular-nums text-muted-foreground"
            >
              {formatRelativeTime(entry.lastUsedAt, locale)}
            </time>
          </li>
        ))}
      </Section>

      <Section title={t("profile.models.title")} empty={t("profile.models.empty")}>
        {usage.entries.slice(0, 6).map((entry) => (
          <li key={`${entry.provider}:${entry.model}`} className="flex flex-col gap-1.5">
            <span className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2.5">
                <ProviderMark provider={entry.provider} />
                <span className="truncate text-sm">{modelName(entry.model)}</span>
              </span>
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                {t(
                  usage.metric === "tokens"
                    ? "profile.models.shareTokens"
                    : "profile.models.shareTurns",
                  {
                    percent: formatNumber(Math.round(entry.percent), locale),
                  },
                )}
              </span>
            </span>
            <span aria-hidden className="ms-[30px] h-1 overflow-hidden rounded-full bg-muted/60">
              <span
                className="block h-full rounded-full bg-foreground/45"
                style={{ width: `${Math.max(2, Math.min(100, entry.percent))}%` }}
              />
            </span>
          </li>
        ))}
      </Section>

      <Section title={t("profile.tools.title")} empty={t("profile.tools.empty")}>
        {stats.tools.map((tool) => (
          <li key={tool.name} className="flex items-center justify-between gap-3">
            <span className="truncate text-sm" title={tool.name}>
              {tool.name}
            </span>
            <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
              {t("profile.tools.runCount", { count: tool.count })}
            </span>
          </li>
        ))}
      </Section>
    </div>
  );
}

// The same name the model picker shows for the level (its catalog label).
function effortLabel(provider: ProviderKind | "unknown", model: string, effort: string): string {
  const label =
    provider === "unknown"
      ? undefined
      : getModelCapabilities(provider, model).reasoningEffortLevels.find(
          (level) => level.value === effort,
        )?.label;
  return label ?? (effort.length > 0 ? effort[0]!.toUpperCase() + effort.slice(1) : effort);
}
