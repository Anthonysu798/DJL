// FILE: AgentStateOrb.tsx
// Purpose: What an agent is doing, as a Thinking Orb: DJL's own activity names mapped onto the
//          orb's states, each with the motion that reads as that work (a lens for searching, a
//          walk for thinking, a ring of light for working, a comet for waiting).
// Layer: Chat presentation

import { memo } from "react";

import { Orb, type OrbLook } from "~/components/ui/thinking-orbs";
import { cn } from "~/lib/utils";

/** The activities the chat can tell apart while a turn runs. */
export type AgentActivity =
  | "thinking"
  | "working"
  | "searching"
  | "background"
  | "compacting"
  | "retrying"
  | "waiting";

const LOOK: Record<AgentActivity, OrbLook> = {
  thinking: { state: "reasoning" },
  working: { state: "working" },
  searching: { state: "searching" },
  background: { state: "background" },
  compacting: { state: "compacting" },
  retrying: { state: "retrying" },
  waiting: { state: "waiting" },
};

export const AgentStateOrb = memo(function AgentStateOrb(props: {
  readonly activity: AgentActivity;
  readonly size?: number;
  /** Ink for the dots; the text color when left out. A buddy's chat passes the buddy's color. */
  readonly color?: string | undefined;
  readonly label?: string | undefined;
  readonly className?: string | undefined;
}) {
  return (
    <span
      className={cn("inline-flex shrink-0 items-center justify-center", props.className)}
      style={props.color ? { color: props.color } : undefined}
      data-agent-activity={props.activity}
    >
      <Orb
        {...LOOK[props.activity]}
        size={props.size ?? 18}
        {...(props.label ? { label: props.label } : {})}
      />
    </span>
  );
});
