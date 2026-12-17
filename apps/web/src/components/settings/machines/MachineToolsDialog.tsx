// FILE: MachineToolsDialog.tsx
// Purpose: Settings › Machines › Agent tools: shows Node.js, npm, git, Claude Code and Codex on an
//          SSH machine and installs the missing ones in one click (no sudo; git needs it).
// Layer: Settings UI components (machines)

import type { DesktopMachine, MachineSshToolId, MachineSshToolsResult } from "@djl/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { CircleCheckIcon, LoaderCircleIcon } from "~/lib/icons";
import { getDesktopMachinesBridge } from "~/machines/useDesktopMachines";

import { settingsLoadErrorDetail } from "../SettingsLoadError";
import { cleanIpcErrorMessage } from "./addMachineProgress";

const TOOL_ROWS: ReadonlyArray<{
  id: MachineSshToolId;
  label: string;
  versionOf: keyof MachineSshToolsResult;
}> = [
  { id: "node", label: "Node.js", versionOf: "node" },
  { id: "git", label: "git", versionOf: "git" },
  { id: "claude", label: "Claude Code", versionOf: "claude" },
  { id: "codex", label: "Codex", versionOf: "codex" },
];

/** The tools a fresh install should offer: everything missing, git only when it can install. */
export function missingTools(report: MachineSshToolsResult): MachineSshToolId[] {
  return TOOL_ROWS.filter((row) => report[row.versionOf] === null)
    .map((row) => row.id)
    .filter((id) => id !== "git" || report.sudo === "root" || report.sudo === "nopasswd");
}

export function MachineToolsDialog({
  machine,
  onClose,
}: {
  machine: DesktopMachine | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("settings");
  const bridge = getDesktopMachinesBridge();
  const queryClient = useQueryClient();
  const queryKey = ["machines", "tools", machine?.id ?? null] as const;
  const report = useQuery({
    queryKey,
    queryFn: () => bridge!.tools(machine!.id),
    enabled: machine !== null && bridge !== null,
    retry: false,
    staleTime: 0,
  });
  const [chosen, setChosen] = useState<ReadonlySet<MachineSshToolId>>(new Set());
  useEffect(() => {
    if (report.data) setChosen(new Set(missingTools(report.data)));
  }, [report.data]);

  const install = useMutation({
    mutationFn: (tools: MachineSshToolId[]) => bridge!.installTools({ id: machine!.id, tools }),
    onSuccess: (next) => queryClient.setQueryData(queryKey, next),
  });
  useEffect(() => {
    if (machine === null) install.reset();
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- reset only when the dialog closes
  }, [machine]);

  const data = install.data ?? report.data;
  const gitNeedsSudo = data
    ? data.git === null && data.sudo !== "root" && data.sudo !== "nopasswd"
    : false;
  const busy = install.isPending;

  return (
    <Dialog
      open={machine !== null}
      onOpenChange={(open) => (!open && !busy ? onClose() : undefined)}
    >
      <DialogPopup className="max-w-md gap-0 p-0">
        <DialogHeader className="gap-1 px-6 pt-5 pb-4 pr-12">
          <DialogTitle className="text-base">
            {t("machines.tools.title", { name: machine?.name ?? "" })}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t("machines.tools.description")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="border-t border-[color:var(--color-border)] px-6 py-5">
          {report.isPending ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <LoaderCircleIcon className="size-3.5 animate-spin" />
              {t("machines.tools.checking")}
            </p>
          ) : report.isError ? (
            <p role="alert" className="text-xs text-destructive">
              {cleanIpcErrorMessage(
                settingsLoadErrorDetail(report.error, t("machines.actionFailed")),
              )}
            </p>
          ) : data ? (
            <div className="space-y-4">
              <ul className="space-y-1" data-testid="machine-tools">
                {TOOL_ROWS.map((row) => {
                  const version = data[row.versionOf] as string | null;
                  const disabled = busy || (row.id === "git" && gitNeedsSudo);
                  return (
                    <li key={row.id} className="flex items-center gap-3 py-1.5 text-[13px]">
                      {version ? (
                        <CircleCheckIcon className="size-4 shrink-0 text-success" />
                      ) : (
                        <Checkbox
                          aria-label={row.label}
                          checked={chosen.has(row.id)}
                          disabled={disabled}
                          onCheckedChange={(checked) =>
                            setChosen((current) => {
                              const next = new Set(current);
                              if (checked) next.add(row.id);
                              else next.delete(row.id);
                              return next;
                            })
                          }
                        />
                      )}
                      <span className="flex-1 text-[var(--color-text-foreground)]">
                        {row.label}
                      </span>
                      <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                        {version ?? t("machines.tools.missing")}
                      </span>
                    </li>
                  );
                })}
              </ul>
              {gitNeedsSudo ? (
                <p className="text-[11px] leading-snug text-muted-foreground">
                  {t("machines.tools.gitNeedsSudo")}
                </p>
              ) : null}
              {busy ? (
                <p
                  role="status"
                  className="flex items-center gap-2 text-[11px] text-muted-foreground"
                >
                  <LoaderCircleIcon className="size-3.5 animate-spin" />
                  {t("machines.tools.installing")}
                </p>
              ) : null}
              {install.isError ? (
                <p role="alert" className="text-[11px] break-words text-destructive">
                  {cleanIpcErrorMessage(
                    settingsLoadErrorDetail(install.error, t("machines.actionFailed")),
                  )}
                </p>
              ) : null}
            </div>
          ) : null}
        </DialogPanel>
        <DialogFooter className="border-t border-[color:var(--color-border)] px-6 py-4">
          <Button
            size="sm"
            variant="outline"
            className="servers-press"
            disabled={busy}
            onClick={onClose}
          >
            {t("machines.actions.close")}
          </Button>
          <Button
            size="sm"
            className="servers-press min-w-24"
            disabled={busy || chosen.size === 0 || !data}
            onClick={() => install.mutate([...chosen])}
          >
            {busy ? <LoaderCircleIcon className="animate-spin" /> : null}
            {t("machines.tools.install")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
