// FILE: UsageRingButton.tsx
// Purpose: Provider usage at a glance. As rings (web sidebar): one per connected provider, its
// logo inside a ring that fills with what the account new chats use has left. As the desktop
// status bar: each provider's logo, a bar and its limits with their reset times. Hovering or
// clicking any of them opens one card listing every provider and account.

import {
  PROVIDER_DISPLAY_NAMES,
  type ProviderKind,
  type ServerListProviderUsageResult,
} from "@djl/contracts";
import { PROVIDER_USAGE_PROVIDERS } from "@djl/shared/providerUsage";
import { useQueries, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { SameLoginNote } from "~/components/settings/CliAccountUsage";
import { CLOUD_ACCOUNT_QUERY_KEY } from "~/components/settings/DjlCloudAccountCard";
import { PILL_CLASS_NAME, statusPill } from "~/components/settings/ProviderUsageSettingsPanel";
import { CentralIcon } from "~/lib/central-icons";
import {
  PROVIDER_USAGE_TONE_CLASS_NAME,
  type ProviderUsageDisplayRow,
  type ProviderUsageTone,
} from "~/lib/providerUsageDisplay";
import { RefreshCwIcon } from "~/lib/icons";
import { createAccountRateLimitsSelector } from "~/lib/rateLimits";
import { CLI_ACCOUNTS_USAGE_QUERY_KEY } from "~/lib/cliAccountsQuery";
import { lastKnownAiAccountsUsage, lastKnownProviderUsage } from "~/lib/lastKnownUsage";
import {
  fetchAllProviderUsage,
  serverAllProviderUsageQueryOptions,
  serverConfigQueryOptions,
  serverQueryKeys,
  serverSettingsQueryOptions,
} from "~/lib/serverReactQuery";
import {
  deriveUsageRingEntries,
  finishedTurnProviders,
  groupUsageRingEntries,
  runningTurnsKey,
  selectLowestUsageRow,
  selectUsageRings,
  type UsageRingEntry,
} from "~/lib/usageRing";
import { cn } from "~/lib/utils";
import { ensureNativeApi } from "~/nativeApi";
import { useStore } from "~/store";

import { ProviderIcon } from "./ProviderIcon";
import { ProviderUsageLimitRows } from "./ProviderUsageLimitRows";
import { ProviderUsageLineList } from "./ProviderUsageLineList";
import { Button } from "./ui/button";
import { Popover, PopoverClose, PopoverPopup, PopoverTrigger } from "./ui/popover";

// The ring is always mounted, so with no chat working it polls far less often than
// Settings → Usage. While a turn runs, and for a short while after, it keeps the server's
// own one-minute pace: asking faster would only return the server's cached answer.
const IDLE_REFETCH_INTERVAL_MS = 5 * 60_000;
const ACTIVE_REFETCH_INTERVAL_MS = 60_000;
const ACTIVE_TAIL_MS = 90_000;
const OPEN_REFETCH_AGE_MS = 60_000;
// Vendors throttle their usage endpoints, so quick back-to-back turns share one forced read.
const FORCED_REFRESH_GAP_MS = 20_000;

// One query per provider, so a slow vendor or a hung CLI refresh never holds back the others.
function combineUsage(results: Array<UseQueryResult<ServerListProviderUsageResult>>) {
  return {
    results,
    data: results.flatMap((result) => result.data ?? []),
    isPending: results.some((result) => result.isPending),
    isPlaceholderData: results.some((result) => result.isPlaceholderData),
  };
}

const RING_RADIUS = 16;
const RING_STROKE = 2.75;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** A provider's logo inside a ring that fills with what its in-use account has left. */
export function UsageRingGlyph(props: {
  provider: ProviderKind | null;
  percent: number | null;
  tone: ProviderUsageTone;
  className?: string;
}) {
  // useId may contain characters that break `url(#…)`.
  const gradientId = `usage-ring-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const percent = props.percent === null ? 0 : Math.min(100, Math.max(0, props.percent));
  return (
    <span className={cn("relative flex size-[34px] items-center justify-center", props.className)}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: `var(--usage-ring-${props.tone}-from)` }} />
            <stop offset="100%" style={{ stopColor: `var(--usage-ring-${props.tone}-to)` }} />
          </linearGradient>
        </defs>
        <circle
          cx="18"
          cy="18"
          r={RING_RADIUS}
          fill="none"
          stroke="var(--usage-ring-track)"
          strokeWidth={RING_STROKE}
        />
        {percent > 0 ? (
          <circle
            cx="18"
            cy="18"
            r={RING_RADIUS}
            fill="none"
            stroke={`url(#${gradientId})`}
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={RING_CIRCUMFERENCE * (1 - percent / 100)}
            className="transition-[stroke-dashoffset] duration-700 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none"
          />
        ) : null}
      </svg>
      {props.provider ? (
        <ProviderIcon provider={props.provider} className="relative size-4" />
      ) : (
        <CentralIcon name="gauge" className="relative size-4" />
      )}
    </span>
  );
}

// The status bar has the window's width, so it shows more providers than the rings do.
const STATUS_BAR_MAX_PROVIDERS = 5;
const STATUS_BAR_ROWS_PER_PROVIDER = 2;

/** "2h 48m", "4d 6h" or "12m" until a limit resets: the status bar's short form. */
function formatShortReset(resetsAt: string | undefined): string | null {
  const resetMs = resetsAt ? Date.parse(resetsAt) : Number.NaN;
  if (Number.isNaN(resetMs)) return null;
  const totalMinutes = Math.max(0, Math.floor((resetMs - Date.now()) / 60_000));
  const days = Math.floor(totalMinutes / 1_440);
  const hours = Math.floor((totalMinutes % 1_440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

/** One provider in the status bar: logo, a bar for its tightest limit, then each limit. */
function UsageStatusGlyph(props: {
  provider: ProviderKind;
  rows: ReadonlyArray<ProviderUsageDisplayRow>;
  className?: string;
}) {
  const lead = props.rows[0];
  return (
    <span className={cn("flex items-center gap-1.5 tabular-nums", props.className)}>
      <ProviderIcon provider={props.provider} className="size-3.5" />
      {lead ? (
        <span className="relative h-1 w-12 overflow-hidden rounded-full bg-foreground/10">
          <span
            className={cn(
              "absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 motion-reduce:transition-none",
              PROVIDER_USAGE_TONE_CLASS_NAME[lead.remainingTone],
            )}
            style={{ width: `${Math.min(100, Math.max(0, lead.remainingPercent))}%` }}
          />
        </span>
      ) : null}
      {props.rows.map((row, index) => {
        const reset = formatShortReset(row.resetsAt);
        return (
          <Fragment key={row.id}>
            {index > 0 ? <span className="text-muted-foreground/50">·</span> : null}
            <span>
              {Math.round(row.remainingPercent)}%
              {reset ? <span className="text-muted-foreground"> {reset}</span> : null}
            </span>
          </Fragment>
        );
      })}
    </span>
  );
}

function InUseBadge() {
  const { t } = useTranslation("settings");
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/12 px-1.5 text-[10px] leading-4 font-medium text-emerald-600 dark:text-emerald-300">
      <span className="size-1 rounded-full bg-emerald-400" />
      {t("aiAccounts.inUse")}
    </span>
  );
}

function UsageRingEntryBlock({ entry }: { entry: UsageRingEntry }) {
  const { t } = useTranslation("settings");
  const pill = statusPill(entry.status, t, entry.cliSignedIn);
  const hasRows = entry.rows.length > 0;
  const hasUsage = hasRows || entry.usageLines.length > 0 || entry.credits !== null;

  return (
    <section aria-label={entry.name} className="space-y-2">
      {entry.accountName !== null ? (
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-xs font-medium text-foreground">
              {entry.accountName}
            </span>
            {entry.inUse ? <InUseBadge /> : null}
          </div>
          {pill ? <span className={cn(PILL_CLASS_NAME, pill.className)}>{pill.label}</span> : null}
        </div>
      ) : null}
      {entry.sameLoginAs ? (
        <SameLoginNote provider={entry.provider} name={entry.sameLoginAs} />
      ) : null}
      <ProviderUsageLimitRows rows={entry.rows} surface="popover" />
      {/* Token totals and other lines live in Settings → Usage; here they only stand in when
          the provider reports no limit at all. */}
      {!hasRows && entry.usageLines.length > 0 ? (
        <ProviderUsageLineList lines={entry.usageLines} surface="popover" />
      ) : null}
      {entry.credits !== null ? (
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {t("cloud.credits", { credits: entry.credits })}
        </p>
      ) : null}
      {entry.status === "ok" && !hasUsage ? (
        <p className="text-[11px] text-muted-foreground">{t("usage.noLimitData")}</p>
      ) : null}
      {entry.status === "needs-auth" && entry.cliSignedIn ? (
        <p className="text-[11px] text-muted-foreground">{t("aiAccounts.idleUsage")}</p>
      ) : null}
    </section>
  );
}

function UsageRingProviderCard({
  provider,
  entries,
}: {
  provider: ProviderKind;
  entries: UsageRingEntry[];
}) {
  const { t } = useTranslation("settings");
  const first = entries[0]!;
  const single = entries.length === 1 && first.accountName === null;
  const pill = single ? statusPill(first.status, t, first.cliSignedIn) : null;
  const planName = entries.find((entry) => entry.planName)?.planName ?? null;
  return (
    <div
      role="group"
      aria-label={PROVIDER_DISPLAY_NAMES[provider]}
      className="space-y-2.5 rounded-xl bg-foreground/[0.035] p-3 dark:bg-foreground/[0.045]"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ProviderIcon provider={provider} className="size-4 shrink-0" />
          <span className="truncate text-[13px] font-semibold text-foreground">
            {PROVIDER_DISPLAY_NAMES[provider]}
          </span>
        </div>
        {pill ? (
          <span className={cn(PILL_CLASS_NAME, pill.className)}>{pill.label}</span>
        ) : planName ? (
          <span className={cn(PILL_CLASS_NAME, "bg-foreground/6 text-muted-foreground capitalize")}>
            {planName}
          </span>
        ) : null}
      </div>
      {entries.map((entry) => (
        <UsageRingEntryBlock key={entry.key} entry={entry} />
      ))}
    </div>
  );
}

export function UsageRingButton(props: {
  /** "statusbar": the desktop window's bottom bar instead of rings. */
  variant?: "rings" | "statusbar";
  onManageUsage: () => void;
}) {
  const statusBar = props.variant === "statusbar";
  const { t, i18n } = useTranslation("settings");
  const queryClient = useQueryClient();
  const runningTurns = useStore((state) => runningTurnsKey(state.threadSessionById));
  const previousRunningTurns = useRef(runningTurns);
  const activeUntil = useRef(0);
  const forcedAt = useRef(new Map<ProviderKind, number>());
  const refetchInterval = () =>
    runningTurns || Date.now() < activeUntil.current
      ? ACTIVE_REFETCH_INTERVAL_MS
      : IDLE_REFETCH_INTERVAL_MS;
  // Last launch's readings stand in until each provider answers again.
  const [lastKnown] = useState(() => ({
    usage: PROVIDER_USAGE_PROVIDERS.map((provider) => lastKnownProviderUsage(provider).read()),
    aiAccounts: lastKnownAiAccountsUsage.read(),
  }));
  const usage = useQueries({
    queries: PROVIDER_USAGE_PROVIDERS.map((provider, index) => ({
      ...serverAllProviderUsageQueryOptions({ provider }),
      queryFn: async () =>
        lastKnownProviderUsage(provider).remember(await fetchAllProviderUsage({ provider })),
      placeholderData: () => lastKnown.usage[index],
      refetchInterval,
      refetchIntervalInBackground: false,
    })),
    combine: combineUsage,
  });
  const cloud = useQuery({
    queryKey: CLOUD_ACCOUNT_QUERY_KEY,
    queryFn: () => ensureNativeApi().cloud.getStatus(),
    staleTime: 15_000,
    refetchInterval: runningTurns.includes(":djlCloud") ? ACTIVE_REFETCH_INTERVAL_MS : false,
  });
  // A finished turn has just spent quota: read that agent's limits again past the server's
  // cache. A group chat does not say which agents answered, so it re-reads without forcing.
  useEffect(() => {
    const finished = finishedTurnProviders(previousRunningTurns.current, runningTurns);
    previousRunningTurns.current = runningTurns;
    if (finished.length === 0) return;
    const now = Date.now();
    activeUntil.current = now + ACTIVE_TAIL_MS;
    const forced = finished.filter(
      (provider) =>
        PROVIDER_USAGE_PROVIDERS.includes(provider) &&
        now - (forcedAt.current.get(provider) ?? 0) > FORCED_REFRESH_GAP_MS,
    );
    for (const provider of forced) forcedAt.current.set(provider, now);
    void Promise.allSettled(
      forced.map((provider) => fetchAllProviderUsage({ forceRefresh: true, provider })),
    ).then(() =>
      queryClient.invalidateQueries({ queryKey: serverQueryKeys.allProviderUsage().slice(0, 2) }),
    );
    if (finished.some((provider) => provider === "claudeAgent" || provider === "codex")) {
      void queryClient.invalidateQueries({ queryKey: CLI_ACCOUNTS_USAGE_QUERY_KEY });
    }
    if (finished.some((provider) => provider === "djlCloud" || provider === "group")) {
      void queryClient.invalidateQueries({ queryKey: CLOUD_ACCOUNT_QUERY_KEY });
    }
  }, [queryClient, runningTurns]);
  const config = useQuery(serverConfigQueryOptions());
  // Extra AI accounts come from settings; their usage is only read when there are some.
  const settings = useQuery(serverSettingsQueryOptions());
  const aiAccountSettings = settings.data?.cliAccounts;
  const hasAiAccounts = (aiAccountSettings?.accounts.length ?? 0) > 0;
  const aiUsage = useQuery({
    queryKey: CLI_ACCOUNTS_USAGE_QUERY_KEY,
    queryFn: async () =>
      lastKnownAiAccountsUsage.remember(await ensureNativeApi().cliAccounts.usage({})),
    placeholderData: () => lastKnown.aiAccounts,
    enabled: hasAiAccounts,
    refetchInterval,
    refetchIntervalInBackground: false,
  });
  // Limits reported mid-turn; the selector stays equal while replies stream.
  const liveRateLimits = useStore(useMemo(() => createAccountRateLimitsSelector(), []));
  const entries = useMemo(
    () =>
      deriveUsageRingEntries({
        snapshots: usage.data,
        providerStatuses: config.data?.providers,
        cloud: cloud.data,
        liveRateLimits,
        ...(hasAiAccounts && aiAccountSettings
          ? {
              aiAccounts: {
                accounts: aiAccountSettings.accounts,
                active: aiAccountSettings.active,
                usage: aiUsage.data?.usage ?? [],
                mainLabel: t("aiAccounts.mainAccount"),
              },
            }
          : {}),
        t,
        locale: i18n.resolvedLanguage ?? i18n.language,
      }),
    [
      aiAccountSettings,
      aiUsage.data,
      hasAiAccounts,
      cloud.data,
      config.data?.providers,
      i18n.language,
      i18n.resolvedLanguage,
      liveRateLimits,
      t,
      usage.data,
    ],
  );
  const lowest = useMemo(() => selectLowestUsageRow(entries), [entries]);
  const rings = useMemo(
    () => selectUsageRings(entries, statusBar ? STATUS_BAR_MAX_PROVIDERS : undefined),
    [entries, statusBar],
  );
  // A forced read of every provider, for the status bar's refresh button.
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const refreshAll = () => {
    setManualRefreshing(true);
    void Promise.allSettled(
      PROVIDER_USAGE_PROVIDERS.map((provider) =>
        fetchAllProviderUsage({ forceRefresh: true, provider }),
      ),
    )
      .then(() =>
        Promise.all([
          queryClient.invalidateQueries({
            queryKey: serverQueryKeys.allProviderUsage().slice(0, 2),
          }),
          queryClient.invalidateQueries({ queryKey: CLOUD_ACCOUNT_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: CLI_ACCOUNTS_USAGE_QUERY_KEY }),
        ]),
      )
      .finally(() => setManualRefreshing(false));
  };
  const groups = useMemo(() => groupUsageRingEntries(entries), [entries]);
  const loading = !lowest && (usage.isPending || cloud.isPending);
  // Last launch's readings are on screen while fresh ones load.
  const refreshing = usage.isPlaceholderData || (hasAiAccounts && aiUsage.isPlaceholderData);
  // Saved AI account readings are dropped once there are no extra accounts.
  const settingsLoaded = settings.data !== undefined;
  useEffect(() => {
    if (settingsLoaded && !hasAiAccounts) lastKnownAiAccountsUsage.forget();
  }, [hasAiAccounts, settingsLoaded]);
  const emptySummary = loading ? t("usage.loading") : t("usage.noLimitData");
  const ringTriggerClassName =
    "flex size-8 shrink-0 items-center justify-center rounded-full text-foreground/85 transition-[background-color,scale] duration-150 hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-ring active:scale-[0.96] data-[popup-open]:bg-sidebar-accent";
  // Saved numbers can be out of date (a switch made outside DJL): dimmed until the fresh ones
  // arrive.
  const staleClassName = cn(
    "transition-opacity duration-300 motion-reduce:transition-none",
    refreshing && "opacity-60",
  );
  // Hovering a ring previews every account's usage; a click keeps the card open.
  const trigger = (key: string, label: string, glyph: ReactNode) => (
    <PopoverTrigger
      key={key}
      openOnHover
      delay={120}
      closeDelay={160}
      render={
        statusBar ? (
          <Button
            variant="ghost"
            size="xs"
            data-testid="usage-ring-button"
            aria-label={label}
            className="h-6 px-1.5 text-[11px] font-normal text-foreground/80 sm:h-6 sm:text-[11px] data-[popup-open]:bg-secondary"
          />
        ) : (
          <button
            type="button"
            data-testid="usage-ring-button"
            aria-label={label}
            className={ringTriggerClassName}
          />
        )
      }
    >
      {glyph}
    </PopoverTrigger>
  );

  return (
    <Popover
      onOpenChange={(open) => {
        if (!open) return;
        // Never a forced refresh: the server decides whether its own cache is still good.
        for (const query of [...usage.results, cloud, ...(hasAiAccounts ? [aiUsage] : [])]) {
          if (Date.now() - query.dataUpdatedAt > OPEN_REFETCH_AGE_MS) {
            void query.refetch({ cancelRefetch: false });
          }
        }
      }}
    >
      <div
        role="group"
        aria-label={t("navigation.items.usage.label")}
        // The guide's usage step highlights the bars, not the whole status bar.
        data-onboarding-frame={statusBar ? "" : undefined}
        className={cn("flex items-center", statusBar ? "min-w-0 gap-2" : "gap-0.5")}
      >
        {statusBar ? (
          <>
            {rings.length === 0
              ? trigger(
                  "empty",
                  emptySummary,
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <CentralIcon name="gauge" className="size-3.5" />
                    {emptySummary}
                  </span>,
                )
              : rings.map((ring) =>
                  trigger(
                    ring.provider,
                    `${ring.entry.name} · ${ring.row.label} · ${ring.row.leftText}`,
                    <UsageStatusGlyph
                      provider={ring.provider}
                      rows={ring.entry.rows.slice(0, STATUS_BAR_ROWS_PER_PROVIDER)}
                      className={staleClassName}
                    />,
                  ),
                )}
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={t("actions.refresh", { ns: "common" })}
              title={t("actions.refresh", { ns: "common" })}
              disabled={manualRefreshing}
              onClick={refreshAll}
            >
              <RefreshCwIcon
                className={cn(
                  "size-3.5",
                  manualRefreshing && "animate-spin motion-reduce:animate-none",
                )}
              />
            </Button>
          </>
        ) : rings.length === 0 ? (
          trigger(
            "empty",
            emptySummary,
            <UsageRingGlyph provider={null} percent={null} tone="healthy" className="size-7" />,
          )
        ) : (
          rings.map((ring) =>
            trigger(
              ring.provider,
              `${ring.entry.name} · ${ring.row.label} · ${ring.row.leftText}`,
              <UsageRingGlyph
                provider={ring.provider}
                percent={ring.row.remainingPercent}
                tone={ring.row.remainingTone}
                className={cn("size-7", staleClassName)}
              />,
            ),
          )
        )}
      </div>
      <PopoverPopup
        side="top"
        align={statusBar ? "start" : "end"}
        sideOffset={statusBar ? 6 : 10}
        className="w-[22rem]"
      >
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-foreground">
              {t("navigation.items.usage.label")}
            </span>
            {refreshing ? (
              <span className="animate-pulse text-[11px] text-muted-foreground motion-reduce:animate-none">
                {t("usage.refreshing")}
              </span>
            ) : null}
          </div>
          {lowest ? (
            <div className="truncate text-[11px] text-muted-foreground tabular-nums">
              {lowest.entry.name} · {lowest.row.leftText}
            </div>
          ) : null}
        </div>
        <div className="mt-3 space-y-2">
          {groups.length === 0 ? (
            <p className="text-xs text-muted-foreground">{emptySummary}</p>
          ) : (
            groups.map((group) => (
              <UsageRingProviderCard
                key={group.entries[0]!.key}
                provider={group.provider}
                entries={group.entries}
              />
            ))
          )}
        </div>
        <PopoverClose
          render={
            <button
              type="button"
              className="-mx-2 mt-2 flex w-[calc(100%+1rem)] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
              onClick={props.onManageUsage}
            />
          }
        >
          <CentralIcon name="gauge" className="size-4 text-muted-foreground" />
          {t("usage.manage")}
        </PopoverClose>
      </PopoverPopup>
    </Popover>
  );
}
