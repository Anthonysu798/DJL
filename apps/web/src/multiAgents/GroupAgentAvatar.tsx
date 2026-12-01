// FILE: GroupAgentAvatar.tsx
// Purpose: The small rounded tile that stands for an agent everywhere in Multi agents, and the
//          overlapping stack of tiles that stands for a group.
//          A member that is a DJL Bot shows the bot's own picture while the bot exists.
// Layer: UI component

import type { BotId, GroupMember } from "@djl/contracts";
import type { CSSProperties } from "react";

import { BotAvatarTile } from "~/components/bots/BotAvatarTile";
import { ProviderIcon } from "~/components/ProviderIcon";
import { useBots } from "~/lib/botsReactQuery";
import { cn } from "~/lib/utils";

const SIZES = {
  xs: { tile: "size-5 rounded-md", icon: "size-3", emoji: "text-[11px]" },
  sm: { tile: "size-6 rounded-[7px]", icon: "size-3.5", emoji: "text-[13px]" },
  md: { tile: "size-7 rounded-lg", icon: "size-4", emoji: "text-[15px]" },
} as const;

type AvatarProps = {
  provider: GroupMember["provider"];
  /** The member's bot; its avatar is drawn instead of the provider while the bot exists. */
  botId?: BotId | undefined;
  size?: keyof typeof SIZES;
  className?: string;
  style?: CSSProperties;
};

export function GroupAgentAvatar(props: AvatarProps) {
  return props.botId ? (
    <BotMemberAvatar {...props} botId={props.botId} />
  ) : (
    <ProviderAvatar {...props} />
  );
}

// Separate so plain provider tiles never read the bots list.
function BotMemberAvatar(props: AvatarProps & { botId: BotId }) {
  const bot = useBots().find((entry) => entry.id === props.botId);
  if (!bot) return <ProviderAvatar {...props} />;
  const size = SIZES[props.size ?? "md"];
  return (
    <span style={props.style} className={cn("flex shrink-0", size.tile, props.className)}>
      <BotAvatarTile
        avatar={bot.avatar}
        size="sm"
        className={cn("size-full rounded-[inherit]", size.emoji)}
      />
    </span>
  );
}

function ProviderAvatar(props: AvatarProps) {
  const size = SIZES[props.size ?? "md"];
  return (
    <span
      style={props.style}
      className={cn(
        "flex shrink-0 items-center justify-center border border-[color:var(--color-border-light)] bg-[var(--color-background-elevated-secondary)]",
        size.tile,
        props.className,
      )}
    >
      <ProviderIcon provider={props.provider} className={size.icon} />
    </span>
  );
}

/** Up to three member tiles, overlapped; the ring keeps each tile's edge readable. */
export function GroupAvatarStack(props: {
  members: readonly GroupMember[];
  size?: "xs" | "sm";
  className?: string;
}) {
  return (
    <span className={cn("flex shrink-0 -space-x-1.5", props.className)}>
      {props.members.slice(0, 3).map((member) => (
        <GroupAgentAvatar
          key={member.id}
          provider={member.provider}
          botId={member.botId}
          size={props.size ?? "xs"}
          className="ring-2 ring-background"
        />
      ))}
    </span>
  );
}
