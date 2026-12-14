// FILE: TaskListCard.tsx
// Purpose: The agent's plan for a turn (a Codex plan or a Claude todo list) as a checklist card:
//          what it set out to do, each step ticked as it lands, the step it is on drawn as a
//          live orb, and how far along it is.
// Layer: Chat transcript UI

import { memo, useState } from "react";
import { useTranslation } from "react-i18next";

import type { WorkLogTaskList } from "~/session-logic";

import { AgentStateOrb } from "../AgentStateOrb";
import {
  BuddyCardFrame,
  BuddyCardFooter,
  BuddyCardHeader,
  BuddyCheckRow,
  BuddyPillButton,
  BuddyStatusPill,
} from "./primitives";
import { useBuddyTimeline } from "./timelineContext";

/** Steps shown before "Show all": a long plan reads as a list, not a wall. */
const STEPS_SHOWN = 6;

export const TaskListCard = memo(function TaskListCard(props: {
  readonly taskList: WorkLogTaskList;
  readonly turnId?: string | null | undefined;
}) {
  const { t } = useTranslation("chat");
  const { agentColor, activeTurnId, isWorking } = useBuddyTimeline();
  const [showAll, setShowAll] = useState(false);
  const { tasks } = props.taskList;
  const done = tasks.filter((task) => task.status === "completed").length;
  const finished = done === tasks.length;
  const live = isWorking && props.turnId != null && props.turnId === activeTurnId;
  const shown = showAll ? tasks : tasks.slice(0, STEPS_SHOWN);
  const title = props.taskList.explanation?.trim() || t("buddyCards.plan.title");

  return (
    <BuddyCardFrame testId="task-list-card" state={finished ? "finished" : live ? "live" : "open"}>
      <BuddyCardHeader
        title={title}
        meta={t("buddyCards.plan.progress", { done, total: tasks.length })}
        status={
          finished ? (
            <BuddyStatusPill tone="success">{t("buddyCards.plan.finished")}</BuddyStatusPill>
          ) : live ? (
            <BuddyStatusPill tone="working">{t("buddyCards.plan.working")}</BuddyStatusPill>
          ) : (
            <BuddyStatusPill tone="neutral">{t("buddyCards.plan.stopped")}</BuddyStatusPill>
          )
        }
      />
      <ol className="flex flex-col gap-2">
        {shown.map((task, index) => (
          <BuddyCheckRow
            // Steps can repeat their wording; their place in the plan keeps them apart.
            // oxlint-disable-next-line react/no-array-index-key
            key={`${index}:${task.task}`}
            state={
              task.status === "completed"
                ? "done"
                : task.status === "inProgress" && live
                  ? "active"
                  : "pending"
            }
            activeMark={
              <AgentStateOrb
                activity="working"
                size={16}
                color={agentColor ?? undefined}
                className={agentColor ? undefined : "text-foreground/80"}
              />
            }
          >
            {task.task}
          </BuddyCheckRow>
        ))}
      </ol>
      {tasks.length > STEPS_SHOWN ? (
        <BuddyCardFooter meta={t("buddyCards.plan.progress", { done, total: tasks.length })}>
          <BuddyPillButton variant="quiet" onClick={() => setShowAll((open) => !open)}>
            {showAll
              ? t("buddyCards.plan.showLess")
              : t("buddyCards.plan.showAll", { count: tasks.length })}
          </BuddyPillButton>
        </BuddyCardFooter>
      ) : null}
    </BuddyCardFrame>
  );
});
