// FILE: BotAvatarTile.tsx
// Purpose: A DJL Bot's picture: its photo, else its mascot on its color, else its emoji on its
//          color, as a rounded square. Named "Tile" so it never collides with the BotAvatar type.
// Layer: UI component

import type { BotAvatar } from "@djl/contracts";

import { botMascotSrc } from "~/bots/botAvatar";
import { cn } from "~/lib/utils";

const SIZES = {
  sm: "size-6 rounded-[7px] text-[13px]",
  md: "size-9 rounded-[10px] text-[18px]",
  lg: "size-16 rounded-[18px] text-[32px]",
} as const;

export function BotAvatarTile(props: {
  readonly avatar: BotAvatar;
  readonly size: keyof typeof SIZES;
  readonly className?: string;
}) {
  const { avatar } = props;
  return (
    <span
      data-testid="bot-avatar-tile"
      className={cn(
        "flex shrink-0 select-none items-center justify-center overflow-hidden leading-none",
        SIZES[props.size],
        props.className,
      )}
      style={avatar.image ? undefined : { backgroundColor: avatar.color }}
      aria-hidden={avatar.image ? undefined : true}
    >
      {avatar.image ? (
        <img src={avatar.image} alt="" className="size-full object-cover" draggable={false} />
      ) : avatar.mascot ? (
        // The inset keeps ears and tails off the rounded corners.
        <img
          src={botMascotSrc(avatar.mascot)}
          alt=""
          className="size-full object-contain p-[8%]"
          draggable={false}
        />
      ) : (
        avatar.emoji
      )}
    </span>
  );
}
