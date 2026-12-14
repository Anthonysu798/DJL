// FILE: ChatHeaderBotPersona.tsx
// Purpose: In a DJL Bot's chat header (spec D5): on the left, the bot's living avatar, name and
//          label (opens its details pane); on the right, New chat, the AI pill, Save as routine,
//          Call and the Details toggle.
// Layer: Chat presentation

import type { BotAvatar, ThreadId } from "@djl/contracts";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";

import { useBotCallStore } from "~/bots/botCallStore";
import type { BotPresence } from "~/bots/botPresence";
import { BotPresenceAvatar } from "~/components/bots/BotPresenceAvatar";
import { Tooltip, TooltipPopup, TooltipTrigger } from "~/components/ui/tooltip";
import { NewThreadIcon, PanelRightIcon, PhoneIcon, RepeatIcon } from "~/lib/icons";

import { ChatHeaderButton, ChatHeaderIconButton } from "./chatHeaderControls";

export function ChatHeaderBotPersona(props: {
  readonly name: string;
  readonly avatar: BotAvatar;
  readonly description: string;
  readonly presence: BotPresence;
  readonly onOpenDetails: () => void;
}) {
  const { t } = useTranslation("shell");
  return (
    <button
      type="button"
      aria-label={props.name}
      title={t("bots.details.title")}
      onClick={props.onOpenDetails}
      className="flex min-w-0 shrink items-center gap-2 rounded-lg py-0.5 pr-1.5 pl-0.5 transition-colors [-webkit-app-region:no-drag] hover:bg-[var(--color-background-button-secondary-hover)] motion-reduce:transition-none"
    >
      {/* The avatar's own title carries the status, so hovering it says what the bot is doing. */}
      <BotPresenceAvatar avatar={props.avatar} presence={props.presence} size="sm" />
      <span className="shrink-0 font-system-ui text-[length:var(--app-font-size-ui,12px)] font-semibold text-foreground">
        {props.name}
      </span>
      {props.description ? (
        <span className="max-w-[18rem] min-w-0 truncate font-system-ui text-[length:var(--app-font-size-ui,12px)] text-muted-foreground">
          {props.description}
        </span>
      ) : null}
    </button>
  );
}

function WithTooltip(props: { readonly label: string; readonly children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={props.children} />
      <TooltipPopup side="bottom">{props.label}</TooltipPopup>
    </Tooltip>
  );
}

export function ChatHeaderBotActions(props: {
  readonly threadId: ThreadId;
  /** The bot's AI, as people read it ("GPT-5.5"). */
  readonly modelLabel: string;
  /** Voice input is available, so a call can listen. */
  readonly canCall: boolean;
  readonly onNewChat: () => void;
  readonly onOpenAi: () => void;
  /** Puts "save what we just did as a routine" in the composer, for the person to send. */
  readonly onSaveRoutine?: (() => void) | undefined;
  /** The details pane is the dock's visible pane. */
  readonly detailsOpen: boolean;
  /** This chat's surface shows the right dock (a split pane or a side chat does not). */
  readonly canOpenDetails: boolean;
  readonly onToggleDetails: () => void;
}) {
  const { t } = useTranslation("shell");
  const { threadId } = props;
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <WithTooltip label={t("bots.newChat")}>
        <ChatHeaderIconButton type="button" label={t("bots.newChat")} onClick={props.onNewChat}>
          <NewThreadIcon className="size-3.5" />
        </ChatHeaderIconButton>
      </WithTooltip>
      <WithTooltip label={t("bots.header.changeAi")}>
        <ChatHeaderButton type="button" className="max-w-48 gap-1.5" onClick={props.onOpenAi}>
          <span className="font-medium text-muted-foreground">{t("bots.header.aiPill")}</span>
          <span className="min-w-0 truncate font-normal">{props.modelLabel}</span>
        </ChatHeaderButton>
      </WithTooltip>
      {props.onSaveRoutine ? (
        <WithTooltip label={t("bots.saveRoutine.hint")}>
          <ChatHeaderIconButton
            type="button"
            label={t("bots.saveRoutine.button")}
            onClick={props.onSaveRoutine}
          >
            <RepeatIcon className="size-3.5" />
          </ChatHeaderIconButton>
        </WithTooltip>
      ) : null}
      {props.canCall ? (
        <WithTooltip label={t("bots.call.start")}>
          <ChatHeaderIconButton
            type="button"
            label={t("bots.call.start")}
            onClick={() => useBotCallStore.getState().open(threadId)}
          >
            <PhoneIcon className="size-3.5" />
          </ChatHeaderIconButton>
        </WithTooltip>
      ) : null}
      {props.canOpenDetails ? (
        <WithTooltip label={t("bots.details.title")}>
          <ChatHeaderIconButton
            type="button"
            label={t("bots.details.title")}
            aria-pressed={props.detailsOpen}
            {...(props.detailsOpen ? { "data-pressed": "" } : {})}
            onClick={props.onToggleDetails}
          >
            <PanelRightIcon className="size-3.5" />
          </ChatHeaderIconButton>
        </WithTooltip>
      ) : null}
    </div>
  );
}
