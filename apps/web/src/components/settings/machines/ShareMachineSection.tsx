// FILE: ShareMachineSection.tsx
// Purpose: "Share this computer": access links another desktop pastes in Add machine, plus the
//          unused links and paired devices, each revocable. Talks to the connected backend, so
//          it shares whichever machine the window shows.
// Layer: Settings UI components (machines)

import type {
  MachineAccessAddressesResult,
  MachineAccessLinkCreated,
  MachineAccessListResult,
} from "@djl/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Skeleton } from "~/components/ui/skeleton";
import { CheckIcon, CopyIcon, LoaderCircleIcon } from "~/lib/icons";
import { formatRelativeTime } from "~/lib/relativeTime";
import { cn } from "~/lib/utils";
import { minutesUntil, sortAccessAddresses } from "~/machines/machineModel";
import { ensureNativeApi } from "~/nativeApi";

import { toastManager } from "../../ui/toast";
import { SettingsLoadError, settingsLoadErrorDetail } from "../SettingsLoadError";
import { SettingsSection } from "../SettingsPanelPrimitives";

export const MACHINE_ACCESS_ADDRESSES_QUERY_KEY = ["machine", "access", "addresses"] as const;
export const MACHINE_ACCESS_LIST_QUERY_KEY = ["machine", "access", "list"] as const;

function CopyLinkButton({ value }: { value: string }) {
  const { t } = useTranslation("settings");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1200);
    return () => window.clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      size="sm"
      variant="outline"
      className="servers-press shrink-0"
      onClick={() => {
        void navigator.clipboard?.writeText(value);
        setCopied(true);
      }}
    >
      {copied ? <CheckIcon className="servers-check-pop" /> : <CopyIcon />}
      {copied ? t("machines.actions.copied") : t("machines.actions.copy")}
    </Button>
  );
}

function ListRow({
  title,
  detail,
  revokeLabel,
  revoking,
  onRevoke,
}: {
  title: string;
  detail: string;
  revokeLabel: string;
  revoking: boolean;
  onRevoke: () => void;
}) {
  const { t } = useTranslation("settings");
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] text-[var(--color-text-foreground)]">{title}</p>
        <p className="truncate text-[11px] text-muted-foreground">{detail}</p>
      </div>
      <Button
        size="sm"
        variant="ghost"
        className="servers-press shrink-0 text-destructive hover:text-destructive"
        aria-label={revokeLabel}
        disabled={revoking}
        onClick={onRevoke}
      >
        {revoking ? <LoaderCircleIcon className="animate-spin" /> : null}
        {t("machines.actions.revoke")}
      </Button>
    </li>
  );
}

export function ShareMachineSection({ machineName }: { machineName: string | null }) {
  const { t, i18n } = useTranslation("settings");
  const queryClient = useQueryClient();
  const labelId = useId();
  const [selectedAddress, setSelectedAddress] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [created, setCreated] = useState<MachineAccessLinkCreated | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const addresses = useQuery<MachineAccessAddressesResult>({
    queryKey: MACHINE_ACCESS_ADDRESSES_QUERY_KEY,
    queryFn: () => ensureNativeApi().machine.accessAddresses(),
    staleTime: 30_000,
  });
  const access = useQuery<MachineAccessListResult>({
    queryKey: MACHINE_ACCESS_LIST_QUERY_KEY,
    queryFn: () => ensureNativeApi().machine.listAccess(),
    staleTime: 10_000,
  });

  const sorted = sortAccessAddresses(addresses.data?.addresses ?? []);
  const reachable = addresses.data?.reachable ?? false;
  const address = selectedAddress ?? sorted[0]?.address ?? null;

  // Refresh "expires in" once a minute while a fresh link is on screen.
  useEffect(() => {
    if (!created) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [created]);

  const createLink = useMutation({
    mutationFn: (input: { address: string; label?: string }) =>
      ensureNativeApi().machine.createAccessLink(input),
    onSuccess: (result) => {
      setCreated(result);
      setLabel("");
      void queryClient.invalidateQueries({ queryKey: MACHINE_ACCESS_LIST_QUERY_KEY });
    },
    onError: (error) =>
      toastManager.add({
        type: "error",
        title: settingsLoadErrorDetail(error, t("machines.share.createFailed")),
      }),
  });

  const revoke = useMutation({
    mutationFn: async (input: { kind: "link" | "device"; id: string }) => {
      if (input.kind === "link") await ensureNativeApi().machine.revokeAccessLink(input.id);
      else await ensureNativeApi().machine.revokeAccessDevice(input.id);
    },
    onSuccess: (_void, input) => {
      queryClient.setQueryData<MachineAccessListResult>(MACHINE_ACCESS_LIST_QUERY_KEY, (list) =>
        list
          ? {
              links: list.links.filter((item) => input.kind !== "link" || item.id !== input.id),
              devices: list.devices.filter(
                (item) => input.kind !== "device" || item.id !== input.id,
              ),
            }
          : list,
      );
      if (input.kind === "link" && created?.id === input.id) setCreated(null);
      toastManager.add({ type: "success", title: t("machines.share.revoked") });
    },
    onError: (error) =>
      toastManager.add({
        type: "error",
        title: settingsLoadErrorDetail(error, t("machines.actionFailed")),
      }),
  });

  const relative = (at: number) => formatRelativeTime(new Date(at).toISOString(), i18n.language);
  const title = machineName
    ? t("machines.share.titleNamed", { name: machineName })
    : t("machines.share.title");
  const links = access.data?.links ?? [];
  const devices = access.data?.devices ?? [];
  const revokingId = revoke.isPending ? revoke.variables?.id : null;

  return (
    <SettingsSection title={title}>
      <div className="space-y-4 px-4 py-4 @md:px-5">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("machines.share.description")}
        </p>

        {addresses.isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-3 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
        ) : addresses.isError ? (
          <SettingsLoadError
            summary={t("machines.share.loadFailed")}
            detail={settingsLoadErrorDetail(addresses.error, t("machines.share.loadFailed"))}
            actionLabel={t("machines.actions.retry")}
            onAction={() => void addresses.refetch()}
          />
        ) : (
          <>
            {!reachable ? (
              <div
                role="note"
                className="rounded-lg border border-warning/40 bg-warning/8 p-3.5 text-xs leading-relaxed text-muted-foreground"
              >
                <p className="font-medium text-[var(--color-text-foreground)]">
                  {t("machines.share.notReachableTitle")}
                </p>
                <p className="mt-1">{t("machines.share.notReachableBody")}</p>
              </div>
            ) : null}

            {sorted.length > 0 ? (
              <div
                role="radiogroup"
                aria-label={t("machines.share.address")}
                className="-mx-2 space-y-0.5"
              >
                {sorted.map((item) => {
                  const selected = item.address === address;
                  return (
                    <button
                      key={item.address}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={!reachable}
                      onClick={() => setSelectedAddress(item.address)}
                      className="servers-press flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-[var(--color-background-elevated-secondary)] disabled:pointer-events-none disabled:opacity-60"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "inline-flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                          selected
                            ? "border-[var(--color-text-foreground)]"
                            : "border-[color:var(--color-border)]",
                        )}
                      >
                        <span
                          className={cn(
                            "size-2 rounded-full bg-[var(--color-text-foreground)] transition-transform duration-150",
                            selected ? "scale-100" : "scale-0",
                          )}
                        />
                      </span>
                      <span className="min-w-0 flex-1 truncate font-mono text-xs text-[var(--color-text-foreground)]">
                        {item.address}:{addresses.data?.port}
                      </span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">
                        {item.kind === "tailscale"
                          ? t("remote.lan.tailscale")
                          : t(`machines.share.kinds.${item.kind}`)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}

            <div className="flex flex-col gap-2 @md:flex-row @md:items-end">
              <div className="min-w-0 flex-1 space-y-1.5">
                <label
                  htmlFor={labelId}
                  className="block text-[13px] font-medium text-[var(--color-text-foreground)]"
                >
                  {t("machines.share.label")}
                </label>
                <Input
                  id={labelId}
                  value={label}
                  maxLength={64}
                  placeholder={t("machines.share.labelPlaceholder")}
                  disabled={!reachable}
                  onChange={(event) => setLabel(event.target.value)}
                />
              </div>
              <Button
                size="sm"
                className="servers-press shrink-0"
                disabled={!reachable || !address || createLink.isPending}
                onClick={() =>
                  address &&
                  createLink.mutate({
                    address,
                    ...(label.trim() ? { label: label.trim() } : {}),
                  })
                }
              >
                {createLink.isPending ? <LoaderCircleIcon className="animate-spin" /> : null}
                {t("machines.actions.createLink")}
              </Button>
            </div>

            {created ? (
              <div className="space-y-2 rounded-lg border border-[color:var(--color-border)] bg-[var(--color-background-elevated-secondary)] p-3">
                <div className="flex items-start gap-2">
                  <code
                    className="min-w-0 flex-1 font-mono text-[11px] break-all text-[var(--color-text-foreground)]"
                    data-testid="machine-access-link"
                  >
                    {created.link}
                  </code>
                  <CopyLinkButton value={created.link} />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t("machines.share.linkReady")}{" "}
                  {t("machines.share.expires", {
                    minutes: minutesUntil(created.expiresAt, now),
                  })}
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>

      <div className="px-4 py-3 @md:px-5">
        <h3 className="text-[13px] font-medium text-[var(--color-text-foreground)]">
          {t("machines.share.activeLinks")}
        </h3>
        {access.isPending ? (
          <Skeleton className="mt-2 h-3 w-48" />
        ) : links.length === 0 ? (
          <p className="pt-1 text-[11px] text-muted-foreground">{t("machines.share.noLinks")}</p>
        ) : (
          <ul className="divide-y divide-[color:var(--color-border)]">
            {links.map((item) => {
              const itemTitle = item.label ?? t("machines.share.unnamedLink");
              return (
                <ListRow
                  key={item.id}
                  title={itemTitle}
                  detail={`${t("machines.share.created", { when: relative(item.createdAt) })} · ${t(
                    "machines.share.expires",
                    { minutes: minutesUntil(item.expiresAt, Date.now()) },
                  )}`}
                  revokeLabel={t("machines.share.revokeNamed", { name: itemTitle })}
                  revoking={revokingId === item.id}
                  onRevoke={() => revoke.mutate({ kind: "link", id: item.id })}
                />
              );
            })}
          </ul>
        )}
      </div>

      <div className="px-4 py-3 @md:px-5">
        <h3 className="text-[13px] font-medium text-[var(--color-text-foreground)]">
          {t("machines.share.devices")}
        </h3>
        {access.isPending ? (
          <Skeleton className="mt-2 h-3 w-48" />
        ) : devices.length === 0 ? (
          <p className="pt-1 text-[11px] text-muted-foreground">{t("machines.share.noDevices")}</p>
        ) : (
          <ul className="divide-y divide-[color:var(--color-border)]">
            {devices.map((device) => (
              <ListRow
                key={device.id}
                title={device.label}
                detail={
                  device.lastSeenAt
                    ? t("machines.share.lastSeen", { when: relative(device.lastSeenAt) })
                    : t("machines.share.neverSeen")
                }
                revokeLabel={t("machines.share.revokeNamed", { name: device.label })}
                revoking={revokingId === device.id}
                onRevoke={() => revoke.mutate({ kind: "device", id: device.id })}
              />
            ))}
          </ul>
        )}
      </div>
    </SettingsSection>
  );
}
