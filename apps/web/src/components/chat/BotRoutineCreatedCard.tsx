// FILE: BotRoutineCreatedCard.tsx
// Purpose: A routine the bot saved itself (`djl_create_routine`), as a card in its chat. The
//          routine starts switched off, so the card is where the owner turns it on or drops it;
//          once on, it can run now or be switched off again.
// Layer: Chat transcript UI

import type { AutomationDefinition } from "@djl/contracts";
import { memo } from "react";
import { useTranslation } from "react-i18next";

import { useSelectedLocale } from "~/i18n/intl";
import { formatCadence } from "~/lib/automationForm";
import { PlayIcon, RepeatIcon } from "~/lib/icons";
import { useAutomations } from "~/routes/-automations.shared";

import {
  BuddyCardActions,
  BuddyCardFrame,
  BuddyCardHeader,
  BuddyPillButton,
  BuddyStatusPill,
} from "./buddyCards/primitives";

export const BotRoutineCreatedCard = memo(function BotRoutineCreatedCard(props: {
  readonly automationId: string;
  readonly name: string;
  readonly textFontSizePx?: number;
}) {
  const { t } = useTranslation("chat");
  const locale = useSelectedLocale();
  const { data, isLoading, updateMutation, deleteMutation, runNowMutation } = useAutomations();
  const routine: AutomationDefinition | null =
    data.definitions.find((definition) => definition.id === props.automationId) ?? null;
  const busy = updateMutation.isPending || deleteMutation.isPending;
  // Until the list loads, the card can't tell a new routine from a removed one.
  const gone = !isLoading && routine === null;

  return (
    <BuddyCardFrame
      testId="bot-routine-created"
      state={gone ? "gone" : routine?.enabled ? "on" : "off"}
    >
      <BuddyCardHeader
        picture={
          <span className="flex size-8 items-center justify-center rounded-[10px] bg-[var(--color-background-elevated-secondary)] text-muted-foreground">
            <RepeatIcon className="size-4" />
          </span>
        }
        title={routine?.name ?? props.name}
        meta={routine ? formatCadence(routine.schedule, locale) : t("botRoutine.created")}
        status={
          gone ? (
            <BuddyStatusPill tone="neutral">{t("botRoutine.gone")}</BuddyStatusPill>
          ) : routine?.enabled ? (
            <BuddyStatusPill tone="success">{t("botRoutine.on")}</BuddyStatusPill>
          ) : routine ? (
            <BuddyStatusPill tone="attention">{t("botRoutine.off")}</BuddyStatusPill>
          ) : null
        }
      />
      {routine ? (
        <p className="line-clamp-2 text-[13px] leading-5 text-muted-foreground">{routine.prompt}</p>
      ) : null}
      {routine && !routine.enabled ? (
        <BuddyCardActions>
          <BuddyPillButton
            variant="primary"
            disabled={busy}
            onClick={() => updateMutation.mutate({ id: routine.id, enabled: true })}
          >
            {t("botRoutine.turnOn")}
          </BuddyPillButton>
          <BuddyPillButton
            variant="quiet"
            disabled={busy}
            onClick={() => deleteMutation.mutate(routine)}
          >
            {t("botRoutine.discard")}
          </BuddyPillButton>
        </BuddyCardActions>
      ) : routine?.enabled ? (
        <BuddyCardActions>
          <BuddyPillButton
            variant="secondary"
            disabled={runNowMutation.isPending}
            onClick={() => runNowMutation.mutate(routine)}
          >
            <PlayIcon />
            {t("botRoutine.runNow")}
          </BuddyPillButton>
          <BuddyPillButton
            variant="quiet"
            disabled={busy}
            onClick={() => updateMutation.mutate({ id: routine.id, enabled: false })}
          >
            {t("botRoutine.turnOff")}
          </BuddyPillButton>
        </BuddyCardActions>
      ) : null}
    </BuddyCardFrame>
  );
});
