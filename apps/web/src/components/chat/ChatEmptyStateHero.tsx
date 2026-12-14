// FILE: ChatEmptyStateHero.tsx
// Purpose: Render the centered empty-state hero for blank transcripts. In a DJL Bot's chat it
//          greets as the bot (spec D6): its living avatar, "Hi, I'm {name}", its label, and
//          "Try asking" questions as ↳ follow-up rows.
// Layer: Chat presentation
// Depends on: the caller-supplied project display name or bot persona.

import type { BotAvatar } from "@djl/contracts";
import { type CSSProperties, memo } from "react";
import { useTranslation } from "react-i18next";
import type { BotPresence } from "~/bots/botPresence";
import { BotPresenceAvatar } from "~/components/bots/BotPresenceAvatar";
import { DjlLogo } from "~/components/DjlLogo";
import { RepeatIcon, SideChatIcon } from "~/lib/icons";

export interface ChatEmptyStateBotPersona {
  readonly name: string;
  readonly description: string;
  readonly avatar: BotAvatar;
  readonly presence: BotPresence;
  readonly starters: readonly string[];
  readonly onStarter: (text: string) => void;
  /** Starts teaching the bot a job, step by step, that it can save as a routine. */
  readonly onTeach?: (() => void) | undefined;
}

export const ChatEmptyStateHero = memo(function ChatEmptyStateHero({
  projectName,
  persona,
  sidechat = false,
}: {
  projectName: string | undefined;
  persona?: ChatEmptyStateBotPersona | undefined;
  /** A side chat (opened beside a chat): says what it is for instead of "Let's build". */
  sidechat?: boolean;
}) {
  const { t } = useTranslation("chat");
  const { t: tShell } = useTranslation("shell");

  if (sidechat) {
    return (
      <div className="flex flex-col items-center gap-3 text-center select-none">
        <SideChatIcon aria-hidden className="size-7 text-muted-foreground" />
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-[17px] font-medium text-foreground">{t("panels.names.side")}</h1>
          <p className="text-[14px] text-muted-foreground">{t("empty.sidechatHint")}</p>
        </div>
      </div>
    );
  }

  if (persona) {
    return (
      <div className="flex w-full max-w-md flex-col items-center gap-6 text-center">
        <BotPresenceAvatar avatar={persona.avatar} presence={persona.presence} size="xl" />
        <div className="flex flex-col items-center gap-1.5">
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground/90">
            {tShell("bots.chatPersona.greeting", { name: persona.name })}
          </h1>
          <p className="text-[14px] leading-relaxed text-muted-foreground">
            {persona.description || tShell("bots.chatPersona.fallback", { name: persona.name })}
          </p>
        </div>
        {persona.starters.length > 0 ? (
          <div className="flex w-full flex-col gap-1 text-left">
            <p className="px-3 pb-1 text-[12px] font-medium text-muted-foreground/80">
              {tShell("bots.form.starters")}
            </p>
            {persona.starters.map((starter) => (
              <button
                key={starter}
                type="button"
                data-testid="bot-starter"
                onClick={() => persona.onStarter(starter)}
                className="group/starter flex w-full items-baseline gap-2.5 rounded-xl px-3 py-2 text-left text-[14px] text-foreground/80 transition-colors hover:bg-[var(--color-background-button-secondary-hover)] hover:text-foreground motion-reduce:transition-none"
              >
                <span
                  aria-hidden="true"
                  className="shrink-0 text-muted-foreground/60 transition-colors group-hover/starter:text-[color:var(--starter-accent)] motion-reduce:transition-none"
                  style={{ "--starter-accent": persona.avatar.color } as CSSProperties}
                >
                  ↳
                </span>
                <span className="min-w-0">{starter}</span>
              </button>
            ))}
          </div>
        ) : null}
        {persona.onTeach ? (
          <button
            type="button"
            data-testid="bot-teach"
            onClick={persona.onTeach}
            className="flex items-center gap-2 rounded-full border border-[color:var(--color-border-light)] px-3.5 py-1.5 text-[13px] text-muted-foreground transition-colors hover:border-[color:var(--color-border)] hover:text-foreground motion-reduce:transition-none"
          >
            <RepeatIcon aria-hidden className="size-3.5" />
            {tShell("bots.teach.button")}
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5 select-none">
      <DjlLogo aria-label={t("a11y.djlLogo")} className="size-10" />

      <div className="flex flex-col items-center gap-0.5">
        <h1 className="text-2xl font-semibold text-foreground/90">{t("empty.title")}</h1>
        {projectName && <span className="text-lg text-muted-foreground/40">{projectName}</span>}
      </div>
    </div>
  );
});
