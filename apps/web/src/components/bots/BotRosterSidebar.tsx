// FILE: BotRosterSidebar.tsx
// Purpose: The sidebar in bots mode (spec D1/D2): every bot as a contact row with its living
//          avatar, last activity, live status, and an unread dot or needs-attention badge.
//          Pinned bots first, hidden bots folded away at the bottom; Search and "+" on top;
//          Mod+1..9 opens the nth visible bot.
// Layer: UI component

import type { Bot } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { orderRoster, pickLatestBotThread } from "~/bots/botLogic";
import { type BotPresence, botPresenceLabelKey, deriveBotPresence } from "~/bots/botPresence";
import { SidebarIconButton } from "~/components/SidebarIconButton";
import { Button } from "~/components/ui/button";
import { DisclosureChevron } from "~/components/ui/DisclosureChevron";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "~/components/ui/menu";
import { SearchInput } from "~/components/ui/search-input";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { useSelectedLocale } from "~/i18n/intl";
import { resolveShortcutCommand, threadJumpIndexFromCommand } from "~/keybindings";
import { useBots } from "~/lib/botsReactQuery";
import { PlusIcon } from "~/lib/icons";
import { formatRelativeTime } from "~/lib/relativeTime";
import { serverConfigQueryOptions } from "~/lib/serverReactQuery";
import { isTerminalFocused } from "~/lib/terminalFocus";
import { cn } from "~/lib/utils";
import {
  SIDEBAR_ROW_ACTIVE_CLASS_NAME,
  SIDEBAR_ROW_FOCUS_CLASS_NAME,
  SIDEBAR_ROW_HOVER_CLASS_NAME,
  SIDEBAR_SECTION_LABEL_CLASS_NAME,
} from "~/sidebarRowStyles";
import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";
import type { SidebarThreadSummary } from "~/types";

import { BotMenu } from "./BotMenu";
import { BotPresenceAvatar } from "./BotPresenceAvatar";
import { ImportBotDialog } from "./ImportBotDialog";
import { NewBotDialog } from "./NewBotDialog";

const LIVE_PRESENCE: ReadonlySet<BotPresence> = new Set([
  "waiting",
  "blocked",
  "working",
  "thinking",
]);

function hasUnreadReply(thread: SidebarThreadSummary): boolean {
  const completedAt = thread.latestTurn?.completedAt;
  if (!completedAt) return false;
  return !thread.lastVisitedAt || Date.parse(completedAt) > Date.parse(thread.lastVisitedAt);
}

function matchesQuery(bot: Bot, query: string): boolean {
  return bot.name.toLowerCase().includes(query) || bot.description.toLowerCase().includes(query);
}

interface RowModel {
  readonly bot: Bot;
  readonly presence: BotPresence;
  readonly status: string;
  readonly live: boolean;
  readonly time: string | null;
  readonly attention: boolean;
  readonly unread: boolean;
}

export function BotRosterSidebar(props: { readonly activeProjectId?: string | null } = {}) {
  const { t } = useTranslation("shell");
  const navigate = useNavigate();
  const locale = useSelectedLocale();
  const bots = useBots();
  const openBotChat = useOpenBotChat();
  const selectThreads = useMemo(() => createSidebarThreadSummariesSelector(), []);
  const threads = useStore(selectThreads);
  const { data: keybindings } = useQuery({
    ...serverConfigQueryOptions(),
    select: (config) => config.keybindings,
  });
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<"new" | "import" | null>(null);
  const [menuBotId, setMenuBotId] = useState<string | null>(null);
  const [hiddenOpen, setHiddenOpen] = useState(() =>
    bots.some((bot) => bot.hidden && bot.projectId === props.activeProjectId),
  );

  const roster = useMemo(() => {
    const ordered = orderRoster(bots, threads);
    const needle = query.trim().toLowerCase();
    if (!needle) return ordered;
    return {
      pinned: ordered.pinned.filter((bot) => matchesQuery(bot, needle)),
      others: ordered.others.filter((bot) => matchesQuery(bot, needle)),
      hidden: ordered.hidden.filter((bot) => matchesQuery(bot, needle)),
    };
  }, [bots, threads, query]);

  const rowFor = useMemo(() => {
    const summaryById = new Map(threads.map((thread) => [thread.id, thread] as const));
    return (bot: Bot): RowModel => {
      const latestId = pickLatestBotThread(threads, bot.projectId);
      const thread = latestId ? (summaryById.get(latestId) ?? null) : null;
      const presence = deriveBotPresence(thread);
      const live = LIVE_PRESENCE.has(presence);
      const attention = presence === "waiting";
      const status =
        attention && thread?.hasPendingApprovals
          ? t("bots.roster.waitingApproval")
          : live
            ? t(botPresenceLabelKey(presence) as never)
            : bot.description ||
              (thread ? t(botPresenceLabelKey(presence) as never) : t("bots.roster.noChats"));
      return {
        bot,
        presence,
        status: String(status),
        live,
        time: thread ? formatRelativeTime(thread.updatedAt ?? thread.createdAt, locale) : null,
        attention,
        unread: !attention && thread !== null && hasUnreadReply(thread),
      };
    };
  }, [threads, locale, t]);

  // Mod+1..9 open the nth visible bot. The same commands jump between chats elsewhere; the
  // Sidebar leaves them to the roster while bots mode is on.
  const jumpTargets = useMemo(() => [...roster.pinned, ...roster.others], [roster]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      const command = resolveShortcutCommand(event, keybindings ?? [], {
        context: { terminalFocus: isTerminalFocused() },
      });
      const index = threadJumpIndexFromCommand(command ?? "");
      if (index === null) return;
      event.preventDefault();
      event.stopPropagation();
      const target = jumpTargets[index];
      if (target) void openBotChat(target);
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, [jumpTargets, keybindings, openBotChat]);

  const created = (bot: Bot) => {
    setDialog(null);
    void openBotChat(bot);
  };

  const renderRow = (model: RowModel) => {
    const { bot } = model;
    const active = props.activeProjectId === bot.projectId;
    return (
      <li key={bot.id} data-testid="bot-roster-item" className="group/bot-row relative">
        <button
          type="button"
          data-testid="bot-roster-row"
          aria-current={active ? "page" : undefined}
          onClick={() => void openBotChat(bot)}
          onContextMenu={(event) => {
            event.preventDefault();
            setMenuBotId(bot.id);
          }}
          className={cn(
            "flex h-11 w-full items-center gap-2.5 rounded-lg pr-2 pl-1.5 text-left motion-reduce:transition-none",
            SIDEBAR_ROW_FOCUS_CLASS_NAME,
            active ? SIDEBAR_ROW_ACTIVE_CLASS_NAME : SIDEBAR_ROW_HOVER_CLASS_NAME,
          )}
        >
          {/* The row's own text says who this is and what it is doing; the avatar's status
              label would only repeat it to a screen reader. */}
          <span aria-hidden="true" className="flex shrink-0">
            <BotPresenceAvatar avatar={bot.avatar} presence={model.presence} size="md" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="min-w-0 flex-1 truncate text-[13px] leading-[18px] font-semibold text-foreground">
                {bot.name}
              </span>
              {model.time ? (
                <span className="shrink-0 text-[11px] leading-[18px] text-muted-foreground/70 tabular-nums transition-opacity group-focus-within/bot-row:opacity-0 group-hover/bot-row:opacity-0 motion-reduce:transition-none">
                  {model.time}
                </span>
              ) : null}
            </span>
            <span className="flex min-w-0 items-center gap-2">
              <span
                className={cn(
                  "min-w-0 flex-1 truncate text-[12px] leading-4",
                  model.live ? "text-foreground/80" : "text-muted-foreground/79",
                )}
              >
                {model.status}
              </span>
              {model.attention ? (
                <span
                  data-testid="bot-roster-attention"
                  aria-hidden="true"
                  className="inline-flex size-4 shrink-0 items-center justify-center rounded-full bg-warning text-[10px] leading-none font-bold text-white"
                >
                  !
                </span>
              ) : model.unread ? (
                <span
                  data-testid="bot-roster-unread"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: bot.avatar.color }}
                >
                  <span className="sr-only">{t("bots.roster.unread")}</span>
                </span>
              ) : null}
            </span>
          </span>
        </button>
        <div className="absolute top-1 right-1 opacity-0 transition-opacity group-focus-within/bot-row:opacity-100 group-hover/bot-row:opacity-100 motion-reduce:transition-none has-[[aria-expanded=true]]:opacity-100">
          <BotMenu
            bot={bot}
            className="size-6"
            open={menuBotId === bot.id}
            onOpenChange={(open) => setMenuBotId(open ? bot.id : null)}
            onDeleted={() => {
              if (active) void navigate({ to: "/bots" });
            }}
          />
        </div>
      </li>
    );
  };

  const sectionLabel = (label: string) => (
    <div className={cn(SIDEBAR_SECTION_LABEL_CLASS_NAME, "flex h-7 items-center px-2")}>
      {label}
    </div>
  );
  const nothingFound =
    bots.length > 0 && roster.pinned.length + roster.others.length + roster.hidden.length === 0;
  const hiddenExpanded = hiddenOpen || query.trim() !== "";

  return (
    <div className="flex flex-col px-1.5 pt-1 pb-2">
      <div className="flex items-center gap-1.5 px-0.5 pb-1.5">
        <div className="min-w-0 flex-1">
          <SearchInput
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("bots.roster.search")}
            aria-label={t("bots.roster.search")}
          />
        </div>
        <Menu>
          <SidebarIconButton
            render={<MenuTrigger />}
            icon={PlusIcon}
            label={t("bots.roster.add")}
            tooltip={t("bots.roster.add")}
            tooltipSide="bottom"
          />
          <MenuPopup align="end" side="bottom">
            <MenuItem onClick={() => setDialog("new")}>{t("bots.newBot")}</MenuItem>
            <MenuItem onClick={() => setDialog("import")}>{t("bots.dialog.importLink")}</MenuItem>
          </MenuPopup>
        </Menu>
      </div>

      {bots.length === 0 ? (
        <div className="flex flex-col items-start gap-2 px-2 pt-3">
          <p className="text-[13px] font-medium text-foreground">{t("bots.emptyTitle")}</p>
          <p className="text-[12px] leading-snug text-muted-foreground">{t("bots.emptyBody")}</p>
          <Button size="xs" variant="outline" onClick={() => setDialog("new")}>
            {t("bots.newBot")}
          </Button>
        </div>
      ) : null}
      {nothingFound ? (
        <p className="px-2 pt-3 text-[12px] text-muted-foreground">{t("bots.roster.noMatches")}</p>
      ) : null}

      {roster.pinned.length > 0 ? (
        <section className="pb-1.5">
          {sectionLabel(t("bots.roster.pinned"))}
          <ul className="flex flex-col gap-0.5">
            {roster.pinned.map((bot) => renderRow(rowFor(bot)))}
          </ul>
        </section>
      ) : null}
      {roster.others.length > 0 ? (
        <section className="pb-1.5">
          {roster.pinned.length > 0 ? sectionLabel(t("bots.title")) : null}
          <ul className="flex flex-col gap-0.5">
            {roster.others.map((bot) => renderRow(rowFor(bot)))}
          </ul>
        </section>
      ) : null}
      {roster.hidden.length > 0 ? (
        <section className="pt-1">
          <button
            type="button"
            aria-expanded={hiddenExpanded}
            onClick={() => setHiddenOpen((open) => !open)}
            className={cn(
              SIDEBAR_SECTION_LABEL_CLASS_NAME,
              SIDEBAR_ROW_FOCUS_CLASS_NAME,
              SIDEBAR_ROW_HOVER_CLASS_NAME,
              "flex h-7 w-full items-center gap-1 rounded-md px-2 text-left",
            )}
          >
            <span>{t("bots.roster.hidden")}</span>
            <span className="tabular-nums">{roster.hidden.length}</span>
            <DisclosureChevron open={hiddenExpanded} className="size-3" />
          </button>
          {hiddenExpanded ? (
            <ul className="flex flex-col gap-0.5">
              {roster.hidden.map((bot) => renderRow(rowFor(bot)))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {dialog === "new" ? (
        <NewBotDialog
          open
          onOpenChange={(open) => (open ? undefined : setDialog(null))}
          onCreated={created}
          onImport={() => setDialog("import")}
        />
      ) : null}
      <ImportBotDialog
        open={dialog === "import"}
        onOpenChange={(open) => setDialog(open ? "import" : null)}
        onImported={created}
      />
    </div>
  );
}
