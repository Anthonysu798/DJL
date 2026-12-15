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
import { CircleCheckIcon, LoaderCircleIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { savedMachines } from "~/machines/machineModel";
import { markMachineSetupLanding } from "~/machines/machineSetupLanding";

import { SegmentedControl } from "../servers/SegmentedControl";

export type AddMachineMethod = "ssh" | "link";

type Phase =
  | { kind: "form" }
  | { kind: "working" }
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
  const trimmedName = name.trim();

  const submit = async () => {
    setError(null);
    let run: () => Promise<DesktopMachinesState>;
    if (method === "ssh") {
      if (!selectedServer) {
        setError(t("machines.add.serverRequired"));
        return;
      }
      run = () =>
        addSsh({ serverId: selectedServer.id, ...(trimmedName ? { name: trimmedName } : {}) });
    } else {
      const decoded = decodeMachineAccessLink(link);
      if (!decoded) {
        setError(t("machines.add.linkInvalid"));
        return;
      }
      run = () => addLink({ link: link.trim(), ...(trimmedName ? { name: trimmedName } : {}) });
    }
    const known = new Set(knownMachineIds);
    setPhase({ kind: "working" });
    try {
      const next = await run();
      onAdded(next);
      const machines = savedMachines(next);
      // A re-add of a known machine (same server) has no new id, so fall back to its server.
      const added =
        machines.find((machine) => !known.has(machine.id)) ??
        (method === "ssh"
          ? machines.find((machine) => machine.serverId === selectedServer?.id)
          : undefined) ??
        null;
      if (added) setPhase({ kind: "done", id: added.id, name: added.name });
      else onClose();
    } catch (cause) {
      setPhase({ kind: "form" });
      setError(cause instanceof Error ? cause.message : String(cause));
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
      setError(cause instanceof Error ? cause.message : String(cause));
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

              {phase.kind === "working" ? (
                <p
                  role="status"
                  className="flex items-center gap-2 text-[11px] text-muted-foreground"
                >
                  <LoaderCircleIcon className="size-3.5 animate-spin" />
                  {method === "ssh"
                    ? t("machines.add.installing", { name: selectedServer?.name ?? "" })
                    : t("machines.add.connecting")}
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
                  working || (method === "ssh" ? selectedServer === null : link.trim().length === 0)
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
