// FILE: AgentComputerSettingsPanel.tsx
// Purpose: Settings → Computer use for the agent-desktop engine: whether the engine is there
//          and running, DJL's Accessibility and Screen Recording (read only, with buttons that
//          open the System Settings pane), the cursor overlay and preview switches, Stop all,
//          and the agent action log.
// Layer: Settings UI components

import type {
  AgentComputerStatus,
  DesktopComputerOverlayPreferences,
  DesktopComputerPermissions,
} from "@djl/contracts";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";
import { useTranslation } from "~/i18n";
import { cn } from "~/lib/utils";

import { SettingsListRow, SettingsRow, SettingsSection } from "./SettingsPanelPrimitives";

type Pane = "accessibility" | "screen-recording";

export function AgentComputerSettingsPanel({
  settings,
  updateSettings,
  loadStatus,
  loadPermissions,
  openPrivacyPane,
  stopAll,
  syncOverlay,
  history,
}: {
  readonly settings: {
    readonly computerShowCursor: boolean;
    readonly computerShowPreview: boolean;
  };
  readonly updateSettings: (
    patch: Partial<{ computerShowCursor: boolean; computerShowPreview: boolean }>,
  ) => void;
  readonly loadStatus: () => Promise<AgentComputerStatus>;
  readonly loadPermissions: () => Promise<DesktopComputerPermissions>;
  readonly openPrivacyPane: (pane: Pane) => Promise<void>;
  readonly stopAll: () => Promise<{ readonly stopped: readonly string[] }>;
  /** Mirrors the two switches to the desktop app, which draws the overlay and preview. */
  readonly syncOverlay: (preferences: DesktopComputerOverlayPreferences) => void;
  /** The agent action log. */
  readonly history: ReactNode;
}) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<AgentComputerStatus | null>(null);
  const [permissions, setPermissions] = useState<DesktopComputerPermissions | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [stopNote, setStopNote] = useState<string | null>(null);
  const [stopping, setStopping] = useState(false);

  const refresh = useCallback(() => {
    setStatusError(false);
    loadStatus().then(setStatus, () => setStatusError(true));
    loadPermissions().then(setPermissions, () => setPermissions(null));
  }, [loadStatus, loadPermissions]);
  useEffect(() => {
    refresh();
    // Back from System Settings: show what the user changed there.
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  const cursor = settings.computerShowCursor;
  const preview = settings.computerShowPreview;
  useEffect(() => syncOverlay({ cursor, preview }), [cursor, preview, syncOverlay]);

  const stop = async () => {
    setStopping(true);
    try {
      const { stopped } = await stopAll();
      setStopNote(
        stopped.length === 0
          ? t("settings:agentComputer.stop.none")
          : t("settings:agentComputer.stop.done", { count: stopped.length }),
      );
    } catch {
      setStopNote(t("settings:agentComputer.stop.failed"));
    } finally {
      setStopping(false);
    }
  };

  const engineState = !status
    ? statusError
      ? t("settings:agentComputer.statusError")
      : "…"
    : !status.installed
      ? t("settings:agentComputer.engine.missing")
      : status.version
        ? t("settings:agentComputer.engine.installed", { version: status.version })
        : t("settings:agentComputer.engine.installedNoVersion");

  const permissionRow = (
    granted: boolean | undefined,
    pane: Pane,
    keys: "accessibility" | "screenRecording",
  ) => (
    <SettingsListRow
      title={t(`settings:agentComputer.${keys}.title`)}
      description={
        granted === undefined ? undefined : (
          <span className="flex flex-col gap-0.5">
            <StatusDot on={granted}>
              {granted
                ? t("settings:agentComputer.permissions.on")
                : t("settings:agentComputer.permissions.off")}
            </StatusDot>
            {granted
              ? t(`settings:agentComputer.${keys}.granted`)
              : t(`settings:agentComputer.${keys}.missing`)}
          </span>
        )
      }
      actions={
        <Button size="sm" variant="outline" onClick={() => void openPrivacyPane(pane)}>
          {t(`settings:agentComputer.${keys}.open`)}
        </Button>
      }
    />
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">
          {t("settings:agentComputer.intro")}
        </p>
        <Button size="sm" variant="outline" onClick={refresh}>
          {t("settings:agentComputer.refresh")}
        </Button>
      </div>

      <SettingsSection title={t("settings:agentComputer.engine.title")}>
        <SettingsListRow
          title={engineState}
          description={
            status?.installed ? (
              <StatusDot on={status.running}>
                {status.running
                  ? t("settings:agentComputer.engine.running")
                  : t("settings:agentComputer.engine.idle")}
              </StatusDot>
            ) : undefined
          }
        />
      </SettingsSection>

      <section className="space-y-2">
        <SettingsSection title={t("settings:agentComputer.permissions.title")}>
          {permissionRow(permissions?.accessibility, "accessibility", "accessibility")}
          {permissionRow(permissions?.screenRecording, "screen-recording", "screenRecording")}
        </SettingsSection>
        <p className="px-1 text-xs text-muted-foreground">
          {t("settings:agentComputer.permissions.note")}
        </p>
      </section>

      <SettingsSection title={t("settings:agentComputer.display.title")}>
        <SettingsRow
          title={t("settings:agentComputer.showCursor.label")}
          description={t("settings:agentComputer.showCursor.description")}
          control={
            <Switch
              checked={cursor}
              onCheckedChange={(checked) =>
                updateSettings({ computerShowCursor: Boolean(checked) })
              }
              aria-label={t("settings:agentComputer.showCursor.label")}
            />
          }
        />
        <SettingsRow
          title={t("settings:agentComputer.showPreview.label")}
          description={t("settings:agentComputer.showPreview.description")}
          control={
            <Switch
              checked={preview}
              onCheckedChange={(checked) =>
                updateSettings({ computerShowPreview: Boolean(checked) })
              }
              aria-label={t("settings:agentComputer.showPreview.label")}
            />
          }
        />
      </SettingsSection>

      <SettingsSection title={t("settings:agentComputer.stop.title")}>
        <SettingsListRow
          title={t("settings:agentComputer.stop.description")}
          description={stopNote ?? undefined}
          actions={
            <Button size="sm" variant="destructive" disabled={stopping} onClick={() => void stop()}>
              {t("settings:agentComputer.stop.button")}
            </Button>
          }
        />
      </SettingsSection>

      {history}
    </div>
  );
}

function StatusDot({ on, children }: { readonly on: boolean; readonly children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-[11px] font-normal text-muted-foreground">
      <span
        aria-hidden="true"
        className={cn("size-1.5 rounded-full", on ? "bg-emerald-500" : "bg-amber-500")}
      />
      {children}
    </span>
  );
}
