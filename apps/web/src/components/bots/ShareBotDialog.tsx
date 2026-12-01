// FILE: ShareBotDialog.tsx
// Purpose: Share a DJL Bot as one `.djlbot.md` file: what goes in, what never does, and Save
//          file / Copy. Refuses while the soul has something that looks like a key.
// Layer: UI component

import type { Bot } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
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
import { downloadBlob } from "~/lib/browserDownload";
import { ensureNativeApi } from "~/nativeApi";

export function ShareBotDialog(props: {
  readonly bot: Bot;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("shell");
  const { bot } = props;
  const [copied, setCopied] = useState(false);
  const exportQuery = useQuery({
    queryKey: ["bots", bot.id, "export"],
    queryFn: () => ensureNativeApi().bots.exportBot({ botId: bot.id }),
    enabled: props.open,
    staleTime: 0,
  });
  const result = exportQuery.data;
  const secret = result?.secretFindings[0] ?? null;
  const blocked = !result || secret !== null;

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("bots.shareDialog.title", { name: bot.name })}</DialogTitle>
        </DialogHeader>
        <DialogPanel className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">{t("bots.shareDialog.included")}</span>
            <span className="text-[13px] text-muted-foreground">
              {t("bots.shareDialog.includedList")}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium">{t("bots.shareDialog.left")}</span>
            <span className="text-[13px] text-muted-foreground">
              {t("bots.shareDialog.leftList")}
            </span>
          </div>
          {secret || exportQuery.isError ? (
            <p
              role="alert"
              className="rounded-lg bg-destructive/10 px-3 py-2 text-[13px] text-destructive"
            >
              {exportQuery.isError
                ? t("bots.shareDialog.exportFailed")
                : secret?.field === "profile"
                  ? t("bots.shareDialog.secretFoundProfile")
                  : t("bots.shareDialog.secretFound", { line: secret?.line ?? 1 })}
            </p>
          ) : null}
        </DialogPanel>
        <DialogFooter>
          <Button
            variant="outline"
            disabled={blocked}
            onClick={async () => {
              if (!result) return;
              try {
                await navigator.clipboard.writeText(result.text);
                setCopied(true);
              } catch {
                // The clipboard refuses while the window is not focused; nothing to undo.
              }
            }}
          >
            {copied ? t("bots.shareDialog.copied") : t("bots.shareDialog.copy")}
          </Button>
          <Button
            disabled={blocked}
            onClick={() => {
              if (!result) return;
              downloadBlob(new Blob([result.text], { type: "text/markdown" }), result.fileName);
            }}
          >
            {t("bots.shareDialog.save")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
