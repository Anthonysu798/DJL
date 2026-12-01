// FILE: CliAccountUsage.tsx
// Purpose: What one AI account (Settings → AI accounts) has left, as limit meters, and the note
//          for an account that is really signed in as another one. Shared by the AI accounts
//          and Usage pages and the usage popover; kept apart so the Usage page stays light.

import { DEFAULT_CLI_ACCOUNT_ID, type CliAccountUsage, type ProviderKind } from "@djl/contracts";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import { ProviderUsageLimitRows } from "~/components/ProviderUsageLimitRows";
import { Skeleton } from "~/components/ui/skeleton";
import { deriveProviderUsageDisplayRows } from "~/lib/providerUsageDisplay";
import { normalizeServerProviderUsageRateLimit } from "~/lib/providerUsageSnapshot";

export function AccountUsage({ usage }: { usage: CliAccountUsage | undefined }) {
  const { t, i18n } = useTranslation("settings");
  const rows = useMemo(() => {
    const limit = normalizeServerProviderUsageRateLimit(usage?.snapshot ?? null);
    return limit
      ? deriveProviderUsageDisplayRows([limit], {
          t,
          locale: i18n.resolvedLanguage ?? i18n.language,
        })
      : [];
  }, [i18n.language, i18n.resolvedLanguage, t, usage?.snapshot]);
  if (usage === undefined) return <Skeleton className="h-10 w-full rounded-lg" />;
  if (rows.length > 0) return <ProviderUsageLimitRows rows={rows} surface="settings" />;
  const status = usage.snapshot?.status ?? "ok";
  return (
    <p className="text-xs text-muted-foreground">
      {status === "ok"
        ? t("aiAccounts.noUsage")
        : status === "needs-auth" && usage.signedIn
          ? t("aiAccounts.idleUsage")
          : t("aiAccounts.usageUnavailable")}
    </p>
  );
}

/** The name of the account an AI account is really signed in as, or null when it is its own. */
export function sameLoginName(
  usage: CliAccountUsage | undefined,
  extraAccounts: ReadonlyArray<{ readonly id: string; readonly name: string }>,
  mainLabel: string,
): string | null {
  const id = usage?.sameLoginAs;
  if (!id) return null;
  if (id === DEFAULT_CLI_ACCOUNT_ID) return mainLabel;
  return extraAccounts.find((account) => account.id === id)?.name ?? null;
}

// Where the vendor's sign-in page keeps the browser session that a new sign-in reuses.
const SIGN_IN_SITE: Partial<Record<ProviderKind, string>> = {
  claudeAgent: "claude.ai",
  codex: "chatgpt.com",
};

/** The site whose browser session a Claude / Codex sign-in reuses; undefined for others. */
export function signInSite(provider: ProviderKind): string | undefined {
  return SIGN_IN_SITE[provider];
}

/**
 * An extra account signed in as another account's login (the vendor's sign-in page reused the
 * browser's session): it shows that account's usage, so say so and how to fix it.
 */
export function SameLoginNote({ provider, name }: { provider: ProviderKind; name: string }) {
  const { t } = useTranslation("settings");
  return (
    <div className="rounded-lg bg-amber-500/10 px-2.5 py-2 text-[11px] leading-4 text-amber-700 dark:text-amber-300">
      <p className="font-medium">{t("aiAccounts.sameLogin", { name })}</p>
      <p className="mt-0.5 text-amber-700/85 dark:text-amber-300/85">
        {t("aiAccounts.sameLoginHint", { name, site: signInSite(provider) ?? "" })}
      </p>
    </div>
  );
}
