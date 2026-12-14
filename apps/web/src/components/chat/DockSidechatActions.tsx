// FILE: DockSidechatActions.tsx
// Purpose: The floating "…" pill at the top right of a side chat in the right dock, as in
//          Codex: Rename, Pin to sidebar, Archive chat, Permanently delete.
// Layer: Chat right-dock UI
// Exports: DockSidechatActions

import type { ThreadId } from "@djl/contracts";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { showConfirmDialogFallback } from "~/confirmDialogFallback";
import { reconcileDeletedThreadFromClient } from "~/lib/deletedThreadClientReconciliation";
import { ArchiveIcon, EllipsisIcon, PencilIcon, PinIcon, Trash2 } from "~/lib/icons";
import { archiveThreadFromClient } from "~/lib/threadArchive";
import { dispatchThreadRename } from "~/lib/threadRename";
import { newCommandId } from "~/lib/utils";
import { readNativeApi } from "~/nativeApi";
import { usePinnedThreadsStore } from "~/pinnedThreadsStore";
import { useStore } from "~/store";
import { getThreadFromState } from "~/threadDerivation";
import { RenameThreadDialog } from "../RenameThreadDialog";
import { toastManager } from "../ui/toast";
import { Menu, MenuItem, MenuSeparator, MenuTrigger } from "../ui/menu";
import { ComposerPickerMenuPopup } from "./ComposerPickerMenuPopup";

export function DockSidechatActions(props: {
  threadId: ThreadId;
  title: string;
  isPinned: boolean;
  /** Archive and delete take the side chat away, so its tab closes. */
  onClosePane: () => void;
}) {
  const { t } = useTranslation("chat");
  const { t: tShell } = useTranslation("shell");
  const [renameOpen, setRenameOpen] = useState(false);
  const pinLocally = usePinnedThreadsStore((store) => store.pinThread);
  const unpinLocally = usePinnedThreadsStore((store) => store.unpinThread);

  const report = (title: string) => (error: unknown) => {
    toastManager.add({
      type: "error",
      title,
      description: error instanceof Error ? error.message : t("errors.generic"),
    });
  };

  const togglePinned = async () => {
    const api = readNativeApi();
    if (!api) return;
    const isPinned = !props.isPinned;
    if (isPinned) pinLocally(props.threadId);
    else unpinLocally(props.threadId);
    await api.orchestration
      .dispatchCommand({
        type: "thread.meta.update",
        commandId: newCommandId(),
        threadId: props.threadId,
        isPinned,
      })
      .catch((error: unknown) => {
        if (isPinned) unpinLocally(props.threadId);
        else pinLocally(props.threadId);
        report(t("panels.sidechatMenu.failed"))(error);
      });
  };

  const archive = async () => {
    const api = readNativeApi();
    if (!api) return;
    await archiveThreadFromClient(api.orchestration, props.threadId)
      .then(props.onClosePane)
      .catch(report(t("panels.sidechatMenu.failed")));
  };

  const remove = async () => {
    const api = readNativeApi();
    if (!api) return;
    const message = tShell("sidebar.confirm.deleteThread", { title: props.title });
    const confirmed = await (api.dialogs?.confirm
      ? api.dialogs.confirm(message)
      : showConfirmDialogFallback(message));
    if (!confirmed) return;
    try {
      const session = getThreadFromState(useStore.getState(), props.threadId)?.session;
      if (session && session.status !== "closed") {
        await api.orchestration
          .dispatchCommand({
            type: "thread.session.stop",
            commandId: newCommandId(),
            threadId: props.threadId,
            createdAt: new Date().toISOString(),
          })
          .catch(() => undefined);
      }
      await api.orchestration.dispatchCommand({
        type: "thread.delete",
        commandId: newCommandId(),
        threadId: props.threadId,
      });
      void reconcileDeletedThreadFromClient({
        threadId: props.threadId,
        removeDeletedThreadFromClientState: useStore.getState().removeDeletedThreadFromClientState,
      });
      unpinLocally(props.threadId);
      props.onClosePane();
    } catch (error) {
      report(t("panels.sidechatMenu.failed"))(error);
    }
  };

  return (
    <>
      <div className="pointer-events-auto absolute top-3 right-3 z-10 rounded-full border border-[var(--app-surface-divider)] bg-background p-0.5 shadow-[0_6px_18px_-12px_rgb(17_17_20/0.3)]">
        <Menu modal={false}>
          <MenuTrigger
            aria-label={t("panels.sidechatMenu.label")}
            title={t("panels.sidechatMenu.label")}
            className="grid size-8 place-items-center rounded-full text-foreground outline-none transition-colors hover:bg-[var(--dock-fill)] focus-visible:ring-2 focus-visible:ring-ring/60 data-[popup-open]:bg-[var(--dock-fill)]"
          >
            <EllipsisIcon className="size-4" />
          </MenuTrigger>
          <ComposerPickerMenuPopup align="end" side="bottom" className="w-52 min-w-52">
            <MenuItem onClick={() => setRenameOpen(true)}>
              <PencilIcon className="size-3.5 shrink-0" />
              {t("panels.sidechatMenu.rename")}
            </MenuItem>
            <MenuItem onClick={() => void togglePinned()}>
              <PinIcon className="size-3.5 shrink-0" />
              {props.isPinned ? t("panels.sidechatMenu.unpin") : t("panels.sidechatMenu.pin")}
            </MenuItem>
            <MenuSeparator />
            <MenuItem onClick={() => void archive()}>
              <ArchiveIcon className="size-3.5 shrink-0" />
              {t("panels.sidechatMenu.archive")}
            </MenuItem>
            <MenuItem variant="destructive" onClick={() => void remove()}>
              <Trash2 className="size-3.5 shrink-0" />
              {t("panels.sidechatMenu.delete")}
            </MenuItem>
          </ComposerPickerMenuPopup>
        </Menu>
      </div>
      <RenameThreadDialog
        open={renameOpen}
        currentTitle={props.title}
        onOpenChange={setRenameOpen}
        onSave={async (newTitle) => {
          await dispatchThreadRename({
            threadId: props.threadId,
            newTitle,
            unchangedTitles: [props.title],
          }).catch((error: unknown) => {
            report(t("errors.renameThreadFailed"))(error);
            throw error;
          });
        }}
      />
    </>
  );
}
