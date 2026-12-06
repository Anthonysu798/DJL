import { PROVIDER_DISPLAY_NAMES } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { serverRecentStartupsQueryOptions } from "~/lib/serverReactQuery";
import { replyTimingPhases, summarizeStartups, waitedHook } from "~/lib/replyTiming";
import { formatSeconds, hookLabel, listSeparator, MCP_WAIT_MS } from "../chat/ReplyTimingNote";
import { SettingsSection } from "./SettingsPanelPrimitives";
import { SettingsLoadError, settingsLoadErrorDetail } from "./SettingsLoadError";

const LATEST_SHOWN = 5;
const SLOWEST_HOOKS_SHOWN = 5;

/** Recent Claude Code startups, and the plugin hooks that slow every new chat. */
export function ClaudeStartupsPanel() {
  const { t, i18n } = useTranslation("settings");
  const { t: tChat } = useTranslation("chat");
  const locale = i18n.language;
  const startups = useQuery(serverRecentStartupsQueryOptions("claudeAgent"));
  const list = startups.data?.startups ?? [];
  const summary = summarizeStartups(list.map((entry) => entry.timing));
  const seconds = (ms: number) => formatSeconds(ms, locale);
  return (
    <SettingsSection title={t("startups.title")}>
      <div className="px-4 py-4">
        <p className="max-w-xl text-sm text-muted-foreground">{t("startups.description")}</p>
        {summary.medianStartupMs !== undefined ? (
          <p className="mt-2 text-sm font-medium tabular-nums">
            {t("startups.typical", { duration: seconds(summary.medianStartupMs) })}
          </p>
        ) : null}
      </div>
      {startups.isError ? (
        <div className="px-4 py-3">
          <SettingsLoadError
            summary={t("startups.loadError")}
            detail={settingsLoadErrorDetail(startups.error, t("startups.loadError"))}
            actionLabel={t("tools.check")}
            onAction={() => void startups.refetch()}
          />
        </div>
      ) : startups.isSuccess && list.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">{t("startups.empty")}</p>
      ) : null}
      {summary.hooks.length > 0 ? (
        <div className="px-4 py-3">
          <p className="text-xs font-medium text-muted-foreground">{t("startups.slowestHooks")}</p>
          <ul className="mt-2 space-y-1.5">
            {summary.hooks.slice(0, SLOWEST_HOOKS_SHOWN).map((hook) => (
              <li
                key={`${hook.source}:${hook.name ?? ""}`}
                className="flex items-baseline justify-between gap-4 text-sm"
              >
                <span className="min-w-0 truncate">{hookLabel(hook, tChat)}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {t("startups.hookTimes", {
                    average: seconds(hook.averageMs),
                    slowest: seconds(hook.slowestMs),
                  })}
                  {hook.background ? ` · ${t("startups.background")}` : null}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {list.length > 0 ? (
        <div className="px-4 py-3">
          <p className="text-xs font-medium text-muted-foreground">{t("startups.latest")}</p>
          <ul className="mt-2 space-y-1.5">
            {list.slice(0, LATEST_SHOWN).map(({ id, timing }) => {
              const from = timing.spawnMs ?? timing.sessionMs;
              const slowest = waitedHook(timing);
              const { startedMs: started, preparingMs } = replyTimingPhases(timing);
              return (
                <li key={id} className="flex items-baseline justify-between gap-4 text-sm">
                  <span className="min-w-0 truncate">
                    {new Date(timing.acceptedAt).toLocaleString(locale, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    <span className="text-muted-foreground">
                      {" · "}
                      {tChat(`replyTiming.start.${timing.start}`, {
                        provider: PROVIDER_DISPLAY_NAMES.claudeAgent,
                      })}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {[
                      from !== undefined && timing.readyMs !== undefined
                        ? t("startups.took", { duration: seconds(timing.readyMs - from) })
                        : null,
                      slowest ? `${hookLabel(slowest, tChat)} ${seconds(slowest.ms)}` : null,
                      timing.mcpPending?.length && preparingMs >= MCP_WAIT_MS
                        ? t("startups.mcpNotReady", {
                            names: timing.mcpPending.join(listSeparator(locale)),
                          })
                        : null,
                      started !== undefined
                        ? tChat("replyTiming.startedIn", { duration: seconds(started) })
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </SettingsSection>
  );
}
