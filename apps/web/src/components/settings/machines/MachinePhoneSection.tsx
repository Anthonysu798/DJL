// FILE: MachinePhoneSection.tsx
// Purpose: Phone pairing for a `djl serve` machine: its own phone gateway shows a pairing code
//          (polled every 2 s while the page is visible) and the paired phone. On a machine with
//          no gateway (this Mac), it points to the existing Remote settings instead.
// Layer: Settings UI components (machines)

import type { MachinePhonePairing } from "@djl/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import { LoaderCircleIcon } from "~/lib/icons";
import { minutesUntil } from "~/machines/machineModel";
import { ensureNativeApi } from "~/nativeApi";

import { toastManager } from "../../ui/toast";
import { settingsLoadErrorDetail } from "../SettingsLoadError";
import { SettingsListRow, SettingsSection } from "../SettingsPanelPrimitives";
import { ServerStatusDot, type ServerStatusTone } from "../servers/ServerStatusDot";

export const MACHINE_PHONE_PAIRING_QUERY_KEY = ["machine", "phone-pairing"] as const;
export const MACHINE_PHONE_PAIRING_POLL_MS = 2_000;

const STATUS_TONE: Record<MachinePhonePairing["status"], ServerStatusTone> = {
  off: "neutral",
  starting: "warning",
  waiting: "warning",
  paired: "success",
  error: "danger",
};

export function MachinePhoneSection({
  phoneGateway,
  onOpenRemote,
}: {
  /** The connected machine runs its own phone gateway (`djl serve`). */
  phoneGateway: boolean;
  onOpenRemote: () => void;
}) {
  const { t } = useTranslation("settings");
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());

  const pairing = useQuery<MachinePhonePairing>({
    queryKey: MACHINE_PHONE_PAIRING_QUERY_KEY,
    queryFn: () => ensureNativeApi().machine.phonePairing(),
    enabled: phoneGateway,
    // React Query pauses the interval while the window is hidden.
    refetchInterval: MACHINE_PHONE_PAIRING_POLL_MS,
    retry: false,
  });

  const refresh = useMutation({
    mutationFn: () => ensureNativeApi().machine.refreshPhonePairing(),
    onSuccess: (next) => queryClient.setQueryData(MACHINE_PHONE_PAIRING_QUERY_KEY, next),
    onError: (error) =>
      toastManager.add({
        type: "error",
        title: settingsLoadErrorDetail(error, t("machines.actionFailed")),
      }),
  });

  useEffect(() => {
    setNow(Date.now());
  }, [pairing.dataUpdatedAt]);

  if (!phoneGateway) {
    return (
      <SettingsSection title={t("machines.phone.title")}>
        <SettingsListRow
          title={t("machines.phone.localTitle")}
          description={t("machines.phone.localHint")}
          actions={
            <Button size="sm" variant="outline" className="servers-press" onClick={onOpenRemote}>
              {t("machines.actions.openRemote")}
            </Button>
          }
        />
      </SettingsSection>
    );
  }

  const data = pairing.data;
  const status = data?.status ?? "starting";
  const statusLabel = t(`machines.phone.status.${status}`);
  const showCode = status !== "paired" && data?.pairingCode;

  return (
    <SettingsSection title={t("machines.phone.title")}>
      <div className="space-y-4 px-4 py-4 @md:px-5" data-testid="machine-phone-card">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("machines.phone.description")}
        </p>
        <div className="flex items-center gap-2 text-[13px] text-[var(--color-text-foreground)]">
          <ServerStatusDot
            tone={STATUS_TONE[status]}
            busy={status === "starting" || status === "waiting"}
            label={statusLabel}
          />
          <span>{statusLabel}</span>
          {status === "paired" && data?.phoneName ? (
            <span className="text-muted-foreground">
              · {t("machines.phone.pairedWith", { name: data.phoneName })}
            </span>
          ) : null}
        </div>

        {pairing.isError ? (
          <p role="alert" className="text-[11px] text-destructive">
            {settingsLoadErrorDetail(pairing.error, t("machines.phone.loadFailed"))}
          </p>
        ) : null}
        {data?.message && status === "error" ? (
          <p role="alert" className="font-mono text-[11px] break-words text-destructive">
            {data.message}
          </p>
        ) : null}

        {showCode ? (
          <div className="flex flex-col gap-3 rounded-lg border border-[color:var(--color-border)] bg-[var(--color-background-elevated-secondary)] p-4 @md:flex-row @md:items-center @md:justify-between">
            <div className="space-y-1">
              <p className="text-[11px] text-muted-foreground">{t("machines.phone.code")}</p>
              <p
                className="font-mono text-2xl font-semibold tracking-[0.2em] text-[var(--color-text-foreground)] tabular-nums"
                data-testid="machine-phone-code"
              >
                {data.pairingCode}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {t("machines.phone.hint")}
                {data.pairingExpiresAt
                  ? ` ${t("machines.phone.expires", {
                      minutes: minutesUntil(data.pairingExpiresAt, now),
                    })}`
                  : ""}
              </p>
            </div>
          </div>
        ) : null}

        <Button
          size="sm"
          variant="outline"
          className="servers-press"
          disabled={refresh.isPending}
          onClick={() => refresh.mutate()}
        >
          {refresh.isPending ? <LoaderCircleIcon className="animate-spin" /> : null}
          {t("machines.actions.refreshCode")}
        </Button>
      </div>
    </SettingsSection>
  );
}
