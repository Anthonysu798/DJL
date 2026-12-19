// FILE: MachineSwitcher.tsx
// Purpose: Sidebar header control that shows which DJL machine the window is on (this computer
//          or a remote machine) and switches between them. Desktop only: it renders nothing
//          when the Electron bridge has no `machines` API.
// Layer: UI component

import type { DesktopMachine } from "@djl/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { CentralIcon } from "~/lib/central-icons";
import { CheckIcon, ChevronDownIcon, LoaderCircleIcon, PlusIcon, SettingsIcon } from "~/lib/icons";
import { cn, isMacPlatform } from "~/lib/utils";
import {
  activeRemoteMachine,
  LOCAL_MACHINE_ID,
  machineStatusBusy,
  machineStatusTone,
  savedMachines,
} from "~/machines/machineModel";
import {
  applyDesktopMachinesState,
  getDesktopMachinesBridge,
  useDesktopMachines,
} from "~/machines/useDesktopMachines";
import {
  machineSwitchBusy,
  requestMachineSwitch,
  useMachineSwitchState,
} from "~/machines/machineSwitch";
import { SETTINGS_TARGETS } from "~/settingsNavigation";

import { ServerStatusDot } from "./settings/servers/ServerStatusDot";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "./ui/menu";
import { toastManager } from "./ui/toast";
import "./machine-switcher.css";

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** "This Mac" on macOS, "This computer" elsewhere. */
export function useLocalMachineName(): string {
  const { t } = useTranslation("settings");
  const mac = typeof navigator !== "undefined" && isMacPlatform(navigator.platform);
  return mac ? t("machines.thisMac") : t("machines.thisComputer");
}

/**
 * `header`: a small icon chip beside the DJL mark, shown while the window is on this computer.
 * `banner`: a full-width row under the header, shown while the window is on a remote machine,
 * so it is always plain which machine the chats and agents belong to.
 */
export function MachineSwitcher({ placement = "header" }: { placement?: "header" | "banner" }) {
  const { t } = useTranslation("settings");
  const navigate = useNavigate();
  const bridge = getDesktopMachinesBridge();
  const state = useDesktopMachines();
  const localName = useLocalMachineName();
  const [connectingId, setConnectingId] = useState<string | null>(null);
  // Shared by both placements and every switch control: the window swaps onto the new machine
  // in place, and the control moves from header to banner (or back) when main changes machine.
  const switchState = useMachineSwitchState();
  const busy = machineSwitchBusy(switchState);

  if (!bridge) return null;

  const active = activeRemoteMachine(state);
  if ((placement === "banner") !== Boolean(active)) return null;
  const activeId = state?.activeId ?? LOCAL_MACHINE_ID;
  const machines = savedMachines(state);
  const activeName = active?.name ?? localName;
  const targetId = switchState.requestedId ?? (switchState.switching ? activeId : null);
  const pendingName =
    targetId === null
      ? null
      : targetId === LOCAL_MACHINE_ID
        ? localName
        : (machines.find((machine) => machine.id === targetId)?.name ?? null);

  const switchTo = async (id: string, name: string) => {
    if (id === activeId || busy) return;
    try {
      // Main moves every DJL window onto the machine; the busy state lasts until it has.
      await requestMachineSwitch(
        id,
        async (target) => {
          const next = await bridge.switchTo(target);
          applyDesktopMachinesState(next);
          return next;
        },
        // The machine did not answer, so the window stays put; its status says why.
        (next) => next.machines.find((machine) => machine.id === id)?.message ?? "",
      );
    } catch (error) {
      toastManager.add({
        type: "error",
        title: t("machines.switchFailed", { name }),
        description: errorText(error),
      });
    }
  };

  const connect = async (machine: DesktopMachine) => {
    setConnectingId(machine.id);
    try {
      applyDesktopMachinesState(await bridge.connect(machine.id));
    } catch (error) {
      toastManager.add({
        type: "error",
        title: t("machines.actionFailed"),
        description: errorText(error),
      });
    } finally {
      setConnectingId(null);
    }
  };

  const openSettings = (target?: string) => {
    void navigate({
      to: "/settings",
      search: target ? { section: "machines", target } : { section: "machines" },
    });
  };

  return (
    <Menu>
      <MenuTrigger
        className="machine-switcher-trigger"
        aria-label={t("machines.switcher.label", { name: activeName })}
        title={pendingName ? t("machines.switching", { name: pendingName }) : activeName}
        data-placement={placement}
        data-pending={busy ? "true" : undefined}
      >
        {busy ? (
          <LoaderCircleIcon className="machine-switcher-glyph animate-spin" aria-hidden="true" />
        ) : (
          <CentralIcon
            name={active ? "server" : "macbook"}
            className="machine-switcher-glyph"
            aria-hidden="true"
          />
        )}
        {placement === "banner" || pendingName ? (
          <span className="machine-switcher-name">
            {pendingName ? t("machines.switching", { name: pendingName }) : activeName}
          </span>
        ) : null}
        {active && !busy ? (
          <span className="machine-switcher-status">
            <ServerStatusDot
              tone={machineStatusTone(active.status)}
              busy={machineStatusBusy(active.status)}
              label={t(`machines.status.${active.status}`)}
            />
            {t(`machines.status.${active.status}`)}
          </span>
        ) : null}
        <ChevronDownIcon className="machine-switcher-chevron" aria-hidden="true" />
      </MenuTrigger>
      <MenuPopup
        surface="composer"
        align="start"
        sideOffset={8}
        className="machine-switcher-menu"
        aria-label={t("machines.switcher.menuLabel")}
      >
        <MenuItem
          className="machine-switcher-option"
          aria-current={activeId === LOCAL_MACHINE_ID ? "true" : undefined}
          onClick={() => void switchTo(LOCAL_MACHINE_ID, localName)}
        >
          <CentralIcon name="macbook" className="machine-switcher-option-glyph" />
          <span className="machine-switcher-option-copy">
            <span className="machine-switcher-option-title">{localName}</span>
            <span className="machine-switcher-option-status">{t("machines.kind.local")}</span>
          </span>
          {activeId === LOCAL_MACHINE_ID ? (
            <CheckIcon className="machine-switcher-check" aria-hidden="true" />
          ) : null}
        </MenuItem>
        {machines.map((machine) => {
          const isActive = machine.id === activeId;
          const offline = machine.status === "offline" || machine.status === "error";
          return (
            <MenuItem
              key={machine.id}
              className="machine-switcher-option"
              aria-current={isActive ? "true" : undefined}
              onClick={() => void switchTo(machine.id, machine.name)}
            >
              <CentralIcon name="server" className="machine-switcher-option-glyph" />
              <span className="machine-switcher-option-copy">
                <span className="machine-switcher-option-title">{machine.name}</span>
                <span className="machine-switcher-option-status">
                  <ServerStatusDot
                    tone={machineStatusTone(machine.status)}
                    busy={machineStatusBusy(machine.status) || connectingId === machine.id}
                    label={t(`machines.status.${machine.status}`)}
                  />
                  {t(`machines.status.${machine.status}`)}
                </span>
              </span>
              {isActive ? (
                <CheckIcon className="machine-switcher-check" aria-hidden="true" />
              ) : offline ? (
                <button
                  type="button"
                  className="machine-switcher-connect"
                  disabled={connectingId === machine.id}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    void connect(machine);
                  }}
                >
                  {t("machines.actions.connect")}
                </button>
              ) : null}
            </MenuItem>
          );
        })}
        <MenuSeparator className="my-1" />
        <MenuItem
          className={cn("machine-switcher-option", "machine-switcher-footer")}
          onClick={() => openSettings(SETTINGS_TARGETS.addMachine)}
        >
          <PlusIcon className="machine-switcher-option-glyph" />
          <span className="machine-switcher-option-title">{t("machines.switcher.add")}</span>
        </MenuItem>
        <MenuItem
          className={cn("machine-switcher-option", "machine-switcher-footer")}
          onClick={() => openSettings()}
        >
          <SettingsIcon className="machine-switcher-option-glyph" />
          <span className="machine-switcher-option-title">{t("machines.switcher.manage")}</span>
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
