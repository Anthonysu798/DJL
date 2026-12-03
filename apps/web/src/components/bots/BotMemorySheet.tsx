// FILE: BotMemorySheet.tsx
// Purpose: A DJL Bot's memory in a side sheet (spec D4, D15): its MEMORY.md to read and edit,
//          the nightly tidy-up switch, and the saved versions as a quiet timeline, each one
//          restorable after a confirm.
// Layer: UI component
// Depends on: bots.readHome / writeMemory / memoryHistory / restoreMemory, automations.

import { type Bot, BOT_LIMITS, type BotMemoryEntry } from "@djl/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type CSSProperties, useEffect, useRef, useState } from "react";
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
import { isAtRoutineLimit, localTimezone, tidyRoutineInput } from "~/bots/botRoutines";
import { useBotRoutines } from "~/bots/useBotRoutines";
import { Button } from "~/components/ui/button";
import {
  Sheet,
  SheetDescription,
  SheetHeader,
  SheetPanel,
  SheetPopup,
  SheetTitle,
} from "~/components/ui/sheet";
import { Switch } from "~/components/ui/switch";
import { Textarea } from "~/components/ui/textarea";
import { formatLocaleDateTime, useSelectedLocale } from "~/i18n/intl";
import {
  botHomeQueryOptions,
  botMemoryHistoryQueryOptions,
  botsQueryKeys,
  useBotMutations,
} from "~/lib/botsReactQuery";
import { cn } from "~/lib/utils";

import { RoutineFullAccessNotice } from "./NewRoutineDialog";

const LABEL_CLASS_NAME =
  "font-system-ui text-[length:var(--app-font-size-ui-sm,11px)] font-medium text-muted-foreground";
const NOTE_CLASS_NAME = "text-[12px] leading-[17px]";

function HistoryEntry(props: {
  readonly entry: BotMemoryEntry;
  readonly newest: boolean;
  readonly onRestore: () => void;
}) {
  const { t } = useTranslation("shell");
  const locale = useSelectedLocale();
  const { entry } = props;
  const date = formatLocaleDateTime(entry.at, locale, { dateStyle: "medium", timeStyle: "short" });
  return (
    <li className="relative flex items-center gap-3 py-2.5 pl-6">
      {/* The newest version is the one dot in the bot's color. */}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-1/2 left-[3px] size-[9px] -translate-y-1/2 rounded-full border",
          props.newest
            ? "border-[var(--bot-color)] bg-[var(--bot-color)] shadow-[0_0_0_3px_color-mix(in_srgb,var(--bot-color)_18%,transparent)]"
            : "border-muted-foreground/45 bg-background",
        )}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <time dateTime={entry.at} className="truncate text-[13px] leading-5 text-foreground">
          {date}
        </time>
        <span
          aria-hidden="true"
          className="text-[11px] leading-4 text-muted-foreground tabular-nums"
        >
          {t("bots.memory.diff", { added: entry.added, removed: entry.removed })}
        </span>
        <span className="sr-only">
          {t("bots.memory.diffLabel", { count: entry.added, removed: entry.removed })}
        </span>
      </div>
      <Button
        size="xs"
        variant="ghost"
        className="shrink-0 text-muted-foreground hover:text-foreground"
        aria-label={t("bots.memory.restoreLabel", { date })}
        onClick={props.onRestore}
      >
        {t("bots.memory.restore")}
      </Button>
    </li>
  );
}

/**
 * "Tidy memory every night" (D15): on creates the tidy-up routine (or resumes a paused one),
 * off deletes it. The routine is found again by its fixed prompt.
 */
function TidySwitch(props: { readonly bot: Bot }) {
  const { t } = useTranslation("shell");
  const { bot } = props;
  const { routines, tidy, isLoading, create, updateMutation, deleteMutation } = useBotRoutines(bot);
  const [pending, setPending] = useState<boolean | null>(null);
  const [problem, setProblem] = useState<"limit" | "failed" | null>(null);
  const checked = pending ?? tidy?.enabled ?? false;

  const change = async (next: boolean) => {
    setProblem(null);
    if (next && !tidy && isAtRoutineLimit(routines.length)) {
      setProblem("limit");
      return;
    }
    setPending(next);
    try {
      if (!next) {
        if (tidy) await deleteMutation.mutateAsync(tidy);
      } else if (tidy) {
        await updateMutation.mutateAsync({ id: tidy.id, enabled: true });
      } else {
        // The full-access notice below is on screen for a bot that acts on its own; turning the
        // switch on with it showing is the confirmation.
        await create((threadId) =>
          tidyRoutineInput(bot, threadId, localTimezone(), {
            fullAccessConfirmed: bot.permission === "auto",
          }),
        );
      }
    } catch {
      setProblem("failed");
    } finally {
      setPending(null);
    }
  };

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] leading-5 text-foreground">{t("bots.routines.tidy")}</span>
          <span className={cn(NOTE_CLASS_NAME, "text-muted-foreground")}>
            {t("bots.routines.tidyHint", { name: bot.name })}
          </span>
        </div>
        <Switch
          aria-label={t("bots.routines.tidy")}
          checked={checked}
          // Until the routines load, an existing tidy-up is unknown; on would make a second one.
          disabled={pending !== null || isLoading}
          onCheckedChange={(next) => void change(next)}
          className="mt-0.5 data-checked:bg-[var(--bot-color)]"
        />
      </div>
      <RoutineFullAccessNotice bot={bot} />
      {problem ? (
        <p role="alert" className={cn(NOTE_CLASS_NAME, "text-destructive")}>
          {problem === "limit"
            ? t("bots.routines.limit", { count: BOT_LIMITS.routines })
            : t("bots.routines.tidyFailed")}
        </p>
      ) : null}
    </section>
  );
}

/** Mounted only while the sheet is open, so each opening starts from the saved memory. */
function MemorySheetBody(props: {
  readonly bot: Bot;
  /** Told whether the editor holds unsaved text, so closing the sheet can ask first. */
  readonly onDirtyChange: (dirty: boolean) => void;
}) {
  const { t } = useTranslation("shell");
  const { t: tCommon } = useTranslation("common");
  const { bot } = props;
  const { writeMemory, restoreMemory } = useBotMutations();
  const queryClient = useQueryClient();
  // Read the home on every opening: it is fresh, and reading it saves the bot's own edits as a
  // version, which the history then shows.
  const homeQuery = useQuery({ ...botHomeQueryOptions(bot.id), refetchOnMount: "always" });
  const historyQuery = useQuery(botMemoryHistoryQueryOptions(bot.id));
  // `saved` is the memory the editor started from; `text` is what the person sees and types.
  const [text, setText] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirming, setConfirming] = useState<
    | { readonly kind: "restore"; readonly entry: BotMemoryEntry }
    | { readonly kind: "reload" }
    | null
  >(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);

  // While the editor is clean it follows the saved memory (the bot may write it at any time).
  // Unsaved typing is never replaced; the notice below offers the newer version instead.
  const server = homeQuery.data?.memory;
  const dirty = text !== null && text !== saved;
  const { onDirtyChange } = props;
  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => {
    if (server === undefined || server === saved) return;
    if (!dirty) setText(server);
    // Typing that matches the saved copy (or a clean editor) has nothing left to save.
    if (!dirty || server === text) setSaved(server);
  }, [server, dirty, saved, text]);
  // A save or restore in flight also changes the saved copy; it is not someone else's change.
  const changedElsewhere =
    dirty && server !== undefined && server !== saved && server !== text && !saving && !restoring;

  const homeReadAt = homeQuery.dataUpdatedAt;
  useEffect(() => {
    if (homeReadAt > 0)
      void queryClient.invalidateQueries({ queryKey: botsQueryKeys.memoryHistory(bot.id) });
  }, [homeReadAt, bot.id, queryClient]);

  const loadServerCopy = () => {
    if (server === undefined) return;
    setText(server);
    setSaved(server);
    setSaveFailed(false);
    setConfirming(null);
  };

  const save = async () => {
    if (text === null) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      const home = await writeMemory({ botId: bot.id, memory: text });
      setText(home.memory);
      setSaved(home.memory);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const restore = async (entry: BotMemoryEntry) => {
    setRestoring(true);
    setRestoreFailed(false);
    try {
      const home = await restoreMemory({ botId: bot.id, ref: entry.ref });
      setText(home.memory);
      setSaved(home.memory);
      setSaveFailed(false);
      setConfirming(null);
    } catch {
      setRestoreFailed(true);
      setConfirming(null);
    } finally {
      setRestoring(false);
    }
  };

  const entries = historyQuery.data?.entries ?? [];

  return (
    <>
      <SheetHeader className="gap-1.5 pr-12">
        <SheetTitle className="text-[17px] leading-6 tracking-[-0.01em]">
          {t("bots.settingsPage.memory")}
        </SheetTitle>
        <SheetDescription className="text-[13px] leading-[18px]">
          {t("bots.settingsPage.memoryHint", { name: bot.name })}
        </SheetDescription>
      </SheetHeader>
      <SheetPanel className="flex flex-col gap-8">
        <section className="flex flex-col gap-2.5">
          <Textarea
            aria-label={t("bots.settingsPage.memory")}
            value={text ?? ""}
            disabled={text === null}
            onChange={(event) => {
              setText(event.target.value);
              setSaveFailed(false);
            }}
            className="rounded-[12px] text-[13px] leading-[19px] [&_textarea]:min-h-48 [&_textarea]:py-2.5"
          />
          <div className="flex min-h-7 items-center justify-between gap-3">
            {saveFailed ? (
              <p role="alert" className={cn(NOTE_CLASS_NAME, "text-destructive")}>
                {t("bots.memory.saveFailed")}
              </p>
            ) : (
              <span />
            )}
            <Button
              size="sm"
              variant="outline"
              disabled={!dirty || saving}
              onClick={() => void save()}
            >
              {t("bots.settingsPage.saveMemory")}
            </Button>
          </div>
          {changedElsewhere ? (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-[10px] border border-[color:var(--color-border-light)] px-3 py-2"
            >
              <p className={cn(NOTE_CLASS_NAME, "text-muted-foreground")}>
                {t("bots.memory.changedElsewhere")}
              </p>
              <Button
                size="xs"
                variant="ghost"
                className="shrink-0"
                onClick={() => setConfirming({ kind: "reload" })}
              >
                {t("bots.memory.loadNew")}
              </Button>
            </div>
          ) : null}
        </section>

        <TidySwitch bot={bot} />

        <section className="flex flex-col gap-1.5">
          <h3 className={LABEL_CLASS_NAME}>{t("bots.memory.history")}</h3>
          {historyQuery.isError ? (
            <p role="alert" className={cn(NOTE_CLASS_NAME, "text-destructive")}>
              {t("bots.memory.historyFailed")}
            </p>
          ) : entries.length > 0 ? (
            // A hairline joins the versions into one timeline.
            <ol className="relative before:absolute before:top-4 before:bottom-4 before:left-[7px] before:w-px before:bg-[color:var(--color-border)]">
              {entries.map((entry, index) => (
                <HistoryEntry
                  key={entry.ref}
                  entry={entry}
                  newest={index === 0}
                  onRestore={() => {
                    setRestoreFailed(false);
                    setConfirming({ kind: "restore", entry });
                  }}
                />
              ))}
            </ol>
          ) : historyQuery.isSuccess ? (
            <p className={cn(NOTE_CLASS_NAME, "text-muted-foreground")}>
              {t("bots.memory.historyEmpty")}
            </p>
          ) : null}
          {restoreFailed ? (
            <p role="alert" className={cn(NOTE_CLASS_NAME, "text-destructive")}>
              {t("bots.memory.restoreFailed")}
            </p>
          ) : null}
        </section>
      </SheetPanel>

      <AlertDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open && !restoring) setConfirming(null);
        }}
      >
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirming?.kind === "reload"
                ? t("bots.memory.loadNewTitle")
                : t("bots.memory.restoreTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirming?.kind === "reload" ? null : <span>{t("bots.memory.restoreBody")}</span>}
              {confirming?.kind === "reload" ? null : " "}
              {dirty ? <span>{t("bots.memory.unsavedLost")}</span> : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose
              disabled={restoring}
              render={<Button variant="outline" size="sm" disabled={restoring} />}
            >
              {tCommon("actions.cancel")}
            </AlertDialogClose>
            <Button
              size="sm"
              disabled={restoring}
              onClick={() => {
                if (confirming?.kind === "reload") loadServerCopy();
                else if (confirming) void restore(confirming.entry);
              }}
            >
              {confirming?.kind === "reload"
                ? t("bots.memory.loadNewConfirm")
                : t("bots.memory.restoreConfirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}

/** The bot's memory and its history, in a sheet from the right. */
export function BotMemorySheet(props: {
  readonly bot: Bot;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("shell");
  const dirtyRef = useRef(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const setDirty = useRef((dirty: boolean) => {
    dirtyRef.current = dirty;
  }).current;
  const close = () => {
    dirtyRef.current = false;
    setConfirmingClose(false);
    props.onOpenChange(false);
  };

  return (
    <>
      <Sheet
        open={props.open}
        onOpenChange={(open) => {
          // Escape, an outside click or the close button never drop typed memory silently.
          if (!open && dirtyRef.current) setConfirmingClose(true);
          else props.onOpenChange(open);
        }}
      >
        <SheetPopup
          side="right"
          className="w-[min(92vw,440px)] max-w-[440px]"
          style={{ "--bot-color": props.bot.avatar.color } as CSSProperties}
        >
          <MemorySheetBody bot={props.bot} onDirtyChange={setDirty} />
        </SheetPopup>
      </Sheet>
      <AlertDialog open={confirmingClose} onOpenChange={setConfirmingClose}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("bots.memory.discardTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("bots.memory.unsavedLost")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" size="sm" />}>
              {t("bots.memory.keepEditing")}
            </AlertDialogClose>
            <Button size="sm" variant="destructive" onClick={close}>
              {t("bots.memory.discard")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}
