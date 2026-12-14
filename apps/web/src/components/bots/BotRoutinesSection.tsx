// FILE: BotRoutinesSection.tsx
// Purpose: The Routines list in a bot's details pane (spec D13): each routine with its
//          schedule, next run, whether it has a link, a pause switch, Run now, Run from a link
//          (D14) and Delete, and its latest reported result; plus "New routine".
// Layer: UI component
// Depends on: useBotRoutines (automation.list / create / update / delete / runNow).

import type { AutomationDefinition, AutomationRun, Bot } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { buildBotRoutineInput, isTidyRoutine, localTimezone } from "~/bots/botRoutines";
import { routineLinkStatusKey } from "~/bots/routineLink";
import { useBotRoutines } from "~/bots/useBotRoutines";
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
import { Switch } from "~/components/ui/switch";
import { useSelectedLocale } from "~/i18n/intl";
import { formatCadence, formatDateTime } from "~/lib/automationForm";
import { LinkIcon, PlayIcon, PlusIcon, Trash2 } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { ensureNativeApi } from "~/nativeApi";

import { NewRoutineDialog } from "./NewRoutineDialog";
import { RoutineLinkDialog } from "./RoutineLinkDialog";
import { RoutineResultCard } from "./RoutineResultCard";

const HINT_CLASS_NAME = "text-[12px] leading-[17px] text-muted-foreground";

function RoutineRow(props: {
  readonly routine: AutomationDefinition;
  readonly runs: readonly AutomationRun[];
  readonly onToggle: (enabled: boolean) => void;
  readonly onRunNow: () => void;
  readonly onLink: () => void;
  readonly onDelete: () => void;
}) {
  const { t } = useTranslation("shell");
  const locale = useSelectedLocale();
  const { routine } = props;
  const name = isTidyRoutine(routine) ? t("bots.routines.tidyName") : routine.name;
  // Same query as the link dialog, so turning a link on or off there shows here at once.
  const hasLink =
    useQuery({
      queryKey: routineLinkStatusKey(routine.id),
      queryFn: () => ensureNativeApi().automation.webhookStatus({ id: routine.id }),
    }).data?.enabled ?? false;
  const status = !routine.enabled
    ? t("bots.routines.paused")
    : routine.schedule.type === "event"
      ? t("bots.routines.watching")
      : routine.nextRunAt
        ? t("bots.routines.nextRun", { when: formatDateTime(routine.nextRunAt, locale) })
        : t("bots.routines.notScheduled");
  return (
    <li className="group flex flex-col gap-1.5 rounded-[10px] px-2 py-2 transition-colors hover:bg-[var(--color-background-button-secondary-hover)] motion-reduce:transition-none">
      <div className="flex items-center gap-2.5">
        {/* A running routine is the one spot of the bot's color; a paused one is a hollow ring. */}
        <span
          aria-hidden="true"
          className={cn(
            "size-[7px] shrink-0 rounded-full border transition-colors motion-reduce:transition-none",
            routine.enabled
              ? "border-[var(--bot-color)] bg-[var(--bot-color)]"
              : "border-muted-foreground/50 bg-transparent",
          )}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <span
            className={cn(
              "truncate text-[13px] leading-5",
              routine.enabled ? "text-foreground" : "text-muted-foreground",
            )}
            title={routine.prompt}
          >
            {name}
          </span>
          <span className="truncate text-[11px] leading-4 text-muted-foreground tabular-nums">
            {formatCadence(routine.schedule, locale)} · {status}
            {hasLink ? ` · ${t("bots.routines.link.hasLink")}` : null}
          </span>
        </div>
        {/* Run now and Delete stay quiet until the row is hovered or focused. */}
        <div className="flex shrink-0 items-center opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none">
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t("bots.routines.runNowLabel", { name })}
            title={t("bots.routines.runNow")}
            onClick={props.onRunNow}
          >
            <PlayIcon />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t("bots.routines.link.openLabel", { name })}
            title={t("bots.routines.link.title")}
            onClick={props.onLink}
          >
            <LinkIcon />
          </Button>
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label={t("bots.routines.deleteLabel", { name })}
            title={t("bots.routines.delete")}
            onClick={props.onDelete}
          >
            <Trash2 />
          </Button>
        </div>
        <Switch
          aria-label={t("bots.routines.toggleLabel", { name })}
          checked={routine.enabled}
          onCheckedChange={props.onToggle}
          className="shrink-0 data-checked:bg-[var(--bot-color)]"
        />
      </div>
      <RoutineResultCard automationId={routine.id} name={name} runs={props.runs} />
    </li>
  );
}

/** Rendered inside the pane, which sets `--bot-color`. */
export function BotRoutinesSection(props: { readonly bot: Bot }) {
  const { t } = useTranslation("shell");
  const { t: tCommon } = useTranslation("common");
  const { bot } = props;
  const { data, routines, isLoading, create, updateMutation, runNowMutation, deleteMutation } =
    useBotRoutines(bot);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<AutomationDefinition | null>(null);
  const [linking, setLinking] = useState<AutomationDefinition | null>(null);

  return (
    <div className="flex flex-col gap-2">
      {routines.length > 0 ? (
        <ul className="-mx-2 flex flex-col">
          {routines.map((routine) => (
            <RoutineRow
              key={routine.id}
              routine={routine}
              runs={data.runs}
              onToggle={(enabled) => updateMutation.mutate({ id: routine.id, enabled })}
              onRunNow={() => runNowMutation.mutate(routine)}
              onLink={() => setLinking(routine)}
              onDelete={() => setDeleting(routine)}
            />
          ))}
        </ul>
      ) : isLoading ? null : (
        <p className={HINT_CLASS_NAME}>{t("bots.routines.empty", { name: bot.name })}</p>
      )}
      <Button
        size="sm"
        variant="outline"
        className="gap-1.5 self-start"
        onClick={() => setCreating(true)}
      >
        <PlusIcon aria-hidden="true" className="size-3.5" />
        {t("bots.routines.new")}
      </Button>

      <NewRoutineDialog
        bot={bot}
        open={creating}
        onOpenChange={setCreating}
        routineCount={routines.length}
        onCreate={async (instruction, when, consent) => {
          await create((threadId) =>
            buildBotRoutineInput(bot, threadId, instruction, when, localTimezone(), consent),
          );
        }}
      />

      <RoutineLinkDialog
        routine={linking}
        onOpenChange={(open) => {
          if (!open) setLinking(null);
        }}
      />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("bots.routines.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("bots.routines.deleteBody", { name: bot.name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" size="sm" />}>
              {tCommon("actions.cancel")}
            </AlertDialogClose>
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                if (deleting) deleteMutation.mutate(deleting);
                setDeleting(null);
              }}
            >
              {t("bots.routines.deleteConfirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </div>
  );
}
