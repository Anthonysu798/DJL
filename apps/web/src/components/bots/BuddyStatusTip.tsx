// FILE: BuddyStatusTip.tsx
// Purpose: Hovering a busy DJL Buddy says what it is doing right now: its status, then the step
//          it is on ("Ran command", "npm test"). An idle buddy has nothing to say, so no tip.
// Layer: UI component

import type { Bot } from "@djl/contracts";
import type { ReactElement } from "react";
import { useTranslation } from "react-i18next";

import type { BotPresence } from "~/bots/botPresence";
import { useBotCurrentAction } from "~/bots/useBotCurrentAction";
import { useBotStatusKey } from "~/bots/useBotPresence";

import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";

// Only these states have a step worth naming; "waiting" names what it waits for in its status.
const NAMES_STEP: ReadonlySet<BotPresence> = new Set(["thinking", "working", "blocked", "done"]);

function BuddyStatusTipBody(props: { readonly bot: Bot; readonly presence: BotPresence }) {
  const { t } = useTranslation("shell");
  const statusKey = useBotStatusKey(props.bot);
  const action = useBotCurrentAction(props.bot);
  const step = NAMES_STEP.has(props.presence) ? action : null;
  return (
    <span data-testid="buddy-status-tip" className="flex max-w-[280px] flex-col gap-0.5 py-0.5">
      <span className="text-foreground">{t(statusKey)}</span>
      {step ? (
        <span className="flex min-w-0 flex-col text-muted-foreground">
          <span className="truncate">{step.label}</span>
          {step.detail ? (
            <span className="truncate font-mono text-[10.5px]">{step.detail}</span>
          ) : null}
        </span>
      ) : null}
    </span>
  );
}

export function BuddyStatusTip(props: {
  readonly bot: Bot;
  readonly presence: BotPresence;
  /** The element the tip belongs to: the buddy's row or card. */
  readonly children: ReactElement;
  readonly side?: "top" | "right" | "bottom" | "left";
}) {
  return (
    <Tooltip disabled={props.presence === "idle"}>
      <TooltipTrigger render={props.children} />
      <TooltipPopup side={props.side ?? "right"} align="center" sideOffset={8}>
        <BuddyStatusTipBody bot={props.bot} presence={props.presence} />
      </TooltipPopup>
    </Tooltip>
  );
}
