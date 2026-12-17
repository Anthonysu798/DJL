// FILE: MachineJobNotifications.tsx
// Purpose: Tells the user how a server setup ended when it ran on while DJL was closed (or its
//          dialog stopped waiting): a toast while it still runs, then its result with the next
//          step. Setups started and finished in one session report through their own dialog.
// Layer: App-wide notification surface

import type { MachineSshJob } from "@djl/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";

import { savedMachines } from "~/machines/machineModel";
import { markMachineSetupLanding } from "~/machines/machineSetupLanding";
import { getDesktopMachinesBridge, useDesktopMachines } from "~/machines/useDesktopMachines";
import { unattendedJobs, useMachineJobs } from "~/machines/useMachineJobs";

import { toastManager } from "./ui/toast";

type ToastId = ReturnType<typeof toastManager.add>;

export function MachineJobNotifications() {
  const { t } = useTranslation("settings");
  const bridge = getDesktopMachinesBridge();
  const queryClient = useQueryClient();
  const jobs = useMachineJobs();
  const state = useDesktopMachines();
  const toasts = useRef(new Map<string, ToastId>());
  const reported = useRef(new Set<string>());
  const machinesRef = useRef(state);
  machinesRef.current = state;

  useEffect(() => {
    if (!bridge) return;
    const machineFor = (job: MachineSshJob) =>
      savedMachines(machinesRef.current).find((machine) => machine.serverId === job.serverId) ??
      null;
    const failed = (error: unknown) =>
      toastManager.add({
        type: "error",
        title: t("machines.actionFailed"),
        description: error instanceof Error ? error.message : String(error),
      });

    for (const job of unattendedJobs(jobs)) {
      if (reported.current.has(job.id)) continue;
      const name = job.serverName;
      const existing = toasts.current.get(job.id);
      if (job.state === "running") {
        if (existing) continue;
        const title =
          job.kind === "install"
            ? t("machines.jobs.stillInstall", { name })
            : job.kind === "tools"
              ? t("machines.jobs.stillTools", { name })
              : t("machines.jobs.stillDesktop", { name });
        toasts.current.set(
          job.id,
          toastManager.add({
            type: "loading",
            title,
            description: t("machines.jobs.stillBody"),
            timeout: 0,
          }),
        );
        continue;
      }

      reported.current.add(job.id);
      toasts.current.delete(job.id);
      const machine = machineFor(job);
      const show = (toast: Parameters<typeof toastManager.add>[0]) => {
        if (existing) {
          toastManager.update(existing, toast);
          return existing;
        }
        return toastManager.add(toast);
      };
      if (job.state === "failed") {
        show({
          type: "error",
          title:
            job.kind === "install"
              ? t("machines.add.installFailedToast", { name })
              : job.kind === "tools"
                ? t("machines.jobs.toolsFailed", { name })
                : t("machines.desktop.setupFailedToast", { name }),
          description: job.message ?? t("machines.actionFailed"),
          timeout: 0,
        });
      } else if (job.kind === "desktop") {
        const toastId: ToastId = show({
          type: "success",
          title: t("machines.desktop.setupDoneToast", { name }),
          description: t("machines.desktop.setupDoneToastBody"),
          timeout: 15_000,
          ...(machine
            ? {
                actionProps: {
                  children: t("machines.desktop.open"),
                  onClick: () => {
                    toastManager.close(toastId);
                    bridge
                      .openDesktop({
                        id: machine.id,
                        title: t("machines.desktop.windowTitle", { name: machine.name }),
                      })
                      .catch(failed);
                  },
                },
              }
            : {}),
        });
      } else if (job.kind === "install") {
        const toastId: ToastId = show({
          type: "success",
          title: t("machines.add.installDoneToast", { name: machine?.name ?? name }),
          description: t("machines.add.addedBody"),
          timeout: 15_000,
          ...(machine
            ? {
                actionProps: {
                  children: t("machines.actions.switchAndSignIn"),
                  onClick: () => {
                    toastManager.close(toastId);
                    markMachineSetupLanding(machine.id);
                    bridge.switchTo(machine.id).catch(failed);
                  },
                },
              }
            : {}),
        });
      } else {
        show({
          type: "success",
          title: t("machines.jobs.toolsDone", { name }),
          timeout: 15_000,
        });
      }
      void queryClient.invalidateQueries({ queryKey: ["machines"] });
      void bridge.ackJob(job.id).catch(() => undefined);
    }
  }, [bridge, jobs, queryClient, t]);

  return null;
}
