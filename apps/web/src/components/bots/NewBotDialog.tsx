// FILE: NewBotDialog.tsx
// Purpose: Make a new DJL Buddy in two steps: pick a starting point (blank, a template, or
//          import), then "Make it yours": the buddy stands live in a studio panel (its look
//          picked inline) beside the profile form, prefilled. A template also
//          offers the plugins it works best with and sets up its suggested routines. While the
//          business profile is empty, it suggests filling that in.
// Layer: UI component

import { type Bot, type BotCreateInput, BOT_LIMITS, BOT_PERMISSION_DEFAULT } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { isBotLimitError, normalizeBotDraft, validateBotDraft } from "~/bots/botLogic";
import { buildBotRoutineInput, localTimezone } from "~/bots/botRoutines";
import { BOT_PRESETS, type BotPreset, presetDraft, presetRoutines } from "~/bots/botPresets";
import { ensureBotThread } from "~/bots/ensureBotThread";
import { useDefaultBotModelSelection } from "~/bots/useDefaultBotModelSelection";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { toastManager } from "~/components/ui/toast";
import { businessProfileQueryOptions, useBotMutations } from "~/lib/botsReactQuery";
import { PlusIcon } from "~/lib/icons";
import { useAutomations } from "~/routes/-automations.shared";

import { BotAvatarTile } from "./BotAvatarTile";
import { BotPresetSetup } from "./BotPresetSetup";
import { BotProfileForm } from "./BotProfileForm";
import { BusinessProfileDialog, isBusinessProfileEmpty } from "./BusinessProfileDialog";
import { RoutineFullAccessNotice } from "./NewRoutineDialog";
import { BUDDY_EASE, BuddyLookPicker, BuddyStage } from "./BuddyStudio";

// How long the new buddy cheers before the dialog closes.
const CHEER_MS = 700;

export function NewBotDialog(props: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onCreated: (bot: Bot) => void;
  readonly onImport: () => void;
  /** Open straight on this template's form (from a template card elsewhere). */
  readonly initialPreset?: BotPreset | null;
}) {
  const { t, i18n } = useTranslation("shell");
  const modelSelection = useDefaultBotModelSelection();
  const { create } = useBotMutations();
  const automations = useAutomations();
  const translate = (key: string) => t(key as never) as string;
  const draftFor = (preset: BotPreset | null) =>
    presetDraft({ preset, language: i18n.language, translate, modelSelection });
  const [draft, setDraftState] = useState<BotCreateInput | null>(() =>
    props.initialPreset ? draftFor(props.initialPreset) : null,
  );
  const preset = BOT_PRESETS.find((entry) => entry.id === draft?.presetId) ?? null;
  const allRoutineIds = (next: BotCreateInput | null) =>
    new Set(
      BOT_PRESETS.find((entry) => entry.id === next?.presetId)?.routines.map((r) => r.id) ?? [],
    );
  // Every suggested routine starts checked.
  const [routineIds, setRoutineIds] = useState<ReadonlySet<string>>(() => allRoutineIds(draft));
  const pickDraft = (next: BotCreateInput | null) => {
    setDraftState(next);
    setRoutineIds(allRoutineIds(next));
    setCelebrating(null);
  };
  const setDraft = (next: BotCreateInput) => setDraftState(next);
  const permission = draft?.permission ?? BOT_PERMISSION_DEFAULT;
  const [creating, setCreating] = useState(false);
  const [celebrating, setCelebrating] = useState<number | null>(null);
  const reduceMotion = useReducedMotion() ?? false;
  const [failed, setFailed] = useState<"limit" | "other" | null>(null);
  const business = useQuery(businessProfileQueryOptions());
  const [profileOpen, setProfileOpen] = useState(false);
  const valid = draft ? Object.keys(validateBotDraft(draft)).length === 0 : false;

  const close = (open: boolean) => {
    props.onOpenChange(open);
    if (!open) pickDraft(null);
  };

  const chosenRoutines = preset
    ? presetRoutines(preset, i18n.language).filter((routine) => routineIds.has(routine.id))
    : [];

  /** Sets up the chosen routines in the bot's chat; returns how many couldn't be. */
  const createRoutines = async (bot: Bot): Promise<number> => {
    if (chosenRoutines.length === 0) return 0;
    let threadId;
    try {
      threadId = await ensureBotThread(bot);
    } catch (cause) {
      console.error("Couldn't open the bot's chat for its routines", cause);
      return chosenRoutines.length;
    }
    let failed = 0;
    for (const routine of chosenRoutines) {
      try {
        await automations.createMutation.mutateAsync(
          buildBotRoutineInput(
            bot,
            threadId,
            routine.instruction,
            routine.when,
            localTimezone(),
            // The full-access notice is beside the Create button that names the routines.
            { fullAccessConfirmed: permission === "auto" },
            translate(routine.nameKey),
          ),
        );
      } catch (cause) {
        console.error("Couldn't set up a routine", cause);
        failed++;
      }
    }
    return failed;
  };

  const submit = async () => {
    if (!draft || !valid || creating) return;
    setCreating(true);
    setFailed(null);
    try {
      const bot = await create(normalizeBotDraft(draft));
      const routinesFailed = await createRoutines(bot);
      // The new buddy cheers before the dialog closes: the one moment this flow earns.
      if (!reduceMotion) {
        setCelebrating((count) => (count ?? 0) + 1);
        await new Promise((resolve) => setTimeout(resolve, CHEER_MS));
      }
      pickDraft(null);
      props.onCreated(bot);
      if (routinesFailed > 0) {
        toastManager.add({
          type: "error",
          title: t("bots.dialog.routinesFailed", { count: routinesFailed }),
        });
      }
    } catch (cause) {
      if (isBotLimitError(cause)) {
        setFailed("limit");
      } else {
        console.error("Couldn't create the bot", cause);
        setFailed("other");
      }
    } finally {
      setCreating(false);
    }
  };

  const card = (preset: BotPreset | null, index: number) => {
    const name = preset ? t(`bots.presets.${preset.id}.name`) : t("bots.blank.name");
    const description = preset
      ? t(`bots.presets.${preset.id}.description`)
      : t("bots.blank.description");
    return (
      <motion.button
        key={preset?.id ?? "blank"}
        type="button"
        data-testid="bot-template-card"
        onClick={() => pickDraft(draftFor(preset))}
        initial={reduceMotion ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: BUDDY_EASE, delay: reduceMotion ? 0 : index * 0.022 }}
        className="group/template flex items-start gap-3 rounded-[14px] border border-[color:var(--color-border-light)] p-3.5 text-left outline-none transition-[border-color,background-color] duration-150 ease-out hover:border-[color:var(--color-border)] hover:bg-[var(--dock-fill)]/50 focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.985]"
      >
        {preset ? (
          <motion.span
            layoutId={`buddy-template-${preset.id}`}
            transition={{ duration: 0.45, ease: BUDDY_EASE }}
            className="flex size-10 shrink-0 items-center justify-center"
          >
            <BotAvatarTile
              avatar={{
                emoji: preset.emoji,
                color: preset.color,
                image: null,
                mascot: preset.mascot,
              }}
              size="md"
              className="size-10 transition-transform duration-300 ease-out group-hover/template:-translate-y-0.5 group-hover/template:rotate-[-4deg]"
              animated
            />
          </motion.span>
        ) : (
          // Blank is an empty starting point: a plain "+" tile, not a sparkle.
          <span
            aria-hidden
            className="flex size-10 shrink-0 items-center justify-center rounded-[12px] border border-dashed border-[color:var(--color-border)] text-muted-foreground transition-colors group-hover/template:text-foreground"
          >
            <PlusIcon className="size-4" />
          </span>
        )}
        <span className="flex min-w-0 flex-col gap-0.5 pt-0.5">
          <span className="text-[13px] font-medium text-foreground">{name}</span>
          <span className="line-clamp-2 text-[12px] leading-[17px] text-muted-foreground">
            {description}
          </span>
        </span>
      </motion.button>
    );
  };

  const businessHint =
    business.data && isBusinessProfileEmpty(business.data) ? (
      <div className="flex items-center gap-3 rounded-[12px] bg-[var(--dock-fill)]/60 py-2 pr-2 pl-3.5">
        <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-muted-foreground">
          {t("bots.business.emptyHint")}
        </p>
        <Button size="sm" variant="ghost" onClick={() => setProfileOpen(true)}>
          {t("bots.business.fillIn")}
        </Button>
      </div>
    ) : null;

  const stepMotion = reduceMotion
    ? { initial: false as const, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, x: draft ? 24 : -24 },
        animate: { opacity: 1, x: 0 },
        exit: { opacity: 0, x: draft ? -24 : 24 },
      };

  return (
    <Dialog open={props.open} onOpenChange={close}>
      <DialogPopup className="max-w-[880px] gap-0 overflow-hidden p-0">
        <DialogHeader className="gap-3 px-6 pt-6 pr-14 pb-4">
          <div className="flex items-center gap-1.5" aria-hidden>
            {[false, true].map((reviewStep) => (
              <motion.span
                key={String(reviewStep)}
                className="h-1 rounded-full"
                animate={{
                  width: Boolean(draft) === reviewStep ? 20 : 6,
                  opacity: Boolean(draft) === reviewStep ? 1 : 0.25,
                }}
                transition={{ duration: 0.35, ease: BUDDY_EASE }}
                style={{ backgroundColor: "var(--foreground)" }}
              />
            ))}
          </div>
          <DialogTitle className="text-[17px] font-medium tracking-[-0.015em]">
            {draft ? t("bots.dialog.review") : t("bots.dialog.pickTemplate")}
          </DialogTitle>
        </DialogHeader>
        <LayoutGroup id="new-buddy">
          <DialogPanel className="buddy-scroll max-h-[min(70vh,640px)] px-6 pt-0 pb-5">
            <AnimatePresence mode="popLayout" initial={false}>
              {draft ? (
                <motion.div
                  key="make"
                  {...stepMotion}
                  transition={{ duration: 0.32, ease: BUDDY_EASE }}
                  className="grid grid-cols-1 gap-6 md:grid-cols-[248px_minmax(0,1fr)]"
                >
                  <aside className="md:sticky md:top-0 md:self-start">
                    <div className="flex flex-col gap-4 rounded-[18px] border border-[color:var(--color-border-light)] p-4">
                      <BuddyStage
                        avatar={draft.avatar}
                        name={draft.name.trim() || t("bots.blank.defaultName")}
                        description={draft.description}
                        layoutId={preset ? `buddy-template-${preset.id}` : undefined}
                        {...(celebrating === null
                          ? {}
                          : { reaction: "Hearts" as const, reactionKey: `cheer-${celebrating}` })}
                        className="px-0 pt-2 pb-0"
                      />
                      <BuddyLookPicker
                        value={draft.avatar}
                        onChange={(avatar) => setDraft({ ...draft, avatar })}
                      />
                    </div>
                  </aside>
                  <div className="flex min-w-0 flex-col gap-6">
                    {businessHint}
                    {preset ? (
                      <BotPresetSetup
                        preset={preset}
                        routineIds={routineIds}
                        onRoutineIdsChange={setRoutineIds}
                      />
                    ) : null}
                    <BotProfileForm value={draft} onChange={setDraft} hideAvatar />
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="pick"
                  {...stepMotion}
                  transition={{ duration: 0.32, ease: BUDDY_EASE }}
                  className="flex flex-col gap-4"
                >
                  {businessHint}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {card(null, 0)}
                    {BOT_PRESETS.map((entry, index) => card(entry, index + 1))}
                  </div>
                  <Button variant="link" className="self-start px-0" onClick={props.onImport}>
                    {t("bots.dialog.importLink")}
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </DialogPanel>
        </LayoutGroup>
        {draft ? (
          <DialogFooter className="flex-wrap border-t border-[color:var(--color-border-light)] px-6 py-4">
            {chosenRoutines.length > 0 ? (
              <div className="w-full">
                <RoutineFullAccessNotice bot={{ permission }} />
              </div>
            ) : null}
            {failed ? (
              <p role="alert" className="mr-auto self-center text-[13px] text-destructive">
                {failed === "limit"
                  ? t("bots.limitReached", { count: BOT_LIMITS.bots })
                  : t("bots.saveFailed")}
              </p>
            ) : null}
            <Button variant="ghost" onClick={() => pickDraft(null)}>
              {t("bots.dialog.back")}
            </Button>
            <Button
              disabled={!valid || creating}
              onClick={submit}
              className="min-w-32 transition-transform duration-150 active:scale-[0.97]"
            >
              {chosenRoutines.length > 0
                ? t("bots.dialog.createWithRoutines", { count: chosenRoutines.length })
                : t("bots.dialog.create")}
            </Button>
          </DialogFooter>
        ) : null}
      </DialogPopup>
      {profileOpen ? <BusinessProfileDialog open onOpenChange={setProfileOpen} /> : null}
    </Dialog>
  );
}
