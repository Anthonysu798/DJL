// FILE: BotSettingsScreen.tsx
// Purpose: A DJL Buddy's settings page: the buddy itself in a sticky studio panel (live, its look
//          picked inline, with Chat, Share and the menu) beside its profile, soul (changes apply
//          to new chats) and memory. Changes save together from a floating bar that appears only
//          when something changed; memory saves on its own.
// Layer: UI component

import {
  BOT_SOUL_MAX_CHARS,
  type Bot,
  type BotCreateInput,
  type BotId,
  type BotUpdateInput,
} from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { normalizeBotDraft, validateBotDraft } from "~/bots/botLogic";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { CheckIcon, MessageCircleIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { botHomeQueryOptions, botsListQueryOptions, useBotMutations } from "~/lib/botsReactQuery";

import { APP_TRANSLUCENT_POPUP_SURFACE_CLASS_NAME } from "../chat/composerPickerStyles";
import { BotMenu } from "./BotMenu";
import { BUDDY_FIELD_CLASS_NAME, BotProfileForm } from "./BotProfileForm";
import { BUDDY_EASE, BuddyLookPicker, BuddyStage } from "./BuddyStudio";
import { ShareBotDialog } from "./ShareBotDialog";

const draftFromBot = (bot: Bot, soul: string): BotCreateInput => ({
  name: bot.name,
  description: bot.description,
  avatar: bot.avatar,
  soul,
  modelSelection: bot.modelSelection,
  computerUse: bot.computerUse,
  skills: bot.skills,
  starters: bot.starters,
});

/** Only the fields that changed, so a save never rewrites what the person did not touch. */
function changedFields(
  original: BotCreateInput,
  next: BotCreateInput,
  botId: BotId,
): BotUpdateInput {
  const patch: Record<string, unknown> = { botId };
  for (const key of Object.keys(next) as (keyof BotCreateInput)[]) {
    if (JSON.stringify(next[key]) !== JSON.stringify(original[key])) patch[key] = next[key];
  }
  return patch as BotUpdateInput;
}

export function BotSettingsScreen(props: { readonly botId: BotId }) {
  const { t } = useTranslation("shell");
  const navigate = useNavigate();
  const openBotChat = useOpenBotChat();
  const { update, writeMemory } = useBotMutations();
  const listQuery = useQuery(botsListQueryOptions());
  const bot = listQuery.data?.bots.find((entry) => entry.id === props.botId) ?? null;
  const homeQuery = useQuery({ ...botHomeQueryOptions(props.botId), enabled: bot !== null });
  const soulId = useId();
  const memoryId = useId();

  const original = useMemo(
    () => (bot && homeQuery.data ? draftFromBot(bot, homeQuery.data.soul) : null),
    [bot, homeQuery.data],
  );
  const [draft, setDraft] = useState<BotCreateInput | null>(null);
  const [memory, setMemory] = useState<string | null>(null);
  // Which bot the editable copies belong to. They are filled once per bot and then change only
  // through this page, so a refetch (the bot writing MEMORY.md, saving memory, window focus)
  // never throws away an edit the person has not saved.
  const [draftFor, setDraftFor] = useState<BotId | null>(null);
  const [memoryFor, setMemoryFor] = useState<BotId | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [memoryFailed, setMemoryFailed] = useState(false);
  const [sharing, setSharing] = useState(false);
  const reduceMotion = useReducedMotion() ?? false;

  useEffect(() => {
    if (original && draftFor !== props.botId) {
      setDraft(original);
      setDraftFor(props.botId);
    }
  }, [original, draftFor, props.botId]);
  useEffect(() => {
    if (homeQuery.data && memoryFor !== props.botId) {
      setMemory(homeQuery.data.memory);
      setMemoryFor(props.botId);
    }
  }, [homeQuery.data, memoryFor, props.botId]);

  if (listQuery.isSuccess && !bot) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3">
        <p className="text-[15px]">{t("bots.notFound")}</p>
        <Button variant="outline" onClick={() => void navigate({ to: "/bots" })}>
          {t("bots.backToBots")}
        </Button>
      </div>
    );
  }
  if (!bot || !draft || !original) return null;

  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  const valid = Object.keys(validateBotDraft(draft)).length === 0;
  const memoryDirty = memory !== null && memory !== homeQuery.data?.memory;

  const save = async () => {
    setSaving(true);
    setSaveFailed(false);
    try {
      const next = normalizeBotDraft(draft);
      await update(changedFields(original, next, bot.id));
      setDraft(next);
      await homeQuery.refetch();
      setSaved(true);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const saveMemory = async () => {
    setMemoryFailed(false);
    try {
      const home = await writeMemory({ botId: bot.id, memory: memory ?? "" });
      setMemory(home.memory);
    } catch {
      setMemoryFailed(true);
    }
  };

  const showBar = dirty || saved || saveFailed;
  const setDraftAndUnsave = (next: BotCreateInput) => {
    setSaved(false);
    setDraft(next);
  };

  return (
    <div className="buddy-scroll flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-8 px-6 pt-8 pb-28 lg:grid-cols-[288px_minmax(0,1fr)] lg:gap-12">
        <aside className="flex flex-col gap-4 lg:sticky lg:top-8 lg:self-start">
          <div className="flex flex-col gap-4 rounded-[18px] border border-[color:var(--color-border-light)] p-4">
            <BuddyStage
              avatar={draft.avatar}
              name={draft.name.trim() || bot.name}
              description={draft.description}
              className="px-0 pt-3 pb-0"
            />
            <h1 className="sr-only">{bot.name}</h1>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void openBotChat(bot)}
                className="group/chat flex h-9 flex-1 items-center justify-center gap-2 rounded-[10px] bg-foreground text-[13px] font-medium text-background outline-none transition-[opacity,transform] duration-150 ease-out hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.98]"
              >
                <MessageCircleIcon aria-hidden="true" className="size-4" />
                {t("bots.chat")}
              </button>
              <Button
                variant="outline"
                className="h-9 rounded-[10px]"
                onClick={() => setSharing(true)}
              >
                {t("bots.share")}
              </Button>
              <BotMenu bot={bot} onDeleted={() => void navigate({ to: "/bots" })} />
            </div>
          </div>
          <div className="rounded-[18px] border border-[color:var(--color-border-light)] p-4">
            <BuddyLookPicker
              value={draft.avatar}
              onChange={(avatar) => setDraftAndUnsave({ ...draft, avatar })}
            />
          </div>
        </aside>

        <div className="flex min-w-0 flex-col gap-10">
          <section className="flex flex-col gap-5">
            <h2 className="text-[15px] font-medium tracking-[-0.01em]">
              {t("bots.settingsPage.profile")}
            </h2>
            <BotProfileForm
              value={draft}
              showSoul={false}
              hideAvatar
              onChange={setDraftAndUnsave}
            />
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <label htmlFor={soulId} className="text-[15px] font-medium tracking-[-0.01em]">
                {t("bots.form.soul")}
              </label>
              <span className="text-[11.5px] tabular-nums text-muted-foreground/80">
                {draft.soul.length.toLocaleString()}/{BOT_SOUL_MAX_CHARS.toLocaleString()}
              </span>
            </div>
            <Textarea
              id={soulId}
              rows={12}
              value={draft.soul}
              className={cn(
                BUDDY_FIELD_CLASS_NAME,
                "bg-[var(--dock-fill)]/40 dark:bg-[var(--dock-fill)]/40 [&_textarea]:px-3.5 [&_textarea]:py-3 [&_textarea]:leading-[22px]",
              )}
              onChange={(event) => setDraftAndUnsave({ ...draft, soul: event.target.value })}
            />
            <p className="text-[12px] leading-[17px] text-muted-foreground">
              {t("bots.form.soulHint", { name: bot.name })}{" "}
              {t("bots.settingsPage.appliesToNewChats")}
            </p>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor={memoryId} className="text-[15px] font-medium tracking-[-0.01em]">
                {t("bots.settingsPage.memory")}
              </label>
              <Button
                size="sm"
                variant="outline"
                className="rounded-[9px]"
                disabled={!memoryDirty}
                onClick={() => void saveMemory()}
              >
                {t("bots.settingsPage.saveMemory")}
              </Button>
            </div>
            <Textarea
              id={memoryId}
              rows={8}
              value={memory ?? ""}
              className={cn(
                BUDDY_FIELD_CLASS_NAME,
                "[&_textarea]:px-3.5 [&_textarea]:py-3 [&_textarea]:leading-[22px]",
              )}
              onChange={(event) => setMemory(event.target.value)}
            />
            <p
              className={cn(
                "text-[12px] leading-[17px]",
                memoryFailed ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {memoryFailed
                ? t("bots.saveFailed")
                : t("bots.settingsPage.memoryHint", { name: bot.name })}
            </p>
          </section>
        </div>
      </div>

      <AnimatePresence>
        {showBar ? (
          <motion.div
            key="save-bar"
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
            transition={{ duration: 0.28, ease: BUDDY_EASE }}
            className="pointer-events-none sticky bottom-5 z-10 flex justify-center px-6"
          >
            <div
              className={cn(
                APP_TRANSLUCENT_POPUP_SURFACE_CLASS_NAME,
                "pointer-events-auto flex items-center gap-2 py-1.5 pr-1.5 pl-4",
              )}
            >
              {saveFailed ? (
                <span role="alert" className="mr-2 text-[13px] text-destructive">
                  {t("bots.saveFailed")}
                </span>
              ) : null}
              {saved && !dirty && !saveFailed ? (
                <span className="flex items-center gap-2 pr-2.5 text-[13px] text-muted-foreground">
                  <CheckIcon aria-hidden className="size-4 text-foreground" />
                  {t("bots.settingsPage.saved")}
                </span>
              ) : (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setDraft(original)}>
                    {t("bots.settingsPage.discard")}
                  </Button>
                  <Button size="sm" disabled={!valid || saving} onClick={() => void save()}>
                    {t("bots.settingsPage.save")}
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {sharing ? <ShareBotDialog bot={bot} open onOpenChange={setSharing} /> : null}
    </div>
  );
}
