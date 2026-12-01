// FILE: ChatHeaderBotPersona.tsx
// Purpose: In a DJL Bot's chat header: the bot's picture and name (opens its settings) and a
//          "New chat" button.
// Layer: Chat presentation

import type { BotAvatar } from "@djl/contracts";
import { useTranslation } from "react-i18next";
import { BotAvatarTile } from "~/components/bots/BotAvatarTile";
import { IconButton } from "~/components/ui/icon-button";
import { NewThreadIcon } from "~/lib/icons";

export function ChatHeaderBotPersona(props: {
  readonly name: string;
  readonly avatar: BotAvatar;
  readonly onOpenSettings: () => void;
  readonly onNewChat: () => void;
}) {
  const { t } = useTranslation("shell");
  return (
    <div className="flex shrink-0 items-center gap-1 [-webkit-app-region:no-drag]">
      <button
        type="button"
        aria-label={props.name}
        title={t("bots.settings")}
        onClick={props.onOpenSettings}
        className="flex items-center gap-1.5 rounded-lg px-1 py-0.5 hover:bg-[var(--color-background-button-secondary-hover)]"
      >
        <BotAvatarTile avatar={props.avatar} size="sm" />
        <span className="font-system-ui text-[length:var(--app-font-size-ui,12px)] font-medium">
          {props.name}
        </span>
      </button>
      <IconButton
        variant="chrome"
        size="icon-xs"
        label={t("bots.newChat")}
        tooltip={t("bots.newChat")}
        tooltipSide="bottom"
        className="size-6 rounded-lg [&_svg]:size-3.5"
        onClick={props.onNewChat}
      >
        <NewThreadIcon />
      </IconButton>
    </div>
  );
}
