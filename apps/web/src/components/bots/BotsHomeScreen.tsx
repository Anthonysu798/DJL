// FILE: BotsHomeScreen.tsx
// Purpose: The Bots page, "Your team" (spec D7): a card per bot with its living avatar, label,
//          live status, Chat and Call, under a "This week" strip of what the routines did; a
//          "Needs you" tab with the drafts bots asked to send; a
//          Templates tab with the bundled templates; a Gallery tab
//          with the online catalog (D18); and the New bot, Import and Business profile entry
//          points. Built for people who are not technical.
// Layer: UI component

import type { Bot, BotCatalogEntry } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { isBotCallAvailable, useBotCallStore } from "~/bots/botCallStore";
import { orderRoster } from "~/bots/botLogic";
import { type BotWeek, botWeekSummaries } from "~/bots/botResults";
import { botStatusDotColor, describeBotStatus } from "~/bots/botPresence";
import { BOT_PRESETS, type BotPreset } from "~/bots/botPresets";
import { latestBotThreadSummary } from "~/bots/useBotPresence";
import { Button } from "~/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { useProviderStatusesForLocalConfig } from "~/hooks/useProviderStatusesForLocalConfig";
import { useBotApprovals, useBots } from "~/lib/botsReactQuery";
import { useAutomations } from "~/routes/-automations.shared";
import { PhoneIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { ensureNativeApi } from "~/nativeApi";
import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";
import type { SidebarThreadSummary } from "~/types";

import { BotApprovalsPanel } from "./BotApprovalsPanel";
import { BotAvatarTile } from "./BotAvatarTile";
import { BotMenu } from "./BotMenu";
import { BotPresenceAvatar } from "./BotPresenceAvatar";
import { BusinessProfileDialog } from "./BusinessProfileDialog";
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

/** Per bot that ran a routine in the last seven days: how often, what needs a look, the latest headline. */
function ThisWeekStrip(props: { readonly weeks: readonly BotWeek[] }) {
  const { t } = useTranslation("shell");
  return (
    <section aria-label={t("bots.home.week.title")} className="flex flex-col gap-2.5">
      <h2 className="text-[13px] font-medium text-muted-foreground">{t("bots.home.week.title")}</h2>
      <ul className="flex gap-3 overflow-x-auto pb-1">
        {props.weeks.map((week) => (
          <li
            key={week.bot.id}
            className={cn(CARD_CLASS_NAME, "flex w-[260px] shrink-0 items-start gap-3 p-3")}
          >
            <BotAvatarTile avatar={week.bot.avatar} size="md" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-[13px] leading-5 font-medium">{week.bot.name}</span>
              <span className="text-[12px] leading-4 text-muted-foreground tabular-nums">
                {t("bots.home.week.runs", { count: week.runs })}
                {week.attention > 0 ? (
                  <>
                    {" · "}
                    <span className="font-medium text-warning-foreground">
                      {t("bots.home.week.attention", { count: week.attention })}
                    </span>
                  </>
                ) : null}
              </span>
              <span
                className={cn(
                  "line-clamp-2 pt-0.5 text-[12px] leading-4",
                  week.headline ? "text-foreground/80" : "text-muted-foreground/80",
                )}
              >
                {week.headline ?? t("bots.home.week.noHeadline")}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TemplateGrid(props: { readonly onPick: (preset: BotPreset) => void }) {
  const { t } = useTranslation("shell");
  return (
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
          onClick={() => props.onPick(preset)}
        >
          <BotAvatarTile
            avatar={{
              emoji: preset.emoji,
              color: preset.color,
              image: null,
              mascot: preset.mascot,
            }}
            size="md"
          />
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[13px] font-medium">{t(`bots.presets.${preset.id}.name`)}</span>
            <span className="text-[12px] leading-snug text-muted-foreground">
              {t(`bots.presets.${preset.id}.description`)}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

// Catalog text comes from strangers: it is only ever rendered as React text, never as HTML.
function GalleryCard(props: { readonly entry: BotCatalogEntry; readonly onAdd: () => void }) {
  const { t } = useTranslation("shell");
  const { entry } = props;
  return (
    <li data-testid="bot-gallery-entry" className={cn(CARD_CLASS_NAME, "flex flex-col gap-4 p-4")}>
      <div className="flex min-w-0 items-start gap-3">
        <BotAvatarTile avatar={{ emoji: entry.emoji, color: entry.color, image: null }} size="md" />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="truncate text-[13px] font-medium">{entry.name}</span>
          {entry.description ? (
            <span className="line-clamp-2 text-[12px] leading-snug text-muted-foreground">
              {entry.description}
            </span>
          ) : null}
        </span>
      </div>
      <div className="mt-auto flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-[12px] text-muted-foreground/80">
          {t("bots.gallery.by", { author: entry.author })}
        </span>
        <Button
          size="sm"
          variant="secondary"
          aria-label={t("bots.gallery.addNamed", { name: entry.name })}
          onClick={props.onAdd}
        >
          {t("bots.gallery.add")}
        </Button>
      </div>
    </li>
  );
}

function GalleryNotice(props: { readonly title: string; readonly body: string }) {
  return (
    <div
      role="status"
      className="flex flex-col gap-1 rounded-[14px] border border-dashed border-[color:var(--color-border)] px-5 py-4"
    >
      <p className="text-[13px] font-medium">{props.title}</p>
      <p className="text-[12px] leading-snug text-muted-foreground">{props.body}</p>
    </div>
  );
}

function BotGallery(props: {
  readonly onAdd: (entry: BotCatalogEntry) => void;
  readonly onTemplate: (preset: BotPreset) => void;
}) {
  const { t } = useTranslation("shell");
  const catalog = useQuery({
    queryKey: ["bots", "catalog"],
    queryFn: () => ensureNativeApi().bots.fetchCatalog(),
    staleTime: 10 * 60_000,
    retry: false,
  });
  const [category, setCategory] = useState<string | null>(null);
  const entries = useMemo(() => catalog.data?.bots ?? [], [catalog.data]);
  const categories = useMemo(() => [...new Set(entries.map((entry) => entry.category))], [entries]);
  const shown = category ? entries.filter((entry) => entry.category === category) : entries;

  if (catalog.isPending) {
    return <p className="text-[13px] text-muted-foreground">{t("bots.gallery.loading")}</p>;
  }
  if (catalog.isError || entries.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <GalleryNotice
          title={catalog.isError ? t("bots.gallery.unreachable") : t("bots.gallery.empty")}
          body={t("bots.gallery.templatesInstead")}
        />
        <TemplateGrid onPick={props.onTemplate} />
      </div>
    );
  }
  const chip = (value: string | null, label: string) => (
    <button
      key={value ?? ""}
      type="button"
      aria-pressed={category === value}
      className={cn(
        "h-7 shrink-0 rounded-full border px-3 text-[12px] transition-colors duration-150 ease-out motion-reduce:transition-none",
        category === value
          ? "border-transparent bg-foreground text-background"
          : "border-[color:var(--color-border-light)] text-muted-foreground hover:border-[color:var(--color-border)] hover:text-foreground",
      )}
      onClick={() => setCategory(value)}
    >
      {label}
    </button>
  );
  return (
    <div className="flex flex-col gap-4">
      {categories.length > 1 ? (
        <div
          role="group"
          aria-label={t("bots.gallery.categories")}
          className="flex flex-wrap items-center gap-2"
        >
          {chip(null, t("bots.gallery.all"))}
          {categories.map((name) => chip(name, name))}
        </div>
      ) : null}
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((entry) => (
          <GalleryCard key={entry.id} entry={entry} onAdd={() => props.onAdd(entry)} />
        ))}
      </ul>
    </div>
  );
}

export function BotsHomeScreen() {
  const { t } = useTranslation("shell");
  const bots = useBots();
  const openBotChat = useOpenBotChat();
  const canCall = isBotCallAvailable(useProviderStatusesForLocalConfig());
  const selectThreads = useMemo(() => createSidebarThreadSummariesSelector(), []);
  const threads = useStore(selectThreads);
  // The roster's order: pinned first, hidden last.
  const ordered = useMemo(() => {
    const roster = orderRoster(bots, threads);
    return [...roster.pinned, ...roster.others, ...roster.hidden];
  }, [bots, threads]);
  const automations = useAutomations().data;
  const weeks = useMemo(
    () => botWeekSummaries(ordered, automations.definitions, automations.runs, new Date()),
    [ordered, automations],
  );
  const approvals = useBotApprovals();
  const pendingApprovals = approvals.filter((approval) => approval.status === "pending").length;
  const [dialog, setDialog] = useState<{ preset: BotPreset | null; key: number } | null>(null);
  const [importing, setImporting] = useState(false);
  // A gallery entry's link; the import dialog remounts on it so it starts fresh.
  const [importLink, setImportLink] = useState<string | null>(null);
  const [grouping, setGrouping] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const openDialog = (preset: BotPreset | null) =>
    setDialog((current) => ({ preset, key: (current?.key ?? 0) + 1 }));
  const created = (bot: Bot) => {
    setDialog(null);
    setImporting(false);
    setImportLink(null);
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
            <Button variant="outline" onClick={() => setProfileOpen(true)}>
              {t("bots.business.title")}
            </Button>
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
            <TabsTrigger value="needs" className="flex-none gap-1.5 px-0">
              {t("bots.approvals.tab")}
              {pendingApprovals > 0 ? (
                <span className="min-w-4 rounded-full bg-foreground px-1.5 text-[11px] leading-4 font-medium text-background tabular-nums">
                  {pendingApprovals}
                </span>
              ) : null}
            </TabsTrigger>
            <TabsTrigger value="templates" className="flex-none px-0">
              {t("bots.home.templates")}
            </TabsTrigger>
            <TabsTrigger value="gallery" className="flex-none px-0">
              {t("bots.gallery.tab")}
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
              <div className="flex flex-col gap-6">
                {weeks.length > 0 ? <ThisWeekStrip weeks={weeks} /> : null}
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
              </div>
            )}
          </TabsContent>

          <TabsContent value="needs">
            <BotApprovalsPanel approvals={approvals} bots={bots} />
          </TabsContent>

          <TabsContent value="templates">
            <TemplateGrid onPick={openDialog} />
          </TabsContent>

          <TabsContent value="gallery">
            <BotGallery
              onTemplate={openDialog}
              onAdd={(entry) => {
                setImportLink(entry.url);
                setImporting(true);
              }}
            />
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
      <ImportBotDialog
        key={importLink ?? "import"}
        open={importing}
        {...(importLink ? { initialLink: importLink } : {})}
        onOpenChange={(open) => {
          setImporting(open);
          if (!open) setImportLink(null);
        }}
        onImported={created}
      />
      {grouping ? <NewBotGroupDialog open onOpenChange={setGrouping} /> : null}
      {profileOpen ? <BusinessProfileDialog open onOpenChange={setProfileOpen} /> : null}
    </div>
  );
}
