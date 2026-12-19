// FILE: RemoteDesktopDialog.tsx
// Purpose: Settings › Machines › Take control: sets up a desktop on an SSH machine (with consent
//          and, when sudo asks, the password for that one install) and opens it in its own window.
// Layer: Settings UI components (machines)

import type { DesktopMachine, MachineSshDesktopInspectResult } from "@djl/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { toastManager } from "~/components/ui/toast";
import { LoaderCircleIcon } from "~/lib/icons";
import { startMachineTask, useMachineTaskStartedAt } from "~/machines/machineBackgroundTasks";
import { MACHINE_JOBS_QUERY_KEY, runningJobFor, useMachineJobs } from "~/machines/useMachineJobs";
import { getDesktopMachinesBridge } from "~/machines/useDesktopMachines";

import { settingsLoadErrorDetail } from "../SettingsLoadError";
import { cleanIpcErrorMessage } from "./addMachineProgress";

type Busy = "open" | "stop" | "remove" | null;

/** Background task key for a machine's desktop setup. */
export function desktopSetupTaskKey(machineId: string): string {
  return `desktop-setup:${machineId}`;
}

/** Whether the install or removal needs the user's sudo password typed in. */
export function needsSudoPassword(report: MachineSshDesktopInspectResult | undefined): boolean {
  return report?.sudo === "password";
}

export function RemoteDesktopDialog({
  machine,
  onClose,
}: {
  machine: DesktopMachine | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("settings");
  const bridge = getDesktopMachinesBridge();
  const queryClient = useQueryClient();
  const passwordId = useId();
  const queryKey = ["machines", "desktop", machine?.id ?? null] as const;
  const report = useQuery({
    queryKey,
    queryFn: () => bridge!.desktop(machine!.id),
    enabled: machine !== null && bridge !== null,
    retry: false,
    staleTime: 0,
  });
  const [sudoPassword, setSudoPassword] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  // Started here, or still running from before DJL was last closed.
  const jobs = useMachineJobs();
  const settingUp =
    useMachineTaskStartedAt(machine ? desktopSetupTaskKey(machine.id) : null) !== null ||
    runningJobFor(jobs, machine?.serverId ?? null, "desktop") !== null;
  useEffect(() => {
    if (machine === null) {
      setSudoPassword("");
      setConfirmRemove(false);
    }
  }, [machine]);

  const action = useMutation({
    mutationFn: async (kind: Exclude<Busy, null>) => {
      if (!bridge || !machine) return;
      setBusy(kind);
      const sudo = sudoPassword ? { sudoPassword } : {};
      if (kind === "open") {
        await bridge.openDesktop({
          id: machine.id,
          title: t("machines.desktop.windowTitle", { name: machine.name }),
        });
        onClose();
      } else if (kind === "stop") {
        await bridge.stopDesktop(machine.id);
      } else {
        await bridge.removeDesktop({ id: machine.id, ...sudo });
        setConfirmRemove(false);
        await report.refetch();
      }
    },
    // The password is for this one action; it is never kept.
    onSettled: () => {
      setBusy(null);
      setSudoPassword("");
    },
  });

  // Setup takes minutes, so it runs in the background: the dialog closes and a toast reports
  // the result. The password goes with this one setup and is never kept.
  const startSetup = () => {
    if (!bridge || !machine) return;
    const { id, name } = machine;
    const sudo = sudoPassword ? { sudoPassword } : {};
    setSudoPassword("");
    const task = startMachineTask(desktopSetupTaskKey(id), () =>
      bridge.installDesktop({ id, ...sudo }),
    );
    if (!task) return;
    void queryClient.invalidateQueries({ queryKey: MACHINE_JOBS_QUERY_KEY });
    const toastId = toastManager.add({
      type: "loading",
      title: t("machines.desktop.setupStartedToast", { name }),
      description: t("machines.desktop.setupStartedToastBody"),
      timeout: 0,
    });
    onClose();
    task.then(
      (result) => {
        queryClient.setQueryData(["machines", "desktop", id], result);
        toastManager.update(toastId, {
          type: "success",
          title: t("machines.desktop.setupDoneToast", { name }),
          description: t("machines.desktop.setupDoneToastBody"),
          timeout: 15_000,
          actionProps: {
            children: t("machines.desktop.open"),
            onClick: () => {
              toastManager.close(toastId);
              bridge
                .openDesktop({ id, title: t("machines.desktop.windowTitle", { name }) })
                .catch((error: unknown) =>
                  toastManager.add({
                    type: "error",
                    title: t("machines.actionFailed"),
                    description: cleanIpcErrorMessage(
                      settingsLoadErrorDetail(error, t("machines.actionFailed")),
                    ),
                  }),
                );
            },
          },
        });
      },
      (error: unknown) => {
        // A failed setup may have left the server half set up; the next open checks again.
        void queryClient.invalidateQueries({ queryKey: ["machines", "desktop", id] });
        toastManager.update(toastId, {
          type: "error",
          title: t("machines.desktop.setupFailedToast", { name }),
          description: cleanIpcErrorMessage(
            settingsLoadErrorDetail(error, t("machines.actionFailed")),
          ),
          timeout: 0,
        });
      },
    );
  };

  const data = report.data;
  const installed = data?.installedVersion != null;
  const askPassword =
    !settingUp &&
    needsSudoPassword(data) &&
    (!installed || confirmRemove) &&
    data?.unsupportedReason == null;
  const passwordMissing = askPassword && sudoPassword.length === 0;
  const working = busy !== null;

  return (
    <Dialog
      open={machine !== null}
      onOpenChange={(open) => (!open && !working ? onClose() : undefined)}
    >
      <DialogPopup className="max-w-md gap-0 p-0">
        <DialogHeader className="gap-1 px-6 pt-5 pb-4 pr-12">
          <DialogTitle className="text-base">
            {t("machines.desktop.title", { name: machine?.name ?? "" })}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t("machines.desktop.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4 border-t border-[color:var(--color-border)] px-6 py-5 text-[13px]">
          {report.isPending ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <LoaderCircleIcon className="size-3.5 animate-spin" />
              {t("machines.desktop.checking")}
            </p>
          ) : report.isError ? (
            <p role="alert" className="text-xs text-destructive">
              {cleanIpcErrorMessage(
                settingsLoadErrorDetail(report.error, t("machines.actionFailed")),
              )}
            </p>
          ) : data?.unsupportedReason ? (
            <p role="alert" className="text-xs leading-snug text-muted-foreground">
              {data.unsupportedReason}
            </p>
          ) : data && !installed ? (
            <div className="space-y-2">
              <p className="text-[var(--color-text-foreground)]">
                {t("machines.desktop.consentLead", { system: data.prettyName })}
              </p>
              <ul className="list-disc space-y-1 pl-5 text-xs leading-snug text-muted-foreground">
                <li>{t("machines.desktop.consentPackages", { version: data.pinnedVersion })}</li>
                <li>{t("machines.desktop.consentUser")}</li>
                <li>{t("machines.desktop.consentSudo")}</li>
                <li>{t("machines.desktop.consentNetwork")}</li>
              </ul>
            </div>
          ) : data ? (
            <p className="text-xs leading-snug text-muted-foreground">
              {t("machines.desktop.ready", { version: data.installedVersion })}
            </p>
          ) : null}

          {askPassword ? (
            <div className="space-y-1.5">
              <label
                htmlFor={passwordId}
                className="block text-[13px] font-medium text-[var(--color-text-foreground)]"
              >
                {t("machines.desktop.sudoLabel")}
              </label>
              <Input
                id={passwordId}
                type="password"
                autoComplete="off"
                value={sudoPassword}
                disabled={working}
                onChange={(event) => setSudoPassword(event.target.value)}
              />
              <p className="text-[11px] leading-snug text-muted-foreground">
                {t("machines.desktop.sudoHint")}
              </p>
            </div>
          ) : null}

          {settingUp ? (
            <p role="status" className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <LoaderCircleIcon className="size-3.5 animate-spin" />
              {t("machines.desktop.installing")}
            </p>
          ) : null}
          {action.isError ? (
            <p role="alert" className="text-[11px] break-words text-destructive">
              {cleanIpcErrorMessage(
                settingsLoadErrorDetail(action.error, t("machines.actionFailed")),
              )}
            </p>
          ) : null}
        </DialogPanel>
        <DialogFooter className="border-t border-[color:var(--color-border)] px-6 py-4">
          {installed && !confirmRemove ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                className="servers-press mr-auto text-destructive"
                disabled={working}
                onClick={() => setConfirmRemove(true)}
              >
                {t("machines.desktop.remove")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="servers-press"
                disabled={working}
                onClick={() => action.mutate("stop")}
              >
                {busy === "stop" ? <LoaderCircleIcon className="animate-spin" /> : null}
                {t("machines.desktop.endSession")}
              </Button>
              <Button
                size="sm"
                className="servers-press min-w-24"
                disabled={working}
                onClick={() => action.mutate("open")}
              >
                {busy === "open" ? <LoaderCircleIcon className="animate-spin" /> : null}
                {t("machines.desktop.open")}
              </Button>
            </>
          ) : installed && confirmRemove ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="servers-press"
                disabled={working}
                onClick={() => setConfirmRemove(false)}
              >
                {t("machines.actions.cancel")}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                className="servers-press min-w-24"
                disabled={working || passwordMissing}
                onClick={() => action.mutate("remove")}
              >
                {busy === "remove" ? <LoaderCircleIcon className="animate-spin" /> : null}
                {t("machines.desktop.confirmRemove")}
              </Button>
            </>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                className="servers-press"
                disabled={working}
                onClick={onClose}
              >
                {t("machines.actions.close")}
              </Button>
              {data && !data.unsupportedReason ? (
                <Button
                  size="sm"
                  className="servers-press min-w-24"
                  disabled={working || settingUp || passwordMissing}
                  onClick={startSetup}
                >
                  {settingUp ? <LoaderCircleIcon className="animate-spin" /> : null}
                  {t("machines.desktop.install")}
                </Button>
              ) : null}
            </>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
