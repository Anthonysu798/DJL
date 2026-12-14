// FILE: BotHandoffCards.tsx
// Purpose: A task one bot handed to another (`djl_hand_off`). In the receiving bot's chat the
//          message reads "From <bot>" with that bot's picture; in the sending chat a card reads
//          "Handed to <bot>" with a link to the chat that got it.
// Layer: Chat transcript UI

import type { BotId, ThreadId } from "@djl/contracts";
import { memo } from "react";
import { useTranslation } from "react-i18next";

import { BotAvatarTile } from "~/components/bots/BotAvatarTile";
import { ArrowRightIcon, BotIcon } from "~/lib/icons";
import { useBots } from "~/lib/botsReactQuery";

/** The bot's current picture and name; a deleted bot keeps the name it had and a plain glyph. */
function useHandoffBot(botId: string, fallbackName: string) {
  const bot = useBots().find((entry) => entry.id === (botId as BotId)) ?? null;
  const picture = bot ? (
    <BotAvatarTile avatar={bot.avatar} size="sm" />
  ) : (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-[7px] bg-[var(--color-background-elevated-secondary)] text-muted-foreground">
      <BotIcon className="size-3.5" aria-hidden />
    </span>
  );
  return { name: bot?.name ?? fallbackName, picture };
}

/** The header of a handed-off message: the sending bot's picture and "From <bot>". */
export const BotHandoffFrom = memo(function BotHandoffFrom(props: {
  readonly fromBotId: string;
  readonly fromBotName: string;
}) {
  const { t } = useTranslation("chat");
  const { name, picture } = useHandoffBot(props.fromBotId, props.fromBotName);
  return (
    <div
      data-testid="bot-handoff-from"
      className="mb-1.5 flex min-w-0 items-center gap-2 text-[12px] font-medium text-muted-foreground"
    >
      {picture}
      <span className="truncate">{t("botHandoff.from", { name })}</span>
    </div>
  );
});

/** In the sending chat: which bot got the task, and a way to open its chat. */
export const BotHandoffSentCard = memo(function BotHandoffSentCard(props: {
  readonly botId: string;
  readonly botName: string;
  readonly threadId: string;
  readonly textFontSizePx?: number;
  readonly onOpenThread?: (threadId: ThreadId) => void;
}) {
  const { t } = useTranslation("chat");
  const { name, picture } = useHandoffBot(props.botId, props.botName);
  const { onOpenThread } = props;
  return (
    // A quiet line in the middle of the chat, like a note that someone joined: who got the task,
    // and a way to follow it there.
    <div
      data-testid="bot-handoff-sent"
      className="flex items-center justify-center gap-2 py-1 text-[13px] text-muted-foreground"
      style={props.textFontSizePx ? { fontSize: `${props.textFontSizePx}px` } : undefined}
    >
      <ArrowRightIcon aria-hidden className="size-3.5 shrink-0" />
      <span>{t("botHandoff.asked")}</span>
      <span className="flex shrink-0">{picture}</span>
      {onOpenThread ? (
        <button
          type="button"
          onClick={() => onOpenThread(props.threadId as ThreadId)}
          title={t("botHandoff.openChat")}
          className="truncate rounded-md font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]/60 focus-visible:outline-none"
        >
          {name}
        </button>
      ) : (
        <span className="truncate font-medium text-foreground">{name}</span>
      )}
    </div>
  );
});
