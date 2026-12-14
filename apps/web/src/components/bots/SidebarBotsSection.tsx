// FILE: SidebarBotsSection.tsx
// Purpose: The sidebar's Bots list: up to eight bots, pinned first, then most recently used,
//          like chat contacts; hidden bots stay out. A row opens the bot's latest chat; "+"
//          makes a new bot; "All bots" opens the Bots page. Renders nothing until the person
//          has a bot.
// Layer: UI component

import type { Bot } from "@djl/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { orderRoster } from "~/bots/botLogic";
import { useBotPresence } from "~/bots/useBotPresence";
import { SidebarIconButton } from "~/components/SidebarIconButton";
import { SidebarSectionToolbar } from "~/components/SidebarSectionToolbar";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { useBots } from "~/lib/botsReactQuery";
import { PlusIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import {
  SIDEBAR_ROW_HOVER_CLASS_NAME,
  SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME,
  SIDEBAR_SECTION_LABEL_CLASS_NAME,
} from "~/sidebarRowStyles";
import { useStore } from "~/store";
import { createSidebarThreadSummariesSelector } from "~/storeSelectors";

import { BotAvatarTile } from "./BotAvatarTile";
import { BotMenu } from "./BotMenu";
import { BuddyStatusTip } from "./BuddyStatusTip";
import { NewBotDialog } from "./NewBotDialog";

const SIDEBAR_BOTS_LIMIT = 8;

/**
 * One buddy in the sidebar. The buddy acts out what it is doing, and hovering a busy one says
 * which step it is on.
 */
function SidebarBuddyRow(props: {
  readonly bot: Bot;
  readonly active: boolean;
  readonly onOpen: () => void;
  readonly onDeleted: () => void;
}) {
  const { bot } = props;
  const presence = useBotPresence(bot);
  return (
    <li className="group/bot-row relative">
      <BuddyStatusTip bot={bot} presence={presence}>
        <button
          type="button"
          data-testid="sidebar-bot-row"
          data-presence={presence}
          aria-label={bot.name}
          aria-current={props.active ? "page" : undefined}
          onClick={props.onOpen}
          className={cn(
            "flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left",
            SIDEBAR_ROW_HOVER_CLASS_NAME,
            props.active && "bg-[var(--color-background-button-secondary-hover)]",
          )}
        >
          <BotAvatarTile avatar={bot.avatar} size="sm" state={presence} />
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[length:var(--app-font-size-ui,13px)]",
              SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME,
            )}
          >
            {bot.name}
          </span>
        </button>
      </BuddyStatusTip>
      <div className="absolute top-1/2 right-1 -translate-y-1/2 opacity-0 transition-opacity group-focus-within/bot-row:opacity-100 group-hover/bot-row:opacity-100">
        <BotMenu bot={bot} className="size-6" onDeleted={props.onDeleted} />
      </div>
    </li>
  );
}

export function SidebarBotsSection(props: { readonly activeProjectId?: string | null } = {}) {
  const { t } = useTranslation("shell");
  const navigate = useNavigate();
  const bots = useBots();
  const openBotChat = useOpenBotChat();
  const selectThreads = useMemo(() => createSidebarThreadSummariesSelector(), []);
  const threads = useStore(selectThreads);
  const ordered = useMemo(() => {
    const roster = orderRoster(bots, threads);
    return [...roster.pinned, ...roster.others].slice(0, SIDEBAR_BOTS_LIMIT);
  }, [bots, threads]);
  const [creating, setCreating] = useState(false);

  if (bots.length === 0) return null;

  const created = (bot: Bot) => {
    setCreating(false);
    void openBotChat(bot);
  };

  return (
    <div className="px-1.5 pt-1 pb-2">
      <div className="group/project-header relative flex h-7 items-center px-2">
        <span className={cn(SIDEBAR_SECTION_LABEL_CLASS_NAME, "flex-1")}>{t("bots.title")}</span>
        <SidebarSectionToolbar placement="overlay" revealOnHover>
          <SidebarIconButton
            icon={PlusIcon}
            label={t("bots.newBot")}
            tooltip={t("bots.newBot")}
            onClick={() => setCreating(true)}
          />
        </SidebarSectionToolbar>
      </div>
      <ul className="flex flex-col gap-0.5">
        {ordered.map((bot) => (
          <SidebarBuddyRow
            key={bot.id}
            bot={bot}
            active={props.activeProjectId === bot.projectId}
            onOpen={() => void openBotChat(bot)}
            onDeleted={() => {
              if (props.activeProjectId === bot.projectId) void navigate({ to: "/bots" });
            }}
          />
        ))}
        <li>
          <button
            type="button"
            onClick={() => void navigate({ to: "/bots" })}
            className={cn(
              "flex h-7 w-full items-center rounded-lg px-2 text-left text-[12px] text-muted-foreground",
              SIDEBAR_ROW_HOVER_CLASS_NAME,
            )}
          >
            {t("bots.allBots")}
          </button>
        </li>
      </ul>
      {creating ? (
        <NewBotDialog
          open
          onOpenChange={(open) => setCreating(open)}
          onCreated={created}
          onImport={() => {
            setCreating(false);
            void navigate({ to: "/bots" });
          }}
        />
      ) : null}
    </div>
  );
}
