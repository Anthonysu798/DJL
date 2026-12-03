// FILE: BotPresetSetup.tsx
// Purpose: The top of "Make it yours" for a template: the plugins it works best with (each
//          added and signed in to in place, with its real connection state) and the routines it
//          suggests, checked by default.
// Layer: UI component

import {
  findPluginCatalogEntry,
  isPluginInstalled,
  type PluginApp,
  type PluginCatalogEntry,
  type PluginsSnapshot,
} from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { BotPreset } from "~/bots/botPresets";
import { PluginGlyph } from "~/components/plugins/PluginGlyph";
import { usePluginConnect } from "~/components/plugins/usePluginConnect";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { pluginsSnapshotQueryOptions, usePluginActions } from "~/lib/pluginsReactQuery";

const HEADING_CLASS_NAME =
  "font-system-ui text-[length:var(--app-font-size-ui-sm,11px)] font-medium text-muted-foreground";

type PluginStatus =
  | { readonly kind: "add" }
  | { readonly kind: "signIn" | "reconnect"; readonly app: PluginApp }
  | { readonly kind: "connecting" | "connected" | "builtIn" | "added" };

/** Where a plugin stands for this person: not added, added but not signed in, or ready. */
export function pluginStatus(snapshot: PluginsSnapshot, entry: PluginCatalogEntry): PluginStatus {
  if (!isPluginInstalled(snapshot, entry)) return { kind: "add" };
  const signIns = entry.apps.filter((app) => app.auth !== "none");
  if (signIns.length === 0) return { kind: entry.builtIn ? "builtIn" : "added" };
  const stateOf = (app: PluginApp) =>
    snapshot.connections.find(
      (connection) => connection.pluginId === entry.id && connection.appId === app.id,
    )?.state ?? "not_connected";
  const missing = signIns.find((app) => stateOf(app) !== "connected");
  if (!missing) return { kind: "connected" };
  if (signIns.some((app) => stateOf(app) === "connecting")) return { kind: "connecting" };
  const state = stateOf(missing);
  return { kind: state === "expired" || state === "error" ? "reconnect" : "signIn", app: missing };
}

export function BotPresetSetup(props: {
  readonly preset: BotPreset;
  /** The suggested routines left checked. */
  readonly routineIds: ReadonlySet<string>;
  readonly onRoutineIdsChange: (ids: ReadonlySet<string>) => void;
}) {
  const { t } = useTranslation("shell");
  const snapshot = useQuery(pluginsSnapshotQueryOptions()).data;
  const actions = usePluginActions();
  const { install, connect } = actions;
  const { connectApp, promptAfterInstall, dialog } = usePluginConnect(snapshot, actions);
  // Only plugins this catalog has: a template never promises one the person can't add.
  const plugins = snapshot
    ? props.preset.plugins.flatMap((id) => {
        const entry = findPluginCatalogEntry(snapshot, id);
        return entry ? [{ entry, status: pluginStatus(snapshot, entry) }] : [];
      })
    : [];
  const routines = props.preset.routines;
  // Which plugin a failed add or sign-in was for, named in plain words.
  const failedId = install.error
    ? install.variables
    : connect.error
      ? connect.variables?.pluginId
      : undefined;
  const failedName = failedId
    ? (plugins.find(({ entry }) => entry.id === failedId)?.entry.displayName ?? failedId)
    : null;
  const toggle = (id: string, checked: boolean) => {
    const next = new Set(props.routineIds);
    if (checked) next.add(id);
    else next.delete(id);
    props.onRoutineIdsChange(next);
  };

  const action = (entry: PluginCatalogEntry, status: PluginStatus) => {
    switch (status.kind) {
      case "add":
        return (
          <Button
            size="sm"
            variant="outline"
            aria-label={`${t("bots.dialog.connect")} ${entry.displayName}`}
            disabled={install.isPending && install.variables === entry.id}
            onClick={() =>
              install.mutate(entry.id, {
                onSuccess: (next) => promptAfterInstall(next, entry.id),
              })
            }
          >
            {t("bots.dialog.connect")}
          </Button>
        );
      case "signIn":
      case "reconnect": {
        const label = t(status.kind === "signIn" ? "bots.dialog.signIn" : "bots.dialog.reconnect");
        return (
          <Button
            size="sm"
            variant="outline"
            aria-label={`${label} ${entry.displayName}`}
            disabled={connect.isPending && connect.variables?.pluginId === entry.id}
            onClick={() => connectApp({ pluginId: entry.id, appId: status.app.id })}
          >
            {label}
          </Button>
        );
      }
      default:
        return (
          <span className="text-[12px] text-muted-foreground">
            {t(`bots.dialog.${status.kind}` as const)}
          </span>
        );
    }
  };

  if (routines.length === 0 && props.preset.plugins.length === 0) return null;
  return (
    <div className="mb-4 flex flex-col gap-4 border-b border-[color:var(--color-border-light)] pb-4">
      {dialog}
      {props.preset.plugins.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className={HEADING_CLASS_NAME}>{t("bots.dialog.worksBestWith")}</h3>
          {/* Room for the rows before the catalog loads, so the form below doesn't jump. */}
          <ul
            className="flex flex-col gap-1"
            style={snapshot ? undefined : { minHeight: props.preset.plugins.length * 40 }}
          >
            {plugins.map(({ entry, status }) => (
              <li key={entry.id} className="flex items-center gap-2.5 py-0.5">
                <PluginGlyph plugin={entry} size="sm" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] font-medium">{entry.displayName}</span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {entry.shortDescription}
                  </span>
                </span>
                {action(entry, status)}
              </li>
            ))}
          </ul>
          {props.preset.onlyRecommendedApps ? (
            <p className="text-[11px] leading-snug text-muted-foreground">
              {t("bots.dialog.onlyThesePlugins")}
            </p>
          ) : null}
          {failedName ? (
            <p role="alert" className="text-[12px] text-destructive">
              {t("bots.dialog.connectFailed", { name: failedName })}
            </p>
          ) : null}
        </section>
      ) : null}
      {routines.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className={HEADING_CLASS_NAME}>{t("bots.dialog.suggestedRoutines")}</h3>
          <div className="flex flex-col gap-0.5">
            {routines.map((routine) => (
              <label key={routine.id} className="flex items-center gap-2.5 rounded-[10px] py-1">
                <Checkbox
                  checked={props.routineIds.has(routine.id)}
                  onCheckedChange={(checked) => toggle(routine.id, checked)}
                />
                <span className="text-[13px]">
                  {t(`bots.presets.${props.preset.id}.routines.${routine.id}` as never)}
                </span>
              </label>
            ))}
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {t("bots.dialog.routinesHint")}
          </p>
        </section>
      ) : null}
    </div>
  );
}
