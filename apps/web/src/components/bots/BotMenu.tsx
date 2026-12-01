// FILE: BotMenu.tsx
// Purpose: The "…" menu for a DJL Bot, used on its settings page, the Bots page and the
//          sidebar: New chat, Pin, Hide, Settings, Share, Duplicate and Delete (asks first; the
//          folder stays).
// Layer: UI component

import type { Bot } from "@djl/contracts";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { duplicateDraft, normalizeBotDraft } from "~/bots/botLogic";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "~/components/ui/alert-dialog";
import { Button } from "~/components/ui/button";
import { toastManager } from "~/components/ui/toast";
import { Menu, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "~/components/ui/menu";
import { useOpenBotChat } from "~/hooks/useOpenBotChat";
import { useBotMutations } from "~/lib/botsReactQuery";
import { EllipsisIcon } from "~/lib/icons";
import { ensureNativeApi } from "~/nativeApi";

import { ShareBotDialog } from "./ShareBotDialog";

export function BotMenu(props: {
  readonly bot: Bot;
  /** Called after the bot is deleted, e.g. to leave its page. */
  readonly onDeleted?: () => void;
  readonly className?: string;
  /** Controlled open state, e.g. to open the menu from a right-click on a roster row. */
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}) {
  const { t } = useTranslation("shell");
  const { t: tCommon } = useTranslation("common");
  const { bot } = props;
  const navigate = useNavigate();
  const openBotChat = useOpenBotChat();
  const { create, update, remove } = useBotMutations();
  const [sharing, setSharing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const failed = () => toastManager.add({ type: "error", title: t("bots.saveFailed") });

  const duplicate = async () => {
    try {
      const home = await ensureNativeApi().bots.readHome({ botId: bot.id });
      const copy = await create(
        normalizeBotDraft(duplicateDraft(bot, home.soul, t("bots.copyName", { name: bot.name }))),
      );
      await navigate({ to: "/bots/$botId", params: { botId: copy.id } });
    } catch {
      failed();
    }
  };

  const toggle = async (patch: { pinned: boolean } | { hidden: boolean }) => {
    try {
      await update({ botId: bot.id, ...patch });
    } catch {
      failed();
    }
  };

  const confirmDelete = async () => {
    try {
      await remove(bot.id);
      setConfirmingDelete(false);
      props.onDeleted?.();
    } catch {
      failed();
    }
  };

  return (
    <>
      <Menu
        {...(props.open === undefined ? {} : { open: props.open })}
        {...(props.onOpenChange ? { onOpenChange: props.onOpenChange } : {})}
      >
        <MenuTrigger
          render={
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t("bots.moreFor", { name: bot.name })}
              className={props.className}
            />
          }
        >
          <EllipsisIcon />
        </MenuTrigger>
        <MenuPopup align="end">
          <MenuItem onClick={() => void openBotChat(bot, { fresh: true })}>
            {t("bots.newChat")}
          </MenuItem>
          <MenuItem onClick={() => void toggle({ pinned: !bot.pinned })}>
            {bot.pinned ? t("bots.menu.unpin") : t("bots.menu.pin")}
          </MenuItem>
          <MenuItem onClick={() => void toggle({ hidden: !bot.hidden })}>
            {bot.hidden ? t("bots.menu.show") : t("bots.menu.hide")}
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            onClick={() => void navigate({ to: "/bots/$botId", params: { botId: bot.id } })}
          >
            {t("bots.settings")}
          </MenuItem>
          <MenuItem onClick={() => setSharing(true)}>{t("bots.share")}</MenuItem>
          <MenuItem onClick={() => void duplicate()}>{t("bots.duplicate")}</MenuItem>
          <MenuSeparator />
          <MenuItem variant="destructive" onClick={() => setConfirmingDelete(true)}>
            {t("bots.delete")}
          </MenuItem>
        </MenuPopup>
      </Menu>
      {sharing ? <ShareBotDialog bot={bot} open onOpenChange={setSharing} /> : null}
      <AlertDialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("bots.settingsPage.deleteTitle", { name: bot.name })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("bots.settingsPage.deleteBody", { path: bot.homePath })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" size="sm" />}>
              {tCommon("actions.cancel")}
            </AlertDialogClose>
            <Button variant="destructive" size="sm" onClick={() => void confirmDelete()}>
              {t("bots.settingsPage.deleteConfirm")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </>
  );
}
