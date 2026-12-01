import {
  type ContextBreakdownRow,
  type ContextWindowSnapshot,
  contextCategoryKey,
  deriveContextBreakdown,
  deriveContextWindowMeterDisplay,
  formatContextTokensCompact,
  formatContextWindowTokens,
  formatCostUsd,
} from "~/lib/contextWindow";
import { cn } from "~/lib/utils";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { useTranslation } from "react-i18next";

export function ContextWindowMeter(props: {
  usage: ContextWindowSnapshot;
  cumulativeCostUsd?: number | null | undefined;
  activeWindowLabel?: string | null | undefined;
  pendingWindowLabel?: string | null | undefined;
}) {
  const { t } = useTranslation("chat");
  const { usage, cumulativeCostUsd, activeWindowLabel, pendingWindowLabel } = props;
  const display = deriveContextWindowMeterDisplay(usage);
  const radius = 6;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (display.normalizedPercentage / 100) * circumference;

  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        closeDelay={0}
        render={
          <button
            type="button"
            className="group inline-flex shrink-0 items-center justify-center rounded-full p-0.5 transition-opacity hover:opacity-80"
            aria-label={
              usage.usageAvailable === false
                ? `${t("context.title")}: ${t("context.awaitingUsage")}`
                : t("context.ariaLabel", {
                    usage: display.usedPercentageLabel ?? display.tokenUsageLabel,
                  })
            }
          >
            <span className="relative flex h-4 w-4 items-center justify-center">
              <svg
                viewBox="0 0 16 16"
                className="-rotate-90 absolute inset-0 h-full w-full transform-gpu"
                aria-hidden="true"
              >
                <circle
                  cx="8"
                  cy="8"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="text-muted-foreground/25 dark:text-muted-foreground/40"
                />
                <circle
                  cx="8"
                  cy="8"
                  r={radius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="text-primary transition-[stroke-dashoffset] duration-500 ease-out motion-reduce:transition-none dark:text-[var(--color-text-foreground)]"
                />
              </svg>
            </span>
          </button>
        }
      />
      <PopoverPopup
        side="top"
        align="end"
        sideOffset={8}
        className="w-[17.5rem] rounded-xl [&_[data-slot=popover-viewport]]:p-0"
      >
        <ContextBreakdownPanel
          usage={usage}
          cumulativeCostUsd={cumulativeCostUsd}
          activeWindowLabel={activeWindowLabel}
          pendingWindowLabel={pendingWindowLabel}
        />
      </PopoverPopup>
    </Popover>
  );
}

const FREE_TONE = "bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]";
const BUFFER_TONE = "bg-[color-mix(in_srgb,var(--foreground)_26%,transparent)]";
const CATEGORY_TONES: Record<string, string> = {
  "system-prompt": "bg-sky-500",
  "system-tools": "bg-indigo-500",
  "mcp-tools": "bg-violet-500",
  "mcp-server-instructions": "bg-fuchsia-500",
  "custom-agents": "bg-pink-500",
  "memory-files": "bg-amber-500",
  skills: "bg-teal-500",
  "slash-commands": "bg-cyan-500",
  messages: "bg-emerald-500",
  "free-space": FREE_TONE,
  "autocompact-buffer": BUFFER_TONE,
  input: "bg-sky-500",
  cachedInput: "bg-teal-500",
  output: "bg-violet-500",
  reasoning: "bg-amber-500",
  used: "bg-sky-500",
  freeSpace: FREE_TONE,
};
const FALLBACK_TONES = ["bg-rose-500", "bg-lime-500", "bg-orange-500", "bg-blue-500"];
const isFreeRow = (row: ContextBreakdownRow) => row.key === "free-space" || row.key === "freeSpace";

function toneFor(row: ContextBreakdownRow, index: number): string {
  return CATEGORY_TONES[row.key] ?? FALLBACK_TONES[index % FALLBACK_TONES.length]!;
}

function formatPercent(value: number): string {
  if (value > 0 && value < 0.1) return "<0.1%";
  return `${value.toFixed(1).replace(/\.0$/, "")}%`;
}

/** Claude Code–style context panel: total over the window, a segmented bar, one row per part. */
function ContextBreakdownPanel(props: {
  usage: ContextWindowSnapshot;
  cumulativeCostUsd?: number | null | undefined;
  activeWindowLabel?: string | null | undefined;
  pendingWindowLabel?: string | null | undefined;
}) {
  const { t } = useTranslation("chat");
  const { usage } = props;
  const awaiting = usage.usageAvailable === false;
  const maxTokens = usage.maxTokens ?? null;
  const breakdown = deriveContextBreakdown(usage);
  const rowLabel = (row: ContextBreakdownRow) =>
    t(`context.categories.${row.key}`, { defaultValue: row.name ?? row.key });
  const barRows = breakdown.rows.filter((row) => !isFreeRow(row));
  const footer = [
    props.pendingWindowLabel ? t("context.nextTurn", { window: props.pendingWindowLabel }) : null,
    (usage.totalProcessedTokens ?? 0) > usage.usedTokens
      ? t("context.totalProcessed", {
          tokens: formatContextWindowTokens(usage.totalProcessedTokens ?? null),
        })
      : null,
    usage.compactsAutomatically ? t("context.autoCompact") : null,
    props.cumulativeCostUsd !== null && props.cumulativeCostUsd !== undefined
      ? t("context.sessionCost", { cost: formatCostUsd(props.cumulativeCostUsd) })
      : null,
  ].filter((line): line is string => line !== null);

  return (
    <div className="text-[12px] leading-tight">
      <div className="space-y-2.5 px-3.5 pt-3 pb-3">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-[13px] font-semibold text-foreground">{t("context.title")}</span>
          <span className="tabular-nums text-muted-foreground">
            <span className="text-foreground">
              {awaiting ? "—" : formatContextTokensCompact(usage.usedTokens)}
            </span>
            {maxTokens !== null ? ` / ${formatContextTokensCompact(maxTokens)}` : null}
          </span>
        </div>
        <div
          className="flex h-1.5 w-full overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--foreground)_10%,transparent)]"
          aria-hidden="true"
        >
          {awaiting
            ? null
            : barRows.map((row, index) => (
                <span
                  key={row.key}
                  className={cn("h-full first:rounded-l-full", toneFor(row, index))}
                  style={{ width: `${Math.max(row.percent, row.tokens > 0 ? 0.6 : 0)}%` }}
                />
              ))}
        </div>
        {props.pendingWindowLabel ? (
          <p className="text-[11px] text-muted-foreground">
            {t("context.currentSession", {
              window: props.activeWindowLabel ?? t("context.unknown"),
            })}
          </p>
        ) : null}
      </div>
      {awaiting ? (
        <p className="border-t border-[color:var(--color-border)] px-3.5 py-2.5 text-[11.5px] text-muted-foreground">
          {t("context.awaitingFirstReply")}
        </p>
      ) : (
        <ul className="space-y-1.5 border-t border-[color:var(--color-border)] px-3.5 py-2.5">
          {breakdown.rows.map((row, index) => (
            <li key={row.key} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn("size-2 shrink-0 rounded-[3px]", toneFor(row, index))}
              />
              <span className="min-w-0 flex-1 truncate text-[color-mix(in_srgb,var(--foreground)_82%,transparent)]">
                {rowLabel(row)}
              </span>
              <span className="tabular-nums text-muted-foreground">
                {maxTokens !== null
                  ? formatPercent(row.percent)
                  : formatContextTokensCompact(row.tokens)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {breakdown.deferred.length > 0 ? (
        <div className="space-y-1.5 border-t border-[color:var(--color-border)] px-3.5 py-2.5">
          <p className="text-[11px] text-muted-foreground">{t("context.deferredNote")}</p>
          {breakdown.deferred.map((entry) => (
            <div key={entry.name} className="flex items-center gap-2 text-muted-foreground">
              <span className="min-w-0 flex-1 truncate">
                {t(`context.categories.${contextCategoryKey(entry.name)}`, {
                  defaultValue: entry.name,
                })}
              </span>
              <span className="tabular-nums">{formatContextTokensCompact(entry.tokens)}</span>
            </div>
          ))}
        </div>
      ) : null}
      {footer.length > 0 ? (
        <div className="space-y-1 border-t border-[color:var(--color-border)] px-3.5 py-2.5 text-[11px] text-muted-foreground">
          {footer.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
