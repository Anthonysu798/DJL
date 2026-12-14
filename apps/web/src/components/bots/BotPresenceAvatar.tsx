// FILE: BotPresenceAvatar.tsx
// Purpose: A DJL Buddy's living avatar: its tile plus a quiet mark that says what it is doing.
//          At the largest size the buddy itself is live (it follows the pointer, reacts to taps).
//          Motion is the status (breathing ring, orbiting arc, amber pulse, red dot, done check),
//          and the buddy acts it out too (ponders, works, looks up for attention, slumps, hops);
//          the CSS in index.css only animates when the person allows motion.
// Layer: UI component

import type { BotAvatar } from "@djl/contracts";
import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";

import { type BotPresence, botPresenceLabelKey } from "~/bots/botPresence";
import { resolveBuddyId } from "~/bots/buddies";
import { cn } from "~/lib/utils";

import { BotAvatarTile } from "./BotAvatarTile";

// Tile, ring, and dot geometry per size. The ring sits `gap` outside the tile with its own radius.
const SIZES = {
  sm: { tile: "size-6 rounded-[7px] text-[13px]", radius: 7, gap: 1.5, stroke: 1.5, dot: 8 },
  md: { tile: "size-8 rounded-[9px] text-[16px]", radius: 9, gap: 2, stroke: 1.5, dot: 10 },
  lg: { tile: "size-12 rounded-[13px] text-[24px]", radius: 13, gap: 2.5, stroke: 2, dot: 12 },
  xl: { tile: "size-24 rounded-[24px] text-[48px]", radius: 24, gap: 4, stroke: 2.5, dot: 18 },
} as const;

const RINGS: Partial<Record<BotPresence, true>> = { thinking: true, working: true, waiting: true };

export function BotPresenceAvatar(props: {
  readonly avatar: BotAvatar;
  readonly presence: BotPresence;
  readonly size: keyof typeof SIZES;
  readonly className?: string;
  /** A buddy that idles (bobs, looks around) when it is not the one large live buddy. */
  readonly animated?: boolean;
}) {
  const { t } = useTranslation("shell");
  const { avatar, presence } = props;
  const geometry = SIZES[props.size];
  const label = t(botPresenceLabelKey(presence));
  const isBuddy = !avatar.image && resolveBuddyId(avatar.mascot) !== null;
  const style = {
    "--bot-color": avatar.color,
    // A buddy stands on its own, so its status ring is a circle around it, not a box.
    "--bot-radius": isBuddy ? "9999px" : `${geometry.radius}px`,
    "--bot-ring-gap": `${geometry.gap}px`,
    "--bot-ring-width": `${geometry.stroke}px`,
  } as CSSProperties;
  const dotClassName =
    "absolute rounded-full ring-2 ring-background pointer-events-none -right-[2px] -bottom-[2px]";

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      data-presence={presence}
      className={cn("relative inline-flex shrink-0", props.className)}
      style={style}
    >
      <BotAvatarTile
        avatar={avatar}
        size="md"
        className={geometry.tile}
        live={props.size === "xl"}
        animated={props.animated ?? false}
        state={presence}
      />
      {RINGS[presence] ? (
        <span aria-hidden data-presence-mark="ring" data-ring={presence} className="bot-ring" />
      ) : null}
      {presence === "blocked" || presence === "done" ? (
        <span
          aria-hidden
          data-presence-mark="dot"
          className={dotClassName}
          style={{
            width: geometry.dot,
            height: geometry.dot,
            backgroundColor: presence === "blocked" ? "var(--destructive)" : "var(--bot-color)",
          }}
        />
      ) : null}
      {presence === "done" ? (
        <span
          aria-hidden
          data-presence-mark="check"
          className={cn(dotClassName, "bot-check flex items-center justify-center text-white")}
          style={{
            width: geometry.dot + 6,
            height: geometry.dot + 6,
            margin: -3,
            backgroundColor: "var(--bot-color)",
          }}
        >
          <svg viewBox="0 0 12 12" fill="none" className="size-[62%]">
            <path
              d="M2.5 6.25 5 8.5l4.5-5"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      ) : null}
    </span>
  );
}
