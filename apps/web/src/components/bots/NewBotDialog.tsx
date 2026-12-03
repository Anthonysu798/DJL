// FILE: NewBotDialog.tsx
// Purpose: Make a new DJL Bot in two steps: pick a starting point (blank, a template, or
//          import), then "Make it yours" with the profile form prefilled. A template also
//          offers the plugins it works best with and sets up its suggested routines. While the
//          business profile is empty, it suggests filling that in.
// Layer: UI component

import { type Bot, type BotCreateInput, BOT_LIMITS, BOT_PERMISSION_DEFAULT } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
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
import { cn } from "~/lib/utils";
import { useAutomations } from "~/routes/-automations.shared";

import { BotAvatarTile } from "./BotAvatarTile";
import { BotPresetSetup } from "./BotPresetSetup";
import { BotProfileForm } from "./BotProfileForm";
import { BusinessProfileDialog, isBusinessProfileEmpty } from "./BusinessProfileDialog";
import { RoutineFullAccessNotice } from "./NewRoutineDialog";

const BLANK_AVATAR = { emoji: "✨", color: "#475569", image: null } as const;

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
  };
  const setDraft = (next: BotCreateInput) => setDraftState(next);
  const permission = draft?.permission ?? BOT_PERMISSION_DEFAULT;
  const [creating, setCreating] = useState(false);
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

  const card = (preset: BotPreset | null) => {
    const name = preset ? t(`bots.presets.${preset.id}.name`) : t("bots.blank.name");
    const description = preset
      ? t(`bots.presets.${preset.id}.description`)
      : t("bots.blank.description");
    return (
      <button
        key={preset?.id ?? "blank"}
        type="button"
        data-testid="bot-template-card"
        onClick={() => pickDraft(draftFor(preset))}
        className="flex items-start gap-3 rounded-xl border border-[color:var(--color-border-light)] p-3 text-left transition-[border-color,background-color,transform] duration-150 ease-out hover:border-[color:var(--color-border)] hover:bg-[var(--color-background-button-secondary-hover)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none active:scale-[0.98]"
      >
        <BotAvatarTile
          avatar={
            preset
              ? { emoji: preset.emoji, color: preset.color, image: null, mascot: preset.mascot }
              : BLANK_AVATAR
          }
          size="md"
        />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] font-medium">{name}</span>
          <span className="text-[11px] leading-snug text-muted-foreground">{description}</span>
        </span>
      </button>
    );
  };

  return (
    <Dialog open={props.open} onOpenChange={close}>
      <DialogPopup className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogHeader className="gap-1 px-5 pt-5 pr-12 pb-3">
          <div className="mb-2 flex items-center gap-1" aria-hidden>
            {[false, true].map((reviewStep) => (
              <span
                key={String(reviewStep)}
                className={cn(
                  "h-1 rounded-full transition-[width,background-color] duration-300 ease-out",
                  Boolean(draft) === reviewStep ? "w-5 bg-foreground" : "w-1.5 bg-foreground/20",
                )}
              />
            ))}
          </div>
          <DialogTitle className="text-[15px] font-medium tracking-[-0.01em]">
            {draft ? t("bots.dialog.review") : t("bots.dialog.pickTemplate")}
          </DialogTitle>
        </DialogHeader>
        <DialogPanel className="max-h-[min(68vh,620px)] px-5 pt-1 pb-4">
          {business.data && isBusinessProfileEmpty(business.data) ? (
            <div className="mb-3 flex items-center gap-3 rounded-xl border border-[color:var(--color-border-light)] px-3 py-2.5">
              <p className="min-w-0 flex-1 text-[12px] leading-snug text-muted-foreground">
                {t("bots.business.emptyHint")}
              </p>
              <Button size="sm" variant="secondary" onClick={() => setProfileOpen(true)}>
                {t("bots.business.fillIn")}
              </Button>
            </div>
          ) : null}
          {draft ? (
            <>
              {preset ? (
                <BotPresetSetup
                  preset={preset}
                  routineIds={routineIds}
                  onRoutineIdsChange={setRoutineIds}
                />
              ) : null}
              <BotProfileForm value={draft} onChange={setDraft} />
            </>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                {card(null)}
                {BOT_PRESETS.map((preset) => card(preset))}
              </div>
              <Button variant="link" className="self-start px-0" onClick={props.onImport}>
                {t("bots.dialog.importLink")}
              </Button>
            </div>
          )}
        </DialogPanel>
        {draft ? (
          <DialogFooter className="flex-wrap px-5 pb-5">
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
            <Button disabled={!valid || creating} onClick={submit}>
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
