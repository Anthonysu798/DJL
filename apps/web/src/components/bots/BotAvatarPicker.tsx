// FILE: BotAvatarPicker.tsx
// Purpose: Pick a DJL Bot's picture: an emoji, a tile color, or an uploaded photo that is
//          compressed on this device (photos are never shared).
// Layer: UI component

import type { BotAvatar } from "@djl/contracts";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { BOT_AVATAR_COLORS, BOT_AVATAR_EMOJIS } from "~/bots/botAvatar";
import { compressAvatarImage } from "~/components/profile/avatarImage";
import { Button } from "~/components/ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "~/components/ui/popover";
import { cn } from "~/lib/utils";

import { BotAvatarTile } from "./BotAvatarTile";

export function BotAvatarPicker(props: {
  readonly value: BotAvatar;
  readonly onChange: (next: BotAvatar) => void;
}) {
  const { t } = useTranslation("shell");
  const { value, onChange } = props;
  const fileInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={t("bots.form.picture")}
            className="rounded-[18px] transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
          />
        }
      >
        <BotAvatarTile avatar={value} size="lg" />
      </PopoverTrigger>
      <PopoverPopup side="bottom" align="start" sideOffset={8}>
        <div className="flex w-64 flex-col gap-3">
          <div className="grid grid-cols-8 gap-1">
            {BOT_AVATAR_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                aria-label={emoji}
                aria-pressed={!value.image && value.emoji === emoji}
                onClick={() => onChange({ ...value, emoji, image: null })}
                className={cn(
                  "flex size-7 items-center justify-center rounded-md text-[16px] hover:bg-accent",
                  !value.image && value.emoji === emoji && "bg-accent",
                )}
              >
                {emoji}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {BOT_AVATAR_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={color}
                aria-pressed={value.color === color}
                onClick={() => onChange({ ...value, color, image: null })}
                className={cn(
                  "size-6 rounded-full ring-offset-2 ring-offset-popover",
                  value.color === color && "ring-2 ring-foreground/60",
                )}
                style={{ backgroundColor: color }}
              />
            ))}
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
                onChange({ ...value, image: await compressAvatarImage(file) });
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
