// FILE: BotsHomeScreen.tsx
// Purpose: The Bots page, "Your team" (spec D7): a card per bot with its living avatar, label,
//          live status, Chat and Call; a Templates tab with the bundled templates; and the
//          New bot and Import entry points. Built for people who are not technical.
// Layer: UI component

import type { Bot } from "@djl/contracts";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { isBotCallAvailable, useBotCallStore } from "~/bots/botCallStore";
import { orderBotsByActivity } from "~/bots/botLogic";
import { botStatusDotColor, describeBotStatus } from "~/bots/botPresence";
import { BOT_PRESETS, type BotPreset } from "~/bots/botPresets";
import { latestBotThreadSummary } from "~/bots/useBotPresence";
import { Button } from "~/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { useProviderStatusesForLocalConfig } from "~/hooks/useProviderStatusesForLocalConfig";
import { useBots } from "~/lib/botsReactQuery";
import { PhoneIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";
import type { SidebarThreadSummary } from "~/types";

import { BotAvatarTile } from "./BotAvatarTile";
import { BotMenu } from "./BotMenu";
import { BotPresenceAvatar } from "./BotPresenceAvatar";
import { ImportBotDialog } from "./ImportBotDialog";
import { NewBotDialog } from "./NewBotDialog";
import { NewBotGroupDialog } from "./NewBotGroupDialog";

const CARD_CLASS_NAME =
  "rounded-[14px] border border-[color:var(--color-border-light)] transition-[border-color,background-color] duration-150 ease-out hover:border-[color:var(--color-border)] motion-reduce:transition-none";

function BotCard(props: {
  readonly bot: Bot;
  readonly thread: SidebarThreadSummary | null;
  readonly canCall: boolean;
  readonly onChat: () => void;
  readonly onCall: () => void;
}) {
  const { t } = useTranslation("shell");
  const { bot } = props;
  const status = describeBotStatus(props.thread);
  return (
    <li data-testid="bot-card" className={cn(CARD_CLASS_NAME, "flex flex-col gap-5 p-5")}>
      <div className="flex items-start justify-between gap-3">
        {/* The status line below says what the bot is doing; the avatar's label would repeat it. */}
        <span aria-hidden="true" className="flex">
          <BotPresenceAvatar avatar={bot.avatar} presence={status.presence} size="lg" />
        </span>
        <BotMenu bot={bot} className="-mt-1 -mr-1.5" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[15px] leading-5 font-semibold tracking-[-0.01em]">
          {bot.name}
        </span>
        {bot.description ? (
          <span className="line-clamp-2 text-[13px] leading-[18px] text-muted-foreground">
            {bot.description}
          </span>
        ) : null}
        <span
          className={cn(
            "flex min-w-0 items-center gap-1.5 pt-1.5 text-[12px] leading-4",
            status.live ? "text-foreground/80" : "text-muted-foreground/80",
          )}
        >
          {status.live ? (
            <span
              aria-hidden="true"
              className="size-1.5 shrink-0 rounded-full"
              style={{
                backgroundColor: botStatusDotColor(status.presence, bot.avatar.color),
              }}
            />
          ) : null}
          <span className="truncate">{t(status.statusKey as never)}</span>
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="secondary" className="flex-1" onClick={props.onChat}>
          {t("bots.chat")}
        </Button>
        {props.canCall ? (
          <Button size="sm" variant="outline" className="flex-1 gap-1.5" onClick={props.onCall}>
            <PhoneIcon aria-hidden="true" className="size-3.5" />
            {t("bots.call.start")}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function BotsHomeScreen() {
  const { t } = useTranslation("shell");
  const bots = useBots();
  const openBotChat = useOpenBotChat();
  const canCall = isBotCallAvailable(useProviderStatusesForLocalConfig());
  const selectThreads = useMemo(() => createSidebarThreadSummariesSelector(), []);
  const threads = useStore(selectThreads);
  const ordered = useMemo(() => orderBotsByActivity(bots, threads), [bots, threads]);
  const [dialog, setDialog] = useState<{ preset: BotPreset | null; key: number } | null>(null);
  const [importing, setImporting] = useState(false);
  const [grouping, setGrouping] = useState(false);

  const openDialog = (preset: BotPreset | null) =>
    setDialog((current) => ({ preset, key: (current?.key ?? 0) + 1 }));
  const created = (bot: Bot) => {
    setDialog(null);
    setImporting(false);
    void openBotChat(bot);
  };
  const call = async (bot: Bot) => {
    const threadId = await openBotChat(bot);
    if (threadId) useBotCallStore.getState().open(threadId);
  };

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col overflow-y-auto">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-10">
        <header className="flex items-center justify-between gap-4">
          <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{t("bots.home.title")}</h1>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setImporting(true)}>
              {t("bots.import")}
            </Button>
            {bots.length >= 2 ? (
              <Button variant="outline" onClick={() => setGrouping(true)}>
                {t("bots.groups.newGroup")}
              </Button>
            ) : null}
            <Button onClick={() => openDialog(null)}>{t("bots.newBot")}</Button>
          </div>
        </header>

        <Tabs defaultValue="mine" className="gap-6">
          <TabsList variant="line" className="h-8 gap-4 px-0">
            <TabsTrigger value="mine" className="flex-none px-0">
              {t("bots.home.mine")}
            </TabsTrigger>
            <TabsTrigger value="templates" className="flex-none px-0">
              {t("bots.home.templates")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="mine">
            {ordered.length === 0 ? (
              <div className="flex flex-col items-center gap-3 rounded-[14px] border border-dashed border-[color:var(--color-border)] px-6 py-16 text-center">
                <p className="text-[16px] font-semibold">{t("bots.emptyTitle")}</p>
                <p className="max-w-sm text-[13px] leading-relaxed text-muted-foreground">
                  {t("bots.emptyBody")}
                </p>
                <Button className="mt-2" onClick={() => openDialog(null)}>
                  {t("bots.home.createFirst")}
                </Button>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {ordered.map((bot) => (
                  <BotCard
                    key={bot.id}
                    bot={bot}
                    thread={latestBotThreadSummary(threads, bot)}
                    canCall={canCall}
                    onChat={() => void openBotChat(bot)}
                    onCall={() => void call(bot)}
                  />
                ))}
              </ul>
            )}
          </TabsContent>

          <TabsContent value="templates">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {BOT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  data-testid="bot-template"
                  className={cn(
                    CARD_CLASS_NAME,
                    "flex items-start gap-3 p-4 text-left hover:bg-[var(--color-background-button-secondary-hover)]",
                  )}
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
          </TabsContent>
        </Tabs>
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
      {grouping ? <NewBotGroupDialog open onOpenChange={setGrouping} /> : null}
    </div>
  );
}
