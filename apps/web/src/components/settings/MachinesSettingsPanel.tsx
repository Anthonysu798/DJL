// FILE: MachinesSettingsPanel.tsx
// Purpose: Settings › Machines: this computer plus remote DJL machines (installed over SSH or
//          added from an access link), switching between them, sharing the connected machine
//          with other desktops, and pairing a phone with a `djl serve` machine.
// Layer: Settings UI components
// Exports: MachinesSettingsPanel

import type { DesktopMachine, DesktopMachinesState } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { LoaderCircleIcon, PlusIcon } from "~/lib/icons";
import { LOCAL_MACHINE_ID, machineAddress, savedMachines } from "~/machines/machineModel";
import { requestMachineSwitch } from "~/machines/machineSwitch";
import {
  applyDesktopMachinesState,
  getDesktopMachinesBridge,
  useDesktopMachines,
  useMachineCapabilities,
} from "~/machines/useDesktopMachines";

import { useLocalMachineName } from "../MachineSwitcher";
import { toastManager } from "../ui/toast";
import { settingsLoadErrorDetail } from "./SettingsLoadError";
import { SettingsSection } from "./SettingsPanelPrimitives";
import { AddMachineDialog } from "./machines/AddMachineDialog";
import { MachinePhoneSection } from "./machines/MachinePhoneSection";
import { LocalMachineRow, type MachineAction, MachineRow } from "./machines/MachineRow";
import { MachineToolsDialog } from "./machines/MachineToolsDialog";
import { RemoteDesktopDialog } from "./machines/RemoteDesktopDialog";
import { ShareMachineSection } from "./machines/ShareMachineSection";

export const MACHINE_SSH_SERVERS_QUERY_KEY = ["machines", "ssh-servers"] as const;

type RowAction = Exclude<MachineAction, "rename" | "logs" | "tools" | "control" | "forget">;

function LogsDialog({ machine, onClose }: { machine: DesktopMachine | null; onClose: () => void }) {
  const { t } = useTranslation("settings");
  const bridge = getDesktopMachinesBridge();
  const logs = useQuery({
    queryKey: ["machines", "logs", machine?.id ?? null],
    queryFn: () => bridge!.logs(machine!.id),
    enabled: machine !== null && bridge !== null,
    retry: false,
    staleTime: 0,
  });
  return (
    <Dialog open={machine !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogPopup className="max-w-3xl gap-0 p-0">
        <DialogHeader className="gap-1 px-6 pt-5 pb-4 pr-12">
          <DialogTitle className="text-base">
            {t("machines.logs.title", { name: machine?.name ?? "" })}
          </DialogTitle>
        </DialogHeader>
        <DialogPanel className="max-h-[min(70vh,600px)] border-t border-[color:var(--color-border)] px-6 py-5">
          {logs.isPending ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <LoaderCircleIcon className="size-3.5 animate-spin" />
              {t("machines.logs.loading")}
            </p>
          ) : logs.isError ? (
            <p role="alert" className="text-xs text-destructive">
              {settingsLoadErrorDetail(logs.error, t("machines.logs.loadFailed"))}
            </p>
          ) : logs.data.trim().length === 0 ? (
            <p className="text-xs text-muted-foreground">{t("machines.logs.empty")}</p>
          ) : (
            <pre
              className="font-mono text-[11px] leading-relaxed break-words whitespace-pre-wrap text-[var(--color-text-foreground)]"
              data-testid="machine-logs"
            >
              {logs.data}
            </pre>
          )}
        </DialogPanel>
        <DialogFooter className="border-t border-[color:var(--color-border)] px-6 py-4">
          <Button
            size="sm"
            variant="outline"
            className="servers-press"
            disabled={logs.isFetching}
            onClick={() => void logs.refetch()}
          >
            {t("machines.actions.refresh")}
          </Button>
          <Button size="sm" className="servers-press" onClick={onClose}>
            {t("machines.actions.close")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

function RenameDialog({
  machine,
  saving,
  onClose,
  onSave,
}: {
  machine: DesktopMachine | null;
  saving: boolean;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const { t } = useTranslation("settings");
  const inputId = useId();
  const [name, setName] = useState("");
  useEffect(() => {
    if (machine) setName(machine.name);
  }, [machine]);
  const trimmed = name.trim();
  return (
    <Dialog open={machine !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogPopup className="max-w-md gap-0 p-0">
        <DialogHeader className="gap-1 px-6 pt-5 pb-4 pr-12">
          <DialogTitle className="text-base">{t("machines.rename.title")}</DialogTitle>
        </DialogHeader>
        <DialogPanel className="border-t border-[color:var(--color-border)] px-6 py-5">
          <form
            className="space-y-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              if (trimmed) onSave(trimmed);
            }}
          >
            <label
              htmlFor={inputId}
              className="block text-[13px] font-medium text-[var(--color-text-foreground)]"
            >
              {t("machines.rename.label")}
            </label>
            <Input
              id={inputId}
              value={name}
              maxLength={64}
              autoFocus
              onChange={(event) => setName(event.target.value)}
            />
          </form>
        </DialogPanel>
        <DialogFooter className="border-t border-[color:var(--color-border)] px-6 py-4">
          <Button size="sm" variant="outline" className="servers-press" onClick={onClose}>
            {t("machines.actions.cancel")}
          </Button>
          <Button
            size="sm"
            className="servers-press min-w-20"
            disabled={saving || !trimmed || trimmed === machine?.name}
            onClick={() => onSave(trimmed)}
          >
            {saving ? <LoaderCircleIcon className="animate-spin" /> : null}
            {t("machines.actions.save")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export function MachinesSettingsPanel({ openAdd = false }: { openAdd?: boolean }) {
  const { t } = useTranslation("settings");
  const navigate = useNavigate();
  const bridge = getDesktopMachinesBridge();
  const state = useDesktopMachines();
  const capabilities = useMachineCapabilities();
  const localName = useLocalMachineName();
  const [addOpen, setAddOpen] = useState(false);
  const [pendingById, setPendingById] = useState<Record<string, RowAction | undefined>>({});
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<DesktopMachine | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [forgetTarget, setForgetTarget] = useState<DesktopMachine | null>(null);
  const [forgetting, setForgetting] = useState(false);
  const [logsTarget, setLogsTarget] = useState<DesktopMachine | null>(null);
  const [toolsTarget, setToolsTarget] = useState<DesktopMachine | null>(null);
  const [controlTarget, setControlTarget] = useState<DesktopMachine | null>(null);

  const sshServers = useQuery({
    queryKey: MACHINE_SSH_SERVERS_QUERY_KEY,
    queryFn: () => bridge!.listSshServers(),
    enabled: bridge !== null,
    staleTime: 15_000,
  });

  // "Add machine…" in the sidebar switcher lands here with the dialog open.
  useEffect(() => {
    if (openAdd && bridge) setAddOpen(true);
  }, [openAdd, bridge]);

  const machines = savedMachines(state);
  const activeId = state?.activeId ?? LOCAL_MACHINE_ID;
  const servers = sshServers.data ?? [];
  // Null on this computer, so the share section reads "Share this computer".
  const activeName =
    activeId === LOCAL_MACHINE_ID
      ? null
      : (machines.find((machine) => machine.id === activeId)?.name ??
        capabilities?.machineName ??
        null);

  const fail = (error: unknown) =>
    toastManager.add({
      type: "error",
      title: t("machines.actionFailed"),
      description: settingsLoadErrorDetail(error, t("machines.actionFailed")),
    });

  const switchTo = async (id: string) => {
    if (!bridge) return;
    setSwitchingId(id);
    try {
      // The window moves onto the machine in place; the pending state lasts until it has (the
      // page remounts then).
      await requestMachineSwitch(
        id,
        async (target) => {
          const next = await bridge.switchTo(target);
          applyDesktopMachinesState(next);
          return next;
        },
        // The machine did not answer, so the window stays put; its row says why.
        (next) => next.machines.find((machine) => machine.id === id)?.message ?? "",
      );
    } catch (error) {
      setSwitchingId(null);
      throw error;
    }
  };

  const runRowAction = async (machine: DesktopMachine, action: RowAction) => {
    if (!bridge) return;
    if (action === "switch") {
      try {
        await switchTo(machine.id);
      } catch (error) {
        toastManager.add({
          type: "error",
          title: t("machines.switchFailed", { name: machine.name }),
          description: settingsLoadErrorDetail(error, t("machines.actionFailed")),
        });
      }
      return;
    }
    setPendingById((current) => ({ ...current, [machine.id]: action }));
    try {
      const run: Record<
        Exclude<RowAction, "switch">,
        (id: string) => Promise<DesktopMachinesState>
      > = {
        connect: (id) => bridge.connect(id),
        update: (id) => bridge.update(id),
        restart: (id) => bridge.restart(id),
        stop: (id) => bridge.stop(id),
      };
      applyDesktopMachinesState(await run[action](machine.id));
      if (action !== "connect") {
        toastManager.add({
          type: "success",
          title: t(`machines.toasts.${action}`, { name: machine.name }),
        });
      }
    } catch (error) {
      fail(error);
    } finally {
      setPendingById((current) => ({ ...current, [machine.id]: undefined }));
    }
  };

  const onAction = (machine: DesktopMachine, action: MachineAction) => {
    if (action === "rename") setRenameTarget(machine);
    else if (action === "forget") setForgetTarget(machine);
    else if (action === "logs") setLogsTarget(machine);
    else if (action === "tools") setToolsTarget(machine);
    else if (action === "control") setControlTarget(machine);
    else void runRowAction(machine, action);
  };

  const rename = async (name: string) => {
    if (!bridge || !renameTarget) return;
    setRenaming(true);
    try {
      applyDesktopMachinesState(await bridge.rename({ id: renameTarget.id, name }));
      toastManager.add({ type: "success", title: t("machines.toasts.renamed", { name }) });
      setRenameTarget(null);
    } catch (error) {
      fail(error);
    } finally {
      setRenaming(false);
    }
  };

  const forget = async () => {
    if (!bridge || !forgetTarget) return;
    setForgetting(true);
    try {
      applyDesktopMachinesState(await bridge.remove(forgetTarget.id));
      toastManager.add({
        type: "success",
        title: t("machines.toasts.forgotten", { name: forgetTarget.name }),
      });
      setForgetTarget(null);
    } catch (error) {
      fail(error);
    } finally {
      setForgetting(false);
    }
  };

  const openSection = (section: "servers" | "remote") => {
    setAddOpen(false);
    void navigate({ to: "/settings", search: { section } });
  };

  return (
    <div className="space-y-10">
      {bridge ? (
        <SettingsSection title={t("machines.title")}>
          <div className="flex flex-col gap-2.5 px-4 py-3 @md:flex-row @md:items-center @md:justify-between @md:px-5">
            <p className="text-xs text-muted-foreground">{t("machines.listHint")}</p>
            <Button size="sm" className="servers-press shrink-0" onClick={() => setAddOpen(true)}>
              <PlusIcon />
              {t("machines.actions.add")}
            </Button>
          </div>
          <LocalMachineRow
            name={localName}
            active={activeId === LOCAL_MACHINE_ID}
            switching={switchingId === LOCAL_MACHINE_ID}
            disabled={switchingId !== null}
            onSwitch={() =>
              void switchTo(LOCAL_MACHINE_ID).catch((error: unknown) =>
                toastManager.add({
                  type: "error",
                  title: t("machines.switchFailed", { name: localName }),
                  description: settingsLoadErrorDetail(error, t("machines.actionFailed")),
                }),
              )
            }
          />
          {machines.length === 0 ? (
            <div className="px-4 py-4 @md:px-5">
              <p className="text-[13px] font-medium text-[var(--color-text-foreground)]">
                {t("machines.empty.title")}
              </p>
              <p className="mt-0.5 max-w-[60ch] text-xs leading-relaxed text-muted-foreground">
                {t("machines.empty.body")}
              </p>
            </div>
          ) : (
            machines.map((machine) => (
              <MachineRow
                key={machine.id}
                machine={machine}
                address={machineAddress(machine, servers)}
                active={machine.id === activeId}
                pending={switchingId === machine.id ? "switch" : (pendingById[machine.id] ?? null)}
                disabled={switchingId !== null}
                onAction={(action) => onAction(machine, action)}
              />
            ))
          )}
        </SettingsSection>
      ) : null}

      <ShareMachineSection machineName={activeName} />

      <MachinePhoneSection
        phoneGateway={capabilities?.phoneGateway === true}
        onOpenRemote={() => openSection("remote")}
      />

      {bridge ? (
        <AddMachineDialog
          open={addOpen}
          knownMachineIds={machines.map((machine) => machine.id)}
          sshServers={servers}
          sshServersLoading={sshServers.isPending}
          machinesState={state ?? null}
          onClose={() => setAddOpen(false)}
          onOpenServers={() => openSection("servers")}
          addSsh={(input) => bridge.addSsh(input)}
          addLink={(input) => bridge.addLink(input)}
          onAdded={applyDesktopMachinesState}
          switchTo={switchTo}
        />
      ) : null}

      <RenameDialog
        machine={renameTarget}
        saving={renaming}
        onClose={() => setRenameTarget(null)}
        onSave={(name) => void rename(name)}
      />

      <LogsDialog machine={logsTarget} onClose={() => setLogsTarget(null)} />
      <MachineToolsDialog machine={toolsTarget} onClose={() => setToolsTarget(null)} />
      <RemoteDesktopDialog machine={controlTarget} onClose={() => setControlTarget(null)} />

      <AlertDialog
        open={forgetTarget !== null}
        onOpenChange={(open) => (!open ? setForgetTarget(null) : undefined)}
      >
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("machines.forget.title", { name: forgetTarget?.name ?? "" })}
            </AlertDialogTitle>
            <AlertDialogDescription>{t("machines.forget.body")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" size="sm" />}>
              {t("machines.actions.cancel")}
            </AlertDialogClose>
            <Button
              variant="destructive"
              size="sm"
              className="servers-press"
              disabled={forgetting}
              onClick={() => void forget()}
            >
              {t("machines.actions.forget")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </div>
  );
}
