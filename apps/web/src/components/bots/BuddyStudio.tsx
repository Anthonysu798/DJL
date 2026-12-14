// FILE: BuddyStudio.tsx
// Purpose: The look of a DJL Buddy, as one place: BuddyStage shows the buddy live with its name
//          (it hops when its look changes and cheers when it is created), and BuddyLookPicker
//          chooses its character, color or a photo inline. Used by New buddy and buddy settings.
// Layer: UI component

import { BOT_BUDDIES, type BotAvatar, type BotBuddyId } from "@djl/contracts";
import { LayoutGroup, motion, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

import { BUDDY_PALETTE, buddyDefaultColor, buddyName, resolveBuddyId } from "~/bots/buddies";
import { compressAvatarImage } from "~/components/profile/avatarImage";
import { PhotoPlusIcon, XIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";

import { BuddyFigure, type BuddyReaction, LiveBuddy } from "./BuddyFigure";

/** The one easing the Buddies surfaces move with: a quick start that settles softly. */
export const BUDDY_EASE = [0.22, 1, 0.36, 1] as const;

export function BuddyStage(props: {
  readonly avatar: BotAvatar;
  readonly name: string;
  readonly description?: string;
  /** Shared with the template card the buddy came from, so it flies into the stage. */
  readonly layoutId?: string | undefined;
  readonly reaction?: BuddyReaction | undefined;
  readonly reactionKey?: string | number | undefined;
  readonly className?: string;
}) {
  const buddy = props.avatar.image ? null : resolveBuddyId(props.avatar.mascot);
  // The look itself is the cue: a new character or color makes the buddy hop.
  const lookKey = `${buddy ?? "photo"}:${props.avatar.color}`;
  return (
    <div className={cn("flex flex-col items-center gap-4 px-4 pt-6 pb-5", props.className)}>
      <motion.div
        {...(props.layoutId ? { layoutId: props.layoutId } : {})}
        transition={{ duration: 0.45, ease: BUDDY_EASE }}
        className="flex size-32 items-center justify-center"
      >
        {props.avatar.image ? (
          <img
            src={props.avatar.image}
            alt=""
            draggable={false}
            className="size-28 rounded-[28px] object-cover shadow-[0_8px_24px_-12px_rgb(0_0_0/0.35)]"
          />
        ) : buddy ? (
          <LiveBuddy
            buddy={buddy}
            color={props.avatar.color}
            className="w-full"
            reaction={props.reaction ?? "Hop"}
            reactionKey={props.reactionKey ?? lookKey}
          />
        ) : (
          <span
            className="flex size-28 items-center justify-center rounded-[28px] text-[56px]"
            style={{ backgroundColor: props.avatar.color }}
          >
            {props.avatar.emoji}
          </span>
        )}
      </motion.div>
      <div className="flex w-full min-w-0 flex-col items-center gap-1 text-center">
        <p className="w-full truncate text-[17px] font-medium tracking-[-0.01em] text-foreground">
          {props.name}
        </p>
        {props.description ? (
          <p className="line-clamp-2 max-w-[22ch] text-[12.5px] leading-[18px] text-muted-foreground">
            {props.description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function BuddyLookPicker(props: {
  readonly value: BotAvatar;
  readonly onChange: (next: BotAvatar) => void;
  readonly className?: string;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
  const reduceMotion = useReducedMotion();
  const fileInput = useRef<HTMLInputElement>(null);
  const selected: BotBuddyId | null = value.image ? null : resolveBuddyId(value.mascot);
  const glide = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 520, damping: 38, mass: 0.6 };

  return (
    <LayoutGroup id="buddy-look">
      <div className={cn("flex flex-col gap-4", props.className)}>
        <div className="flex flex-col gap-2">
          <p className="text-[12px] font-medium text-muted-foreground">{t("bots.form.mascots")}</p>
          <div
            role="radiogroup"
            aria-label={t("bots.form.mascots")}
            className="buddy-scroll grid max-h-[168px] grid-cols-6 gap-1 overflow-y-auto pr-1"
          >
            {BOT_BUDDIES.map((buddy) => {
              const isSelected = selected === buddy;
              return (
                <button
                  key={buddy}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={buddyName(buddy)}
                  title={buddyName(buddy)}
                  onClick={() =>
                    onChange({
                      ...value,
                      mascot: buddy,
                      color: isSelected ? value.color : buddyDefaultColor(buddy),
                      image: null,
                    })
                  }
                  className="group/buddy relative flex aspect-square items-center justify-center rounded-[10px] outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  {isSelected ? (
                    <motion.span
                      layoutId="buddy-look-character"
                      transition={glide}
                      className="absolute inset-0 rounded-[10px] bg-[var(--dock-fill)] ring-1 ring-foreground/15"
                    />
                  ) : null}
                  <BuddyFigure
                    buddy={buddy}
                    color={isSelected ? value.color : buddyDefaultColor(buddy)}
                    className="relative w-[70%] transition-transform duration-200 ease-out group-hover/buddy:-translate-y-0.5 group-active/buddy:scale-95"
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-[12px] font-medium text-muted-foreground">{t("bots.form.color")}</p>
          <div role="radiogroup" aria-label={t("bots.form.color")} className="flex flex-wrap gap-1">
            {BUDDY_PALETTE.map((color) => {
              const isSelected = !value.image && value.color.toUpperCase() === color;
              return (
                <button
                  key={color}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={color}
                  onClick={() =>
                    onChange({
                      ...value,
                      color,
                      image: null,
                      mascot: selected ?? BOT_BUDDIES[0],
                    })
                  }
                  className="relative flex size-7 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                >
                  {isSelected ? (
                    <motion.span
                      layoutId="buddy-look-color"
                      transition={glide}
                      className="absolute inset-0 rounded-full ring-[1.5px] ring-foreground/70"
                    />
                  ) : null}
                  <span
                    className={cn(
                      "size-5 rounded-full transition-transform duration-150 ease-out active:scale-90",
                      color === "#101014" && "ring-1 ring-foreground/20",
                    )}
                    style={{ backgroundColor: color }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="flex h-8 items-center gap-2 rounded-lg px-2 text-[12.5px] text-muted-foreground outline-none transition-colors hover:bg-[var(--dock-fill)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
          >
            <PhotoPlusIcon className="size-4" aria-hidden />
            {t("bots.form.uploadPhoto")}
          </button>
          {value.image ? (
            <button
              type="button"
              onClick={() => onChange({ ...value, image: null })}
              className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-muted-foreground outline-none transition-colors hover:bg-[var(--dock-fill)] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <XIcon className="size-3.5" aria-hidden />
              {t("bots.form.removePhoto")}
            </button>
          ) : null}
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (!file) return;
            try {
              onChange({ ...value, image: await compressAvatarImage(file), mascot: null });
            } catch {
              // An unreadable image leaves the picture as it was.
            }
          }}
        />
      </div>
    </LayoutGroup>
  );
}
