// FILE: AddMachineDialog.tsx
// Purpose: Add a remote DJL machine, Orca-style: install DJL on a saved SSH server, or paste a
//          `djl://machine?…` access link from a machine already running `djl serve`. After it
//          is added, offers to switch the window to it.
// Layer: Settings UI components (machines)

import {
  decodeMachineAccessLink,
  type DesktopMachineSshServer,
  type DesktopMachinesState,
} from "@djl/contracts";
import { type ReactNode, useEffect, useId, useState } from "react";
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
import { Textarea } from "~/components/ui/textarea";
import { toastManager } from "~/components/ui/toast";
import { CircleCheckIcon, LoaderCircleIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { startMachineTask, useMachineTaskStartedAt } from "~/machines/machineBackgroundTasks";
import { runningJobFor, useMachineJobs } from "~/machines/useMachineJobs";
import { savedMachines } from "~/machines/machineModel";
import { markMachineSetupLanding } from "~/machines/machineSetupLanding";

import { SegmentedControl } from "../servers/SegmentedControl";
import {
  cleanIpcErrorMessage,
  INSTALL_STEPS,
  type InstallStep,
  installStepFor,
} from "./addMachineProgress";

export type AddMachineMethod = "ssh" | "link";

/** Background task key for installing DJL on a saved SSH server. */
export function sshInstallTaskKey(serverId: string): string {
  return `ssh-install:${serverId}`;
}

/** The machine an add created, or the existing one for a re-add of the same SSH server. */
function addedMachine(
  next: DesktopMachinesState,
  known: ReadonlySet<string>,
  serverId: string | null,
) {
  const machines = savedMachines(next);
  return (
    machines.find((machine) => !known.has(machine.id)) ??
    (serverId ? machines.find((machine) => machine.serverId === serverId) : undefined) ??
    null
  );
}

function InstallProgress({ step, startedAt }: { step: InstallStep; startedAt: number }) {
  const { t } = useTranslation("settings");
  const [now, setNow] = useState(() => Date.now());
  const [stepStartedAt, setStepStartedAt] = useState(startedAt);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => setStepStartedAt(Date.now()), [step]);
  const current = INSTALL_STEPS.indexOf(step);
  const labels: Record<InstallStep, string> = {
    check: t("machines.add.stepCheck"),
    install: t("machines.add.stepInstall"),
    start: t("machines.add.stepStart"),
  };
  return (
    <ol role="status" aria-live="polite" className="space-y-2">
      {INSTALL_STEPS.map((item, index) => {
        const state = index < current ? "done" : index === current ? "active" : "todo";
        return (
          <li key={item} className="flex items-start gap-2.5 text-[12px]">
            {state === "done" ? (
              <CircleCheckIcon className="mt-px size-4 shrink-0 text-success" />
            ) : state === "active" ? (
              <LoaderCircleIcon className="mt-px size-4 shrink-0 animate-spin text-muted-foreground" />
            ) : (
              <span
                aria-hidden="true"
                className="mt-px inline-flex size-4 shrink-0 items-center justify-center"
              >
                <span className="size-3 rounded-full border border-[color:var(--color-border)]" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span
                className={cn(
                  "block",
                  state === "todo"
                    ? "text-muted-foreground"
                    : "text-[var(--color-text-foreground)]",
                )}
              >
                {labels[item]}
              </span>
              {state === "active" && item === "install" ? (
                <span className="block text-[11px] leading-snug text-muted-foreground">
                  {t("machines.add.stepInstallHint")}
                </span>
              ) : null}
            </span>
            {state === "active" ? (
              <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                {t("machines.add.elapsed", {
                  seconds: Math.max(0, Math.round((now - stepStartedAt) / 1000)),
                })}
              </span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

type Phase =
  | { kind: "form" }
  | { kind: "working"; startedAt: number }
  | { kind: "done"; id: string; name: string }
  | { kind: "switching"; id: string; name: string };

function ServerChoice({
  server,
  selected,
  onSelect,
}: {
  server: DesktopMachineSshServer;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className="servers-press flex w-full items-start gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-[var(--color-background-elevated-secondary)]"
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 inline-flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
          selected ? "border-[var(--color-text-foreground)]" : "border-[color:var(--color-border)]",
        )}
      >
        <span
          className={cn(
            "size-2 rounded-full bg-[var(--color-text-foreground)] transition-transform duration-150",
            selected ? "scale-100" : "scale-0",
          )}
        />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[13px] text-[var(--color-text-foreground)]">
          {server.name}
        </span>
        <span className="block truncate font-mono text-[11px] text-muted-foreground">
          {server.username}@{server.host}
        </span>
      </span>
    </button>
  );
}

function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="block text-[13px] font-medium text-[var(--color-text-foreground)]"
      >
        {label}
      </label>
      {hint ? <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p> : null}
      {children}
    </div>
  );
}

export interface AddMachineDialogProps {
  open: boolean;
  /** Ids of the machines saved before this add, to find the new one in the returned state. */
  knownMachineIds: ReadonlyArray<string>;
  sshServers: ReadonlyArray<DesktopMachineSshServer>;
  sshServersLoading: boolean;
  /** Live machines state, to show which install step is running. */
  machinesState: DesktopMachinesState | null;
  onClose: () => void;
  onOpenServers: () => void;
  addSsh: (input: { serverId: string; name?: string }) => Promise<DesktopMachinesState>;
  addLink: (input: { link: string; name?: string }) => Promise<DesktopMachinesState>;
  /** Called with the state an add returned, before the "switch now" step. */
  onAdded: (state: DesktopMachinesState) => void;
  switchTo: (id: string) => Promise<void>;
}

export function AddMachineDialog({
  open,
  knownMachineIds,
  sshServers,
  sshServersLoading,
  machinesState,
  onClose,
  onOpenServers,
  addSsh,
  addLink,
  onAdded,
  switchTo,
}: AddMachineDialogProps) {
  const { t } = useTranslation("settings");
  const idPrefix = useId();
  const [method, setMethod] = useState<AddMachineMethod>("ssh");
  const [serverId, setServerId] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [name, setName] = useState("");
  const [phase, setPhase] = useState<Phase>({ kind: "form" });
  const [error, setError] = useState<string | null>(null);

  // Every open starts from a clean form.
  useEffect(() => {
    if (!open) return;
    setMethod("ssh");
    setServerId(null);
    setLink("");
    setName("");
    setPhase({ kind: "form" });
    setError(null);
  }, [open]);

  // Preselect the only server so a one-server setup is one click.
  useEffect(() => {
    if (serverId === null && sshServers.length === 1) setServerId(sshServers[0]!.id);
  }, [serverId, sshServers]);

  const working = phase.kind === "working" || phase.kind === "switching";
  const selectedServer = sshServers.find((server) => server.id === serverId) ?? null;
  // Started from this dialog, or still running from before DJL was last closed.
  const jobs = useMachineJobs();
  const taskStartedAt = useMachineTaskStartedAt(
    method === "ssh" && selectedServer ? sshInstallTaskKey(selectedServer.id) : null,
  );
  const installStartedAt =
    taskStartedAt ??
    (method === "ssh"
      ? (runningJobFor(jobs, selectedServer?.id ?? null, "install")?.startedAt ?? null)
      : null);
  const trimmedName = name.trim();

  // An install takes minutes, so it runs in the background: the dialog closes and a toast
  // reports the result, with the switch as its action.
  const startSshInstall = (server: DesktopMachineSshServer) => {
    const known = new Set(knownMachineIds);
    const task = startMachineTask(sshInstallTaskKey(server.id), () =>
      addSsh({ serverId: server.id, ...(trimmedName ? { name: trimmedName } : {}) }),
    );
    if (!task) return;
    const toastId = toastManager.add({
      type: "loading",
      title: t("machines.add.installStartedToast", { name: server.name }),
      description: t("machines.add.installStartedToastBody"),
      timeout: 0,
    });
    onClose();
    task.then(
      (next) => {
        onAdded(next);
        const added = addedMachine(next, known, server.id);
        const machineName = added?.name ?? server.name;
        toastManager.update(toastId, {
          type: "success",
          title: t("machines.add.installDoneToast", { name: machineName }),
          description: t("machines.add.addedBody"),
          timeout: 15_000,
          ...(added
            ? {
                actionProps: {
                  children: t("machines.actions.switchAndSignIn"),
                  onClick: () => {
                    toastManager.close(toastId);
                    // The reloaded window opens the machine's AI accounts.
                    markMachineSetupLanding(added.id);
                    switchTo(added.id).catch((cause: unknown) =>
                      toastManager.add({
                        type: "error",
                        title: t("machines.switchFailed", { name: added.name }),
                        description: cleanIpcErrorMessage(
                          cause instanceof Error ? cause.message : String(cause),
                        ),
                      }),
                    );
                  },
                },
              }
            : {}),
        });
      },
      (cause: unknown) =>
        toastManager.update(toastId, {
          type: "error",
          title: t("machines.add.installFailedToast", { name: server.name }),
          description: cleanIpcErrorMessage(cause instanceof Error ? cause.message : String(cause)),
          timeout: 0,
        }),
    );
  };

  const submit = async () => {
    setError(null);
    if (method === "ssh") {
      if (!selectedServer) {
        setError(t("machines.add.serverRequired"));
        return;
      }
      startSshInstall(selectedServer);
      return;
    }
    const decoded = decodeMachineAccessLink(link);
    if (!decoded) {
      setError(t("machines.add.linkInvalid"));
      return;
    }
    const known = new Set(knownMachineIds);
    setPhase({ kind: "working", startedAt: Date.now() });
    try {
      const next = await addLink({
        link: link.trim(),
        ...(trimmedName ? { name: trimmedName } : {}),
      });
      onAdded(next);
      const added = addedMachine(next, known, null);
      if (added) setPhase({ kind: "done", id: added.id, name: added.name });
      else onClose();
    } catch (cause) {
      setPhase({ kind: "form" });
      setError(cleanIpcErrorMessage(cause instanceof Error ? cause.message : String(cause)));
    }
  };

  const switchNow = async (id: string, machineName: string) => {
    setPhase({ kind: "switching", id, name: machineName });
    // The reloaded window opens the machine's AI accounts: signing in is the next step.
    markMachineSetupLanding(id);
    try {
      await switchTo(id);
    } catch (cause) {
      setPhase({ kind: "done", id, name: machineName });
      setError(cleanIpcErrorMessage(cause instanceof Error ? cause.message : String(cause)));
    }
  };

  const done = phase.kind === "done" || phase.kind === "switching" ? phase : null;

  return (
    <Dialog open={open} onOpenChange={(next) => (!next && !working ? onClose() : undefined)}>
      <DialogPopup className="max-w-lg gap-0 p-0">
        <DialogHeader className="gap-1 px-6 pt-5 pb-4 pr-12">
          <DialogTitle className="text-base">{t("machines.add.title")}</DialogTitle>
          <DialogDescription className="text-xs">{t("machines.add.description")}</DialogDescription>
        </DialogHeader>

        <DialogPanel className="max-h-[min(72vh,620px)] border-t border-[color:var(--color-border)] px-6 py-5">
          {done ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
              <CircleCheckIcon className="size-8 text-success" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--color-text-foreground)]">
                  {t("machines.add.added", { name: done.name })}
                </p>
                <p className="max-w-[40ch] text-xs leading-relaxed text-muted-foreground">
                  {t("machines.add.addedBody")}
                </p>
              </div>
              {error ? (
                <p role="alert" className="text-[11px] text-destructive">
                  {error}
                </p>
              ) : null}
            </div>
          ) : (
            <form
              className="space-y-5"
              noValidate
              onSubmit={(event) => {
                event.preventDefault();
                void submit();
              }}
            >
              <SegmentedControl
                value={method}
                ariaLabel={t("machines.add.methodLabel")}
                options={[
                  { value: "ssh", label: t("machines.add.ssh") },
                  { value: "link", label: t("machines.add.link") },
                ]}
                onChange={(value) => {
                  if (working) return;
                  setMethod(value);
                  setError(null);
                }}
              />
              <p className="text-[11px] leading-snug text-muted-foreground">
                {method === "ssh" ? t("machines.add.sshHint") : t("machines.add.linkHint")}
              </p>

              {method === "ssh" ? (
                <Field label={t("machines.add.server")}>
                  {sshServersLoading ? (
                    <p className="text-[11px] text-muted-foreground">
                      {t("machines.add.loadingServers")}
                    </p>
                  ) : sshServers.length === 0 ? (
                    <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-[color:var(--color-border)] px-3 py-3">
                      <p className="text-xs text-muted-foreground">{t("machines.add.noServers")}</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="servers-press"
                        onClick={onOpenServers}
                      >
                        {t("machines.actions.addServer")}
                      </Button>
                    </div>
                  ) : (
                    <div
                      role="radiogroup"
                      aria-label={t("machines.add.server")}
                      className="-mx-2 max-h-48 space-y-0.5 overflow-y-auto"
                    >
                      {sshServers.map((server) => (
                        <ServerChoice
                          key={server.id}
                          server={server}
                          selected={server.id === serverId}
                          onSelect={() => !working && setServerId(server.id)}
                        />
                      ))}
                    </div>
                  )}
                </Field>
              ) : (
                <Field label={t("machines.add.linkLabel")} htmlFor={`${idPrefix}-link`}>
                  <Textarea
                    id={`${idPrefix}-link`}
                    value={link}
                    rows={3}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoCorrect="off"
                    placeholder={t("machines.add.linkPlaceholder")}
                    className="font-mono text-xs"
                    disabled={working}
                    onChange={(event) => setLink(event.target.value)}
                  />
                </Field>
              )}

              <Field label={t("machines.add.name")} htmlFor={`${idPrefix}-name`}>
                <Input
                  id={`${idPrefix}-name`}
                  value={name}
                  maxLength={64}
                  placeholder={t("machines.add.namePlaceholder")}
                  disabled={working}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>

              {installStartedAt !== null ? (
                <div className="space-y-3 rounded-lg border border-[color:var(--color-border)] px-3 py-3">
                  <p className="text-[11px] text-muted-foreground">
                    {t("machines.add.installing", { name: selectedServer?.name ?? "" })}
                  </p>
                  <InstallProgress
                    step={installStepFor(machinesState, selectedServer?.id ?? null)}
                    startedAt={installStartedAt}
                  />
                </div>
              ) : phase.kind === "working" ? (
                <p
                  role="status"
                  className="flex items-center gap-2 text-[11px] text-muted-foreground"
                >
                  <LoaderCircleIcon className="size-3.5 animate-spin" />
                  {t("machines.add.connecting")}
                </p>
              ) : null}
              {error ? (
                <p role="alert" className="text-[11px] break-words text-destructive">
                  {error}
                </p>
              ) : null}
            </form>
          )}
        </DialogPanel>

        <DialogFooter className="border-t border-[color:var(--color-border)] px-6 py-4">
          {done ? (
            <>
              <Button
                size="sm"
                variant="outline"
                className="servers-press"
                disabled={phase.kind === "switching"}
                onClick={onClose}
              >
                {t("machines.actions.notNow")}
              </Button>
              <Button
                size="sm"
                className="servers-press min-w-24"
                disabled={phase.kind === "switching"}
                onClick={() => void switchNow(done.id, done.name)}
              >
                {phase.kind === "switching" ? <LoaderCircleIcon className="animate-spin" /> : null}
                {t("machines.actions.switchAndSignIn")}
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
                {t("machines.actions.cancel")}
              </Button>
              <Button
                size="sm"
                className="servers-press min-w-24"
                disabled={
                  working ||
                  installStartedAt !== null ||
                  (method === "ssh" ? selectedServer === null : link.trim().length === 0)
                }
                onClick={() => void submit()}
              >
                {working ? <LoaderCircleIcon className="animate-spin" /> : null}
                {method === "ssh" ? t("machines.actions.install") : t("machines.actions.addLink")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
