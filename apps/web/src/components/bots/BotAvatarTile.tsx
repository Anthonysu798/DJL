// FILE: BotAvatarTile.tsx
// Purpose: A DJL Buddy's picture: its photo as a rounded square, else its buddy character in
//          its color standing on its own (no box behind it), else its emoji on its color. Named
//          "Tile" so it never collides with the BotAvatar type.
// Layer: UI component

import type { BotAvatar } from "@djl/contracts";

import type { BotPresence } from "~/bots/botPresence";
import { resolveBuddyId } from "~/bots/buddies";
import { cn } from "~/lib/utils";

import { BuddyFigure, LiveBuddy } from "./BuddyFigure";

const SIZES = {
  sm: "size-6 rounded-[7px] text-[13px]",
  md: "size-9 rounded-[10px] text-[18px]",
  lg: "size-16 rounded-[18px] text-[32px]",
} as const;

export function BotAvatarTile(props: {
  readonly avatar: BotAvatar;
  readonly size: keyof typeof SIZES;
  readonly className?: string;
  /** The one large buddy on a screen: it follows the pointer and reacts to taps. */
  readonly live?: boolean;
  /** A buddy that idles (bobs, looks around), for template and gallery cards. */
  readonly animated?: boolean;
  /** What the buddy is doing, which it acts out (see BuddyFigure). */
  readonly state?: BotPresence | undefined;
}) {
  const { avatar } = props;
  const buddy = avatar.image ? null : resolveBuddyId(avatar.mascot);
  return (
    <span
      data-testid="bot-avatar-tile"
      className={cn(
        "flex shrink-0 select-none items-center justify-center leading-none",
        // A buddy stands on its own and a live one throws sparks past its box.
        buddy ? "overflow-visible" : "overflow-hidden",
        SIZES[props.size],
        props.className,
      )}
      style={avatar.image || buddy ? undefined : { backgroundColor: avatar.color }}
      aria-hidden={avatar.image ? undefined : true}
    >
      {avatar.image ? (
        <img src={avatar.image} alt="" className="size-full object-cover" draggable={false} />
      ) : buddy ? (
        props.live ? (
          <LiveBuddy buddy={buddy} color={avatar.color} className="w-full" state={props.state} />
        ) : (
          <BuddyFigure
            buddy={buddy}
            color={avatar.color}
            className="w-full"
            animated={props.animated}
            state={props.state}
          />
        )
      ) : (
        avatar.emoji
      )}
    </span>
  );
}
