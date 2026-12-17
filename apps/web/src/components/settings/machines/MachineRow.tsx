// FILE: MachineRow.tsx
// Purpose: One machine in Settings › Machines: status, address, version, Switch to / Connect,
//          and a ⋯ menu (Rename, Update, Restart, Stop, View logs, Forget).
// Layer: Settings UI components (machines)

import type { DesktopMachine } from "@djl/contracts";
import { useTranslation } from "react-i18next";

import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "~/components/ui/menu";
import { CentralIcon } from "~/lib/central-icons";
import {
  EllipsisIcon,
  HammerIcon,
  LoaderCircleIcon,
  MonitorIcon,
  PencilIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  StopIcon,
  TerminalIcon,
} from "~/lib/icons";
import { cn } from "~/lib/utils";
import { machineStatusBusy, machineStatusTone } from "~/machines/machineModel";

import { ServerStatusDot } from "../servers/ServerStatusDot";

export type MachineAction =
  | "switch"
  | "connect"
  | "rename"
  | "update"
  | "restart"
  | "stop"
  | "logs"
  | "tools"
  | "control"
  | "forget";

export function LocalMachineRow({
  name,
  active,
  switching,
  disabled,
  onSwitch,
}: {
  name: string;
  active: boolean;
  switching: boolean;
  disabled: boolean;
  onSwitch: () => void;
}) {
  const { t } = useTranslation("settings");
  return (
    <div className="px-4 py-4 @md:px-5" data-slot="settings-row" data-machine-id="local">
      <div className="flex flex-col gap-3 @md:flex-row @md:items-center @md:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="mt-[7px] inline-flex">
            <ServerStatusDot tone="success" busy={false} label={t("machines.status.connected")} />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-[var(--color-text-foreground)]">
                {name}
              </span>
              {active ? (
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-normal">
                  {t("machines.current")}
                </Badge>
              ) : null}
            </div>
            <p className="text-[11px] text-muted-foreground">{t("machines.kind.local")}</p>
          </div>
        </div>
        {active ? null : (
          <Button
            size="sm"
            variant="outline"
            className="servers-press shrink-0"
            disabled={disabled}
            onClick={onSwitch}
          >
            {switching ? <LoaderCircleIcon className="animate-spin" /> : null}
            {t("machines.actions.switchTo")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function MachineRow({
  machine,
  address,
  active,
  pending,
  disabled,
  onAction,
}: {
  machine: DesktopMachine;
  address: string | null;
  active: boolean;
  pending: MachineAction | null;
  /** Another machine is switching, so this row waits. */
  disabled: boolean;
  onAction: (action: MachineAction) => void;
}) {
  const { t } = useTranslation("settings");
  const tone = machineStatusTone(machine.status);
  const statusLabel = t(`machines.status.${machine.status}`);
  const offline = machine.status === "offline" || machine.status === "error";
  const ssh = machine.kind === "ssh";
  const busy = pending !== null;

  return (
    <div
      className="px-4 py-4 @md:px-5"
      data-slot="settings-row"
      data-machine-id={machine.id}
      aria-busy={busy || undefined}
    >
      <div className="flex flex-col gap-3 @md:flex-row @md:items-center @md:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="mt-[7px] inline-flex">
            <ServerStatusDot
              tone={tone}
              busy={machineStatusBusy(machine.status) || busy}
              label={statusLabel}
            />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-[var(--color-text-foreground)]">
                {machine.name}
              </span>
              {active ? (
                <Badge variant="secondary" className="px-1.5 py-0 text-[10px] font-normal">
                  {t("machines.current")}
                </Badge>
              ) : null}
            </div>
            <p className="truncate text-[11px] text-muted-foreground">
              {t(`machines.kind.${machine.kind}`)}
              {address ? (
                <>
                  {" · "}
                  <span className="font-mono">{address}</span>
                </>
              ) : null}
            </p>
            <p className="text-[11px] text-muted-foreground">
              <span
                className={cn(
                  tone === "danger" && "text-destructive",
                  tone === "warning" && "text-warning",
                  tone === "success" && "text-success",
                )}
              >
                {statusLabel}
              </span>
              {machine.version ? ` · ${t("machines.version", { version: machine.version })}` : ""}
            </p>
            {machine.message && machine.status === "error" ? (
              <p className="font-mono text-[10px] break-words text-destructive/90">
                {machine.message}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex w-full shrink-0 items-center gap-2 @md:w-auto @md:justify-end">
          {!active && offline ? (
            <Button
              size="sm"
              variant="ghost"
              className="servers-press"
              disabled={busy || disabled}
              onClick={() => onAction("connect")}
            >
              {pending === "connect" ? <LoaderCircleIcon className="animate-spin" /> : null}
              {t("machines.actions.connect")}
            </Button>
          ) : null}
          {active ? null : (
            <Button
              size="sm"
              variant="outline"
              className="servers-press"
              disabled={busy || disabled}
              onClick={() => onAction("switch")}
            >
              {pending === "switch" ? <LoaderCircleIcon className="animate-spin" /> : null}
              {t("machines.actions.switchTo")}
            </Button>
          )}
          <Menu>
            <MenuTrigger
              render={
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label={t("machines.actions.more", { name: machine.name })}
                  disabled={busy}
                />
              }
            >
              <EllipsisIcon />
            </MenuTrigger>
            <MenuPopup align="end" className="min-w-52 p-1">
              <MenuItem
                onClick={() => onAction("rename")}
                className="gap-2.5 px-2.5 py-2 text-[13px]"
              >
                <PencilIcon className="size-4 text-muted-foreground" />
                {t("machines.actions.rename")}
              </MenuItem>
              {ssh ? (
                <>
                  <MenuItem
                    onClick={() => onAction("control")}
                    className="gap-2.5 px-2.5 py-2 text-[13px]"
                  >
                    <MonitorIcon className="size-4 text-muted-foreground" />
                    {t("machines.actions.control")}
                  </MenuItem>
                  <MenuSeparator className="my-1" />
                  <MenuItem
                    onClick={() => onAction("update")}
                    className="gap-2.5 px-2.5 py-2 text-[13px]"
                  >
                    <RefreshCwIcon className="size-4 text-muted-foreground" />
                    {t("machines.actions.update")}
                  </MenuItem>
                  <MenuItem
                    onClick={() => onAction("restart")}
                    className="gap-2.5 px-2.5 py-2 text-[13px]"
                  >
                    <RotateCcwIcon className="size-4 text-muted-foreground" />
                    {t("machines.actions.restart")}
                  </MenuItem>
                  <MenuItem
                    onClick={() => onAction("stop")}
                    className="gap-2.5 px-2.5 py-2 text-[13px]"
                  >
                    <StopIcon className="size-4 text-muted-foreground" />
                    {t("machines.actions.stop")}
                  </MenuItem>
                  <MenuItem
                    onClick={() => onAction("logs")}
                    className="gap-2.5 px-2.5 py-2 text-[13px]"
                  >
                    <TerminalIcon className="size-4 text-muted-foreground" />
                    {t("machines.actions.logs")}
                  </MenuItem>
                  <MenuItem
                    onClick={() => onAction("tools")}
                    className="gap-2.5 px-2.5 py-2 text-[13px]"
                  >
                    <HammerIcon className="size-4 text-muted-foreground" />
                    {t("machines.actions.tools")}
                  </MenuItem>
                </>
              ) : null}
              <MenuSeparator className="my-1" />
              <MenuItem
                onClick={() => onAction("forget")}
                className="gap-2.5 px-2.5 py-2 text-[13px] text-destructive"
              >
                <CentralIcon name="trash-can-simple" className="size-4" />
                {t("machines.actions.forget")}
              </MenuItem>
            </MenuPopup>
          </Menu>
        </div>
      </div>
    </div>
  );
}
