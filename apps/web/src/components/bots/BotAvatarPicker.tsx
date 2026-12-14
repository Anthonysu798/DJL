// FILE: BotAvatarPicker.tsx
// Purpose: Pick a DJL Buddy's picture: one of the DJL Buddies and its color, or an uploaded
//          photo that is compressed on this device (photos are never shared).
// Layer: UI component

import { BOT_BUDDIES, type BotAvatar } from "@djl/contracts";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { BUDDY_PALETTE, buddyDefaultColor, buddyName, resolveBuddyId } from "~/bots/buddies";
import { compressAvatarImage } from "~/components/profile/avatarImage";
import { Button } from "~/components/ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "~/components/ui/popover";
import { cn } from "~/lib/utils";

import { BotAvatarTile } from "./BotAvatarTile";
import { BuddyFigure } from "./BuddyFigure";

export function BotAvatarPicker(props: {
  readonly value: BotAvatar;
  readonly onChange: (next: BotAvatar) => void;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
  const fileInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const selectedBuddy = value.image ? null : resolveBuddyId(value.mascot);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={t("bots.form.picture")}
            className="rounded-[18px] transition-[transform,opacity] duration-150 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        }
      >
        <BotAvatarTile avatar={value} size="lg" />
      </PopoverTrigger>
      <PopoverPopup side="bottom" align="start" sideOffset={8}>
        <div className="flex w-[19rem] flex-col gap-4">
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted-foreground">{t("bots.form.mascots")}</p>
            <div className="grid max-h-[13.5rem] grid-cols-8 gap-1 overflow-y-auto pr-0.5">
              {BOT_BUDDIES.map((buddy) => {
                const selected = selectedBuddy === buddy;
                return (
                  <button
                    key={buddy}
                    type="button"
                    title={buddyName(buddy)}
                    aria-label={buddyName(buddy)}
                    aria-pressed={selected}
                    // Each buddy comes in its own color, as in the Buddy Lab; the swatches
                    // below recolor the chosen one.
                    onClick={() =>
                      onChange({
                        ...value,
                        mascot: buddy,
                        color: selected ? value.color : buddyDefaultColor(buddy),
                        image: null,
                      })
                    }
                    className={cn(
                      "flex size-8 items-center justify-center rounded-lg transition-colors duration-150 hover:bg-[var(--dock-fill)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                      selected && "bg-[var(--dock-fill)] ring-1 ring-foreground/25",
                    )}
                  >
                    <BuddyFigure
                      buddy={buddy}
                      color={selected ? value.color : buddyDefaultColor(buddy)}
                      className="w-[78%]"
                    />
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-xs font-medium text-muted-foreground">{t("bots.form.color")}</p>
            <div className="flex flex-wrap gap-1.5">
              {BUDDY_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={color}
                  aria-pressed={value.color.toUpperCase() === color}
                  onClick={() =>
                    onChange({
                      ...value,
                      color,
                      image: null,
                      // A color is for a buddy: picking one with an emoji picture shows a buddy.
                      mascot: value.mascot ?? BOT_BUDDIES[0],
                    })
                  }
                  className={cn(
                    "size-6 rounded-full ring-offset-2 ring-offset-popover transition-transform duration-150 active:scale-95",
                    color === "#101014" && "ring-1 ring-foreground/15",
                    value.color.toUpperCase() === color && "ring-2 ring-foreground/60",
                  )}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()}>
              {t("bots.form.uploadPhoto")}
            </Button>
            {value.image ? (
              <Button size="sm" variant="ghost" onClick={() => onChange({ ...value, image: null })}>
                {t("bots.form.removePhoto")}
              </Button>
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
      </PopoverPopup>
    </Popover>
  );
}
