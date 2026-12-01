// FILE: NewBotGroupDialog.tsx
// Purpose: Starts a group chat from 2–6 DJL Bots (spec D16): pick the bots, optionally name the
//          group and say what it is for, then open the new group in Multi agents.
// Layer: UI component

import {
  type Bot,
  type BotId,
  GROUP_BRIEF_MAX_LENGTH,
  GROUP_MEMBER_PROVIDERS,
} from "@djl/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Textarea } from "~/components/ui/textarea";
import { useBots } from "~/lib/botsReactQuery";
import { CheckIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { ensureNativeApi } from "~/nativeApi";

import { BotAvatarTile } from "./BotAvatarTile";

const MIN_BOTS = 2;
const MAX_BOTS = 6;
const NAME_MAX = 80;
const NAME_PARTS = 3;

const canJoinGroups = (bot: Bot) =>
  (GROUP_MEMBER_PROVIDERS as readonly string[]).includes(bot.modelSelection.provider);

/** "Scout, Echo, Atlas +2", cut to the longest name a group may have. */
function groupNameFrom(bots: readonly Bot[]): string {
  const names = bots.slice(0, NAME_PARTS).map((bot) => bot.name);
  const extra = bots.length - NAME_PARTS;
  const joined = extra > 0 ? `${names.join(", ")} +${extra}` : names.join(", ");
  return joined.slice(0, NAME_MAX).trim();
}

// Tiles arrive one after another once, when the dialog opens.
const enter = (index: number) => ({
  className:
    "animate-in fade-in slide-in-from-bottom-1 duration-300 ease-out [animation-fill-mode:backwards] motion-reduce:animate-none",
  style: { animationDelay: `${Math.min(index, 12) * 24}ms` },
});

export function NewBotGroupDialog(props: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("shell");
  const navigate = useNavigate();
  const ids = { name: useId(), brief: useId(), cantJoin: useId() };
  const bots = useBots();
  const [picked, setPicked] = useState<readonly BotId[]>([]);
  const [name, setName] = useState("");
  const [brief, setBrief] = useState("");
  const [creating, setCreating] = useState(false);
  // `creating` only changes on the next render; a second Enter or click before it is refused here.
  const creatingRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const selected = picked.flatMap((id) => bots.find((bot) => bot.id === id) ?? []);
  const full = selected.length >= MAX_BOTS;
  const placeholderName = groupNameFrom(selected);
  const canCreate = selected.length >= MIN_BOTS && !creating;

  const toggle = (botId: BotId) => {
    setError(null);
    setPicked((current) => {
      if (current.includes(botId)) return current.filter((id) => id !== botId);
      return current.length >= MAX_BOTS ? current : [...current, botId];
    });
  };

  const create = async () => {
    if (!canCreate || creatingRef.current) return;
    creatingRef.current = true;
    setCreating(true);
    setError(null);
    try {
      const trimmedBrief = brief.trim();
      const group = await ensureNativeApi().groups.create({
        name: name.trim() || placeholderName,
        members: selected.map((bot) => ({ botId: bot.id })),
        ...(trimmedBrief ? { brief: trimmedBrief } : {}),
      });
      props.onOpenChange(false);
      void navigate({ to: "/multi-agents", search: { group: group.id } });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "";
      setError(
        reason
          ? `${t("multiAgents.errors.createFailed")} ${reason}`
          : t("multiAgents.errors.createFailed"),
      );
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogPopup className="max-w-lg gap-0 overflow-hidden p-0">
        <DialogHeader className="gap-1 px-5 pt-5 pr-12 pb-3">
          <DialogTitle className="text-[15px] font-medium tracking-[-0.01em]">
            {t("bots.groups.newGroup")}
          </DialogTitle>
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            {t("bots.groups.body")}
          </p>
        </DialogHeader>
        <DialogPanel className="max-h-[min(66vh,600px)] px-5 pt-1 pb-4">
          {/* The group as it will look in the chat list: the picked bots, overlapped. */}
          <div
            data-testid="bot-group-preview"
            className="flex h-12 items-center gap-3 rounded-2xl bg-[var(--color-background-elevated-secondary)] px-3"
          >
            <span className="flex shrink-0 -space-x-2.5">
              {selected.length > 0
                ? selected.map((bot) => (
                    <BotAvatarTile
                      key={bot.id}
                      avatar={bot.avatar}
                      size="sm"
                      className="size-8 rounded-[9px] text-[16px] ring-[3px] ring-popover duration-200 ease-out animate-in zoom-in-75 fade-in motion-reduce:animate-none"
                    />
                  ))
                : [0, 1].map((slot) => (
                    <span
                      key={slot}
                      aria-hidden
                      className="size-8 rounded-[9px] border border-dashed border-foreground/20 bg-popover ring-[3px] ring-popover"
                    />
                  ))}
            </span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-foreground">
              {placeholderName}
            </span>
            {selected.length > 0 ? (
              <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums">
                {selected.length}/{MAX_BOTS}
              </span>
            ) : null}
          </div>

          <ul className="mt-3 grid grid-cols-3 gap-1.5">
            {bots.map((bot, index) => {
              const joinable = canJoinGroups(bot);
              const isPicked = picked.includes(bot.id);
              const disabled = !joinable || (full && !isPicked) || creating;
              return (
                <li key={bot.id} {...enter(index)}>
                  <label
                    className={cn(
                      "group/bot relative flex h-full flex-col items-center gap-1.5 rounded-2xl px-2 pt-3 pb-2.5 text-center transition-[background-color,opacity] duration-150 ease-out",
                      disabled
                        ? "opacity-45"
                        : "hover:bg-[var(--color-background-button-secondary-hover)]",
                      isPicked && "bg-[var(--color-background-button-secondary-hover)] opacity-100",
                    )}
                  >
                    {/* The native checkbox covers the tile, so the whole tile is the control. */}
                    <input
                      type="checkbox"
                      aria-label={bot.name}
                      aria-describedby={joinable ? undefined : `${ids.cantJoin}-${bot.id}`}
                      checked={isPicked}
                      disabled={disabled}
                      onChange={() => toggle(bot.id)}
                      className="peer absolute inset-0 z-10 cursor-pointer appearance-none rounded-2xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed"
                    />
                    <span className="relative">
                      <BotAvatarTile
                        avatar={bot.avatar}
                        size="md"
                        className={cn(
                          "size-11 rounded-[13px] text-[22px] transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
                          !disabled && "group-hover/bot:scale-[1.04]",
                          isPicked && "scale-[1.04]",
                        )}
                      />
                      <span
                        aria-hidden
                        className={cn(
                          "absolute -top-1 -right-1 flex size-[18px] items-center justify-center rounded-full ring-2 ring-popover transition-[background-color,transform,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
                          isPicked
                            ? "scale-100 bg-foreground opacity-100"
                            : "scale-75 border border-[color:var(--color-border)] bg-popover opacity-0 group-hover/bot:opacity-100",
                          disabled && !isPicked && "group-hover/bot:opacity-0",
                        )}
                      >
                        <CheckIcon
                          className={cn(
                            "size-2.5 text-background transition-opacity duration-150",
                            isPicked ? "opacity-100" : "opacity-0",
                          )}
                        />
                      </span>
                    </span>
                    <span
                      className={cn(
                        "w-full truncate text-[12.5px] leading-4",
                        isPicked ? "font-medium text-foreground" : "text-foreground/85",
                      )}
                    >
                      {bot.name}
                    </span>
                    {joinable ? null : (
                      <span
                        id={`${ids.cantJoin}-${bot.id}`}
                        className="line-clamp-2 text-[11px] leading-[14px] text-muted-foreground"
                      >
                        {t("bots.groups.cantJoin")}
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex flex-col gap-3 border-t border-[color:var(--color-border-light)] pt-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.name} className="text-[13px] font-medium">
                {t("bots.groups.name")}
              </label>
              <Input
                id={ids.name}
                value={name}
                maxLength={NAME_MAX}
                placeholder={placeholderName}
                onChange={(event) => setName(event.target.value)}
                onKeyDown={(event) => {
                  // An input method's Enter picks a word; it does not create the group.
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) void create();
                }}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={ids.brief} className="text-[13px] font-medium">
                {t("bots.groups.brief")}
              </label>
              <Textarea
                id={ids.brief}
                value={brief}
                rows={2}
                maxLength={GROUP_BRIEF_MAX_LENGTH}
                placeholder={t("bots.groups.briefPlaceholder")}
                onChange={(event) => setBrief(event.target.value)}
              />
            </div>
          </div>
          {error ? (
            <p role="alert" className="mt-3 text-xs text-destructive">
              {error}
            </p>
          ) : null}
        </DialogPanel>
        <DialogFooter className="items-center px-5 pb-5">
          <p className="mr-auto min-w-0 text-xs text-muted-foreground" aria-live="polite">
            {selected.length < MIN_BOTS
              ? t("bots.groups.pickTwo")
              : full
                ? t("bots.groups.limit")
                : null}
          </p>
          <Button
            size="sm"
            className="transition-transform duration-150 ease-out active:scale-[0.97]"
            disabled={!canCreate}
            onClick={() => void create()}
          >
            {creating ? t("multiAgents.setup.creating") : t("multiAgents.setup.create")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
