// FILE: NewRoutineDialog.tsx
// Purpose: The "New routine" form (spec D13): what the bot should do, and when, read as one
//          sentence ("Every week on Friday at 18:00"). Refuses a 21st routine.
// Layer: UI component

import {
  AUTOMATION_GITHUB_EVENTS,
  type AutomationGithubEvent,
  type Bot,
  BOT_LIMITS,
} from "@djl/contracts";
import { type CSSProperties, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  type BotRoutineConsent,
  isAtRoutineLimit,
  localTimezone,
  type RoutineWhen,
} from "~/bots/botRoutines";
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
import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Textarea } from "~/components/ui/textarea";
import { readNativeApi } from "~/nativeApi";
import { formatLocaleDateTime, useSelectedLocale } from "~/i18n/intl";
import {
  datetimeLocalFromIso,
  isoFromDatetimeLocal,
  TIME_OF_DAY_PATTERN,
} from "~/lib/automationForm";

// The picker's choices: the clock ones, and the two events a routine can wait for.
type WhenKind = Exclude<RoutineWhen["kind"], "event"> | "new-file" | "github";
const WHEN_KINDS: readonly WhenKind[] = [
  "daily",
  "weekdays",
  "weekly",
  "every",
  "once",
  "new-file",
  "github",
];
const GITHUB_REPO_PATTERN = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;
const MAX_HOURS = 168;
const LABEL_CLASS_NAME =
  "font-system-ui text-[length:var(--app-font-size-ui-sm,11px)] font-medium text-muted-foreground";
const WORD_CLASS_NAME = "text-[13px] leading-8 text-muted-foreground";

/** Monday first; 0 is Sunday, as automations store it. */
const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 0] as const;

function dayName(day: number, locale: string): string {
  // 2026-01-04 is a Sunday; adding `day` walks the week.
  return formatLocaleDateTime(Date.UTC(2026, 0, 4 + day), locale, {
    weekday: "long",
    timeZone: "UTC",
  });
}

/** The routine's "when", or the reason it can't be one yet. */
function readWhen(form: {
  kind: WhenKind;
  time: string;
  day: number;
  hours: string;
  at: string;
  folder: string;
  repo: string;
  githubOn: AutomationGithubEvent;
}): { when: RoutineWhen } | { problem: "time" | "hours" | "past" | "folder" | "repo" } {
  switch (form.kind) {
    case "daily":
    case "weekdays":
      return TIME_OF_DAY_PATTERN.test(form.time)
        ? { when: { kind: form.kind, time: form.time } }
        : { problem: "time" };
    case "weekly":
      return TIME_OF_DAY_PATTERN.test(form.time)
        ? { when: { kind: "weekly", day: form.day, time: form.time } }
        : { problem: "time" };
    case "every": {
      const hours = Number(form.hours);
      return Number.isInteger(hours) && hours >= 1 && hours <= MAX_HOURS
        ? { when: { kind: "every", hours } }
        : { problem: "hours" };
    }
    case "once": {
      const at = form.at ? isoFromDatetimeLocal(form.at) : "";
      return at && new Date(at).getTime() > Date.now()
        ? { when: { kind: "once", at } }
        : { problem: "past" };
    }
    case "new-file": {
      const path = form.folder.trim();
      return path.startsWith("/") || path.startsWith("~")
        ? { when: { kind: "event", event: { source: "folder", path } } }
        : { problem: "folder" };
    }
    case "github": {
      const repo = form.repo.trim();
      return GITHUB_REPO_PATTERN.test(repo)
        ? { when: { kind: "event", event: { source: "github", repo, on: form.githubOn } } }
        : { problem: "repo" };
    }
  }
}

/**
 * For a bot that acts on its own: its routines run with full access. Uses the Automations
 * page's own warning copy. Adding the routine (or turning the tidy-up on) with this on screen
 * is the person's confirmation.
 */
export function RoutineFullAccessNotice(props: { readonly bot: Pick<Bot, "permission"> }) {
  const { t } = useTranslation("work");
  if (props.bot.permission !== "auto") return null;
  return (
    <p
      role="note"
      className="flex flex-col gap-0.5 rounded-[10px] border border-[color:var(--color-border-light)] px-3 py-2 text-[12px] leading-[17px]"
    >
      <span className="font-medium text-foreground">
        {t("automations.warnings.fullAccess.title")}
      </span>
      <span className="text-muted-foreground">{t("automations.warnings.fullAccess.detail")}</span>
    </p>
  );
}

/** Mounted only while open, so every opening starts blank. */
function NewRoutineForm(props: {
  readonly bot: Bot;
  readonly routineCount: number;
  readonly onCreate: (
    instruction: string,
    when: RoutineWhen,
    consent: BotRoutineConsent,
  ) => Promise<void>;
  readonly onDone: () => void;
}) {
  const { t } = useTranslation("shell");
  const { t: tCommon } = useTranslation("common");
  const locale = useSelectedLocale();
  const { bot } = props;
  const [instruction, setInstruction] = useState("");
  const [kind, setKind] = useState<WhenKind>("daily");
  const [time, setTime] = useState("09:00");
  const [day, setDay] = useState(1);
  const [hours, setHours] = useState("4");
  const [at, setAt] = useState(() =>
    datetimeLocalFromIso(new Date(Date.now() + 60 * 60_000).toISOString()).slice(0, 16),
  );
  const [folder, setFolder] = useState("");
  const [repo, setRepo] = useState("");
  const [githubOn, setGithubOn] = useState<AutomationGithubEvent>("pr-merged");
  const [creating, setCreating] = useState(false);
  const [failed, setFailed] = useState(false);
  const nativeApi = readNativeApi();

  const atLimit = isAtRoutineLimit(props.routineCount);
  const read = readWhen({ kind, time, day, hours, at, folder, repo, githubOn });
  const problem = "problem" in read ? read.problem : null;
  const canCreate = !atLimit && !creating && instruction.trim().length > 0 && problem === null;

  const submit = async () => {
    if (!canCreate || !("when" in read)) return;
    setCreating(true);
    setFailed(false);
    try {
      // The full-access notice is on screen for a bot that acts on its own; adding confirms it.
      await props.onCreate(instruction, read.when, {
        fullAccessConfirmed: bot.permission === "auto",
      });
      props.onDone();
    } catch {
      setFailed(true);
    } finally {
      setCreating(false);
    }
  };

  const timeInput = (
    <Input
      type="time"
      aria-label={t("bots.routines.timeLabel")}
      value={time}
      onChange={(event) => setTime(event.target.value)}
      className="w-[7.5rem] rounded-[10px] tabular-nums"
    />
  );
  // An empty folder or repository is still being typed, not a mistake to point out.
  const problemText =
    problem === "hours"
      ? t("bots.routines.badHours", { max: MAX_HOURS })
      : problem === "past"
        ? t("bots.routines.pastTime")
        : problem === "time"
          ? t("bots.routines.badTime")
          : problem === "folder" && folder.trim()
            ? t("bots.routines.badFolder")
            : problem === "repo" && repo.trim()
              ? t("bots.routines.badRepo")
              : null;
  const hintText =
    kind === "new-file"
      ? t("bots.routines.eventHint.folder", { name: bot.name })
      : kind === "github"
        ? t("bots.routines.eventHint.github", { name: bot.name })
        : t("bots.routines.timezoneHint", { timezone: localTimezone(), name: bot.name });

  return (
    <>
      <DialogHeader className="gap-1 px-5 pt-5 pr-12 pb-3">
        <DialogTitle className="text-[15px] font-medium tracking-[-0.01em]">
          {t("bots.routines.new")}
        </DialogTitle>
        <DialogDescription className="text-[13px] leading-[18px]">
          {t("bots.routines.dialogHint", { name: bot.name })}
        </DialogDescription>
      </DialogHeader>
      <DialogPanel className="flex flex-col gap-5 px-5 pt-1 pb-4">
        <label className="flex flex-col gap-2">
          <span className={LABEL_CLASS_NAME}>{t("bots.routines.what", { name: bot.name })}</span>
          <Textarea
            value={instruction}
            onChange={(event) => {
              setInstruction(event.target.value);
              setFailed(false);
            }}
            placeholder={t("bots.routines.whatPlaceholder")}
            className="rounded-[12px] text-[13px] leading-[19px] [&_textarea]:min-h-24 [&_textarea]:py-2.5"
          />
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className={LABEL_CLASS_NAME}>{t("bots.routines.when")}</legend>
          {/* The controls read left to right as one sentence. */}
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2">
            <Select
              value={kind}
              onValueChange={(next) => {
                if (typeof next === "string") setKind(next as WhenKind);
              }}
            >
              <SelectTrigger
                aria-label={t("bots.routines.when")}
                className="w-auto min-w-[9.5rem] rounded-[10px]"
              >
                <SelectValue>{t(`bots.routines.kinds.${kind}`)}</SelectValue>
              </SelectTrigger>
              <SelectPopup>
                {WHEN_KINDS.map((entry) => (
                  <SelectItem key={entry} value={entry}>
                    {t(`bots.routines.kinds.${entry}`)}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            {kind === "daily" || kind === "weekdays" ? timeInput : null}
            {kind === "weekly" ? (
              <>
                <Select
                  value={String(day)}
                  onValueChange={(next) => {
                    if (typeof next === "string") setDay(Number(next));
                  }}
                >
                  <SelectTrigger
                    aria-label={t("bots.routines.dayLabel")}
                    className="w-auto min-w-[8.5rem] rounded-[10px]"
                  >
                    <SelectValue>{dayName(day, locale)}</SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    {WEEK_DAYS.map((entry) => (
                      <SelectItem key={entry} value={String(entry)}>
                        {dayName(entry, locale)}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
                <span className={WORD_CLASS_NAME}>{t("bots.routines.at")}</span>
                {timeInput}
              </>
            ) : null}
            {kind === "every" ? (
              <>
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_HOURS}
                  step={1}
                  aria-label={t("bots.routines.hoursLabel")}
                  value={hours}
                  onChange={(event) => setHours(event.target.value)}
                  className="w-[4.5rem] rounded-[10px] tabular-nums"
                />
                <span className={WORD_CLASS_NAME}>{t("bots.routines.hours")}</span>
              </>
            ) : null}
            {kind === "once" ? (
              <Input
                type="datetime-local"
                aria-label={t("bots.routines.dateLabel")}
                value={at}
                onChange={(event) => setAt(event.target.value)}
                className="w-[13.5rem] rounded-[10px] tabular-nums"
              />
            ) : null}
            {kind === "new-file" ? (
              <>
                <Input
                  aria-label={t("bots.routines.folderLabel")}
                  placeholder={t("bots.routines.folderPlaceholder")}
                  value={folder}
                  onChange={(event) => setFolder(event.target.value)}
                  className="w-[16rem] rounded-[10px]"
                />
                {nativeApi ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void nativeApi.dialogs.pickFolder().then((picked) => {
                        if (picked) setFolder(picked);
                      })
                    }
                  >
                    {t("bots.routines.chooseFolder")}
                  </Button>
                ) : null}
              </>
            ) : null}
            {kind === "github" ? (
              <>
                <Select
                  value={githubOn}
                  onValueChange={(next) => {
                    if (typeof next === "string") setGithubOn(next as AutomationGithubEvent);
                  }}
                >
                  <SelectTrigger
                    aria-label={t("bots.routines.githubOnLabel")}
                    className="w-auto min-w-[11rem] rounded-[10px]"
                  >
                    <SelectValue>{t(`bots.routines.githubOn.${githubOn}`)}</SelectValue>
                  </SelectTrigger>
                  <SelectPopup>
                    {AUTOMATION_GITHUB_EVENTS.map((entry) => (
                      <SelectItem key={entry} value={entry}>
                        {t(`bots.routines.githubOn.${entry}`)}
                      </SelectItem>
                    ))}
                  </SelectPopup>
                </Select>
                <span className={WORD_CLASS_NAME}>{t("bots.routines.inRepo")}</span>
                <Input
                  aria-label={t("bots.routines.repoLabel")}
                  placeholder="owner/repo"
                  value={repo}
                  onChange={(event) => setRepo(event.target.value)}
                  className="w-[12rem] rounded-[10px]"
                />
              </>
            ) : null}
          </div>
          <p
            className={
              problemText
                ? "text-[12px] leading-[17px] text-destructive"
                : "text-[12px] leading-[17px] text-muted-foreground"
            }
          >
            {problemText ?? hintText}
          </p>
        </fieldset>
        <RoutineFullAccessNotice bot={bot} />
      </DialogPanel>
      <DialogFooter className="px-5 pb-5">
        {atLimit || failed ? (
          <p role="alert" className="mr-auto self-center text-[13px] text-destructive">
            {atLimit
              ? t("bots.routines.limit", { count: BOT_LIMITS.routines })
              : t("bots.routines.createFailed")}
          </p>
        ) : null}
        <Button variant="ghost" onClick={props.onDone}>
          {tCommon("actions.cancel")}
        </Button>
        <Button disabled={!canCreate} onClick={() => void submit()}>
          {t("bots.routines.create")}
        </Button>
      </DialogFooter>
    </>
  );
}

export function NewRoutineDialog(props: {
  readonly bot: Bot;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly routineCount: number;
  readonly onCreate: (
    instruction: string,
    when: RoutineWhen,
    consent: BotRoutineConsent,
  ) => Promise<void>;
}) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogPopup
        className="max-w-lg gap-0 overflow-hidden p-0"
        style={{ "--bot-color": props.bot.avatar.color } as CSSProperties}
      >
        {props.open ? (
          <NewRoutineForm
            bot={props.bot}
            routineCount={props.routineCount}
            onCreate={props.onCreate}
            onDone={() => props.onOpenChange(false)}
          />
        ) : null}
      </DialogPopup>
    </Dialog>
  );
}
