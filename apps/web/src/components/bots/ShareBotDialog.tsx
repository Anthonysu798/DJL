// FILE: ShareBotDialog.tsx
// Purpose: Share a DJL Bot as one `.djlbot.md` file: what goes in, what never does, and Save
//          file / Copy. Refuses while the soul has something that looks like a key. Publish
//          (D18) copies and saves the file, then opens the community repository's new-file page;
//          nothing is posted until the person submits it on GitHub.
// Layer: UI component

import type { Bot } from "@djl/contracts";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { publishUrl } from "~/bots/botPublish";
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
import { openExternalLink } from "~/lib/linkChips";
import { ensureNativeApi } from "~/nativeApi";

export function ShareBotDialog(props: {
  readonly bot: Bot;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("shell");
  const { bot } = props;
  const [copied, setCopied] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState<{ fileName: string; copied: boolean } | null>(null);
  const exportQuery = useQuery({
    queryKey: ["bots", bot.id, "export"],
    queryFn: () => ensureNativeApi().bots.exportBot({ botId: bot.id }),
    enabled: props.open,
    staleTime: 0,
  });
  const result = exportQuery.data;
  const secret = result?.secretFindings[0] ?? null;
  const blocked = !result || secret !== null;

  // A fresh export, so the secret check covers the soul as it is now; a finding stops here.
  const publish = async () => {
    setPublishing(true);
    try {
      const fresh = await exportQuery.refetch();
      if (fresh.isError || !fresh.data || fresh.data.secretFindings.length > 0) return;
      const { text, fileName } = fresh.data;
      let copiedText = true;
      try {
        await navigator.clipboard.writeText(text);
      } catch {
        copiedText = false;
      }
      downloadBlob(new Blob([text], { type: "text/markdown" }), fileName);
      setPublished({ fileName, copied: copiedText });
    } finally {
      setPublishing(false);
    }
  };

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
          {published && !secret ? (
            <div
              role="status"
              className="flex flex-col items-start gap-3 rounded-[12px] border border-[color:var(--color-border-light)] px-3.5 py-3"
            >
              <p className="text-[13px] leading-relaxed text-muted-foreground">
                {published.copied ? t("bots.publish.explain") : t("bots.publish.explainSaved")}
              </p>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => openExternalLink(publishUrl(published.fileName))}
              >
                {t("bots.publish.open")}
              </Button>
            </div>
          ) : null}
        </DialogPanel>
        <DialogFooter>
          <Button
            variant="ghost"
            className="sm:mr-auto"
            disabled={blocked || publishing}
            onClick={publish}
          >
            {t("bots.publish.button")}
          </Button>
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
