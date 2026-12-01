// FILE: BotsHomeScreen.tsx
// Purpose: The Bots page: my bots (most recently used first), "Start from a template", and the
//          New bot and Import entry points. Built for people who are not technical.
// Layer: UI component

import type { Bot } from "@djl/contracts";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { orderBotsByActivity } from "~/bots/botLogic";
import { BOT_PRESETS, type BotPreset } from "~/bots/botPresets";
import { Button } from "~/components/ui/button";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { useBots } from "~/lib/botsReactQuery";
import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";

import { BotAvatarTile } from "./BotAvatarTile";
import { BotMenu } from "./BotMenu";
import { ImportBotDialog } from "./ImportBotDialog";
import { NewBotDialog } from "./NewBotDialog";

const CARD_CLASS_NAME =
  "flex items-start gap-3 rounded-2xl border border-[color:var(--color-border-light)] p-4 text-left transition-[border-color,background-color,transform] duration-150 ease-out hover:border-[color:var(--color-border)] hover:bg-[var(--color-background-button-secondary-hover)]";

export function BotsHomeScreen() {
  const { t } = useTranslation("shell");
  const bots = useBots();
  const openBotChat = useOpenBotChat();
  const selectThreads = useMemo(() => createSidebarThreadSummariesSelector(), []);
  const threads = useStore(selectThreads);
  const ordered = useMemo(() => orderBotsByActivity(bots, threads), [bots, threads]);
  const [dialog, setDialog] = useState<{ preset: BotPreset | null; key: number } | null>(null);
  const [importing, setImporting] = useState(false);

  const openDialog = (preset: BotPreset | null) =>
    setDialog((current) => ({ preset, key: (current?.key ?? 0) + 1 }));
  const created = (bot: Bot) => {
    setDialog(null);
    setImporting(false);
    void openBotChat(bot);
  };

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-6 py-8">
        <header className="flex items-center justify-between gap-4">
          <h1 className="text-[22px] font-semibold tracking-[-0.02em]">{t("bots.title")}</h1>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setImporting(true)}>
              {t("bots.import")}
            </Button>
            <Button onClick={() => openDialog(null)}>{t("bots.newBot")}</Button>
          </div>
        </header>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">{t("bots.myBots")}</h2>
          {ordered.length === 0 ? (
            <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-[color:var(--color-border)] p-6">
              <p className="text-[15px] font-medium">{t("bots.emptyTitle")}</p>
              <p className="max-w-md text-[13px] text-muted-foreground">{t("bots.emptyBody")}</p>
              <Button size="sm" onClick={() => openDialog(null)}>
                {t("bots.newBot")}
              </Button>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ordered.map((bot) => (
                <li key={bot.id} className={CARD_CLASS_NAME}>
                  <BotAvatarTile avatar={bot.avatar} size="md" />
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-[14px] font-medium">{bot.name}</span>
                    <span className="line-clamp-2 text-[12px] text-muted-foreground">
                      {bot.description}
                    </span>
                  </div>
                  <Button size="sm" variant="secondary" onClick={() => void openBotChat(bot)}>
                    {t("bots.chat")}
                  </Button>
                  <BotMenu bot={bot} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">{t("bots.templates")}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {BOT_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={CARD_CLASS_NAME}
                onClick={() => openDialog(preset)}
              >
                <BotAvatarTile
                  avatar={{ emoji: preset.emoji, color: preset.color, image: null }}
                  size="md"
                />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[13px] font-medium">
                    {t(`bots.presets.${preset.id}.name`)}
                  </span>
                  <span className="text-[12px] leading-snug text-muted-foreground">
                    {t(`bots.presets.${preset.id}.description`)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
      {dialog ? (
        <NewBotDialog
          key={dialog.key}
          open
          initialPreset={dialog.preset}
          onOpenChange={(open) => (open ? undefined : setDialog(null))}
          onCreated={created}
          onImport={() => {
            setDialog(null);
            setImporting(true);
          }}
        />
      ) : null}
      <ImportBotDialog open={importing} onOpenChange={setImporting} onImported={created} />
    </div>
  );
}
