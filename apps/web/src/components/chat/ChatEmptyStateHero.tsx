// FILE: ChatEmptyStateHero.tsx
// Purpose: Render the centered empty-state hero for blank transcripts. In a DJL Bot's chat it
//          greets as the bot: its picture, name, one-liner and "Try asking" questions.
// Layer: Chat presentation
// Depends on: the caller-supplied project display name or bot persona.

import type { BotAvatar } from "@djl/contracts";
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { BotAvatarTile } from "~/components/bots/BotAvatarTile";
import { DjlLogo } from "~/components/DjlLogo";

export interface ChatEmptyStateBotPersona {
  readonly name: string;
  readonly description: string;
  readonly avatar: BotAvatar;
  readonly starters: readonly string[];
  readonly onStarter: (text: string) => void;
}

export const ChatEmptyStateHero = memo(function ChatEmptyStateHero({
  projectName,
  persona,
}: {
  projectName: string | undefined;
  persona?: ChatEmptyStateBotPersona | undefined;
}) {
  const { t } = useTranslation("chat");
  const { t: tShell } = useTranslation("shell");

  if (persona) {
    return (
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <BotAvatarTile avatar={persona.avatar} size="lg" />
        <div className="flex flex-col items-center gap-1">
          <h1 className="text-2xl font-semibold text-foreground/90">{persona.name}</h1>
          <p className="text-[14px] text-muted-foreground">
            {persona.description || tShell("bots.chatPersona.fallback", { name: persona.name })}
          </p>
        </div>
        {persona.starters.length > 0 ? (
          <div className="flex flex-wrap justify-center gap-2">
            {persona.starters.map((starter) => (
              <button
                key={starter}
                type="button"
                data-testid="bot-starter"
                onClick={() => persona.onStarter(starter)}
                className="rounded-full border border-[color:var(--color-border-light)] px-3 py-1.5 text-[13px] transition-colors hover:border-[color:var(--color-border)] hover:bg-[var(--color-background-button-secondary-hover)]"
              >
                {starter}
              </button>
            ))}
          </div>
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
