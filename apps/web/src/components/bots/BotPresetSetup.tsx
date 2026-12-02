// FILE: BotPresetSetup.tsx
// Purpose: The top of "Make it yours" for a template: the plugins it works best with (each
//          connectable in place) and the routines it suggests, checked by default.
// Layer: UI component

import { findPluginCatalogEntry, isPluginInstalled } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import type { BotPreset } from "~/bots/botPresets";
import { PluginGlyph } from "~/components/plugins/PluginGlyph";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { pluginsSnapshotQueryOptions, usePluginActions } from "~/lib/pluginsReactQuery";

import { RoutineFullAccessNotice } from "./NewRoutineDialog";

const HEADING_CLASS_NAME =
  "font-system-ui text-[length:var(--app-font-size-ui-sm,11px)] font-medium text-muted-foreground";

export function BotPresetSetup(props: {
  readonly preset: BotPreset;
  /** The new bot's permission; "auto" makes its routines run with full access. */
  readonly permission: "auto" | "ask";
  /** The suggested routines left checked. */
  readonly routineIds: ReadonlySet<string>;
  readonly onRoutineIdsChange: (ids: ReadonlySet<string>) => void;
}) {
  const { t } = useTranslation("shell");
  const snapshot = useQuery(pluginsSnapshotQueryOptions()).data;
  const { install } = usePluginActions();
  // Only plugins this catalog has: a template never promises one the person can't add.
  const plugins = snapshot
    ? props.preset.plugins.flatMap((id) => {
        const entry = findPluginCatalogEntry(snapshot, id);
        return entry ? [{ entry, installed: isPluginInstalled(snapshot, entry) }] : [];
      })
    : [];
  const routines = props.preset.routines;
  const toggle = (id: string, checked: boolean) => {
    const next = new Set(props.routineIds);
    if (checked) next.add(id);
    else next.delete(id);
    props.onRoutineIdsChange(next);
  };

  if (plugins.length === 0 && routines.length === 0) return null;
  return (
    <div className="mb-4 flex flex-col gap-4 border-b border-[color:var(--color-border-light)] pb-4">
      {plugins.length > 0 ? (
        <section className="flex flex-col gap-1.5">
          <h3 className={HEADING_CLASS_NAME}>{t("bots.dialog.worksBestWith")}</h3>
          <ul className="flex flex-col gap-1">
            {plugins.map(({ entry, installed }) => (
              <li key={entry.id} className="flex items-center gap-2.5 py-0.5">
                <PluginGlyph plugin={entry} size="sm" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[13px] font-medium">{entry.displayName}</span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {entry.shortDescription}
                  </span>
                </span>
                {installed ? (
                  <span className="text-[12px] text-muted-foreground">
                    {t("bots.dialog.connected")}
                  </span>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`${t("bots.dialog.connect")} ${entry.displayName}`}
                    disabled={install.isPending && install.variables === entry.id}
                    onClick={() => install.mutate(entry.id)}
                  >
                    {t("bots.dialog.connect")}
                  </Button>
                )}
              </li>
            ))}
          </ul>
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
          {props.routineIds.size > 0 ? (
            <RoutineFullAccessNotice bot={{ permission: props.permission }} />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
