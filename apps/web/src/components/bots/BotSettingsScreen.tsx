// FILE: BotSettingsScreen.tsx
// Purpose: A DJL Bot's settings page: profile, AI, thinking, computer use and skills (one form),
//          its soul (changes apply to new chats) and its memory, plus Chat, Share and the bot
//          menu. Changes save together from a sticky bar; memory saves on its own.
// Layer: UI component

import type { Bot, BotCreateInput, BotId, BotUpdateInput } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { validateBotDraft } from "~/bots/botLogic";
import { Button } from "~/components/ui/button";
import { Textarea } from "~/components/ui/textarea";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { botHomeQueryOptions, botsListQueryOptions, useBotMutations } from "~/lib/botsReactQuery";

import { BotAvatarTile } from "./BotAvatarTile";
import { BotMenu } from "./BotMenu";
import { BotProfileForm } from "./BotProfileForm";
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
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    setDraft(original);
  }, [original]);
  useEffect(() => {
    setMemory(homeQuery.data?.memory ?? null);
  }, [homeQuery.data?.memory]);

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
    try {
      await update(changedFields(original, draft, bot.id));
      await homeQuery.refetch();
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 py-8">
        <header className="flex items-center gap-4">
          <BotAvatarTile avatar={draft.avatar} size="lg" />
          <h1 className="min-w-0 flex-1 truncate text-[22px] font-semibold tracking-[-0.02em]">
            {bot.name}
          </h1>
          <Button variant="secondary" onClick={() => void openBotChat(bot)}>
            {t("bots.chat")}
          </Button>
          <Button variant="outline" onClick={() => setSharing(true)}>
            {t("bots.share")}
          </Button>
          <BotMenu bot={bot} onDeleted={() => void navigate({ to: "/bots" })} />
        </header>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            {t("bots.settingsPage.profile")}
          </h2>
          <BotProfileForm
            value={draft}
            showSoul={false}
            onChange={(next) => {
              setSaved(false);
              setDraft(next);
            }}
          />
        </section>

        <section className="flex flex-col gap-2">
          <label htmlFor={soulId} className="text-sm font-medium">
            {t("bots.form.soul")}
          </label>
          <Textarea
            id={soulId}
            rows={12}
            value={draft.soul}
            className="font-mono text-[13px]"
            onChange={(event) => {
              setSaved(false);
              setDraft({ ...draft, soul: event.target.value });
            }}
          />
          <p className="text-xs text-muted-foreground">
            {t("bots.form.soulHint", { name: bot.name })} {t("bots.settingsPage.appliesToNewChats")}
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <label htmlFor={memoryId} className="text-sm font-medium">
            {t("bots.settingsPage.memory")}
          </label>
          <Textarea
            id={memoryId}
            rows={8}
            value={memory ?? ""}
            className="font-mono text-[13px]"
            onChange={(event) => setMemory(event.target.value)}
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {t("bots.settingsPage.memoryHint", { name: bot.name })}
            </p>
            <Button
              size="sm"
              variant="outline"
              disabled={!memoryDirty}
              onClick={() => void writeMemory({ botId: bot.id, memory: memory ?? "" })}
            >
              {t("bots.settingsPage.saveMemory")}
            </Button>
          </div>
        </section>
      </div>

      {dirty || saved ? (
        <div className="sticky bottom-0 border-t bg-background/90 px-6 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center justify-end gap-2">
            {saved && !dirty ? (
              <span className="text-sm text-muted-foreground">{t("bots.settingsPage.saved")}</span>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setDraft(original)}>
                  {t("bots.settingsPage.discard")}
                </Button>
                <Button disabled={!valid || saving} onClick={() => void save()}>
                  {t("bots.settingsPage.save")}
                </Button>
              </>
            )}
          </div>
        </div>
      ) : null}
      {sharing ? <ShareBotDialog bot={bot} open onOpenChange={setSharing} /> : null}
    </div>
  );
}
