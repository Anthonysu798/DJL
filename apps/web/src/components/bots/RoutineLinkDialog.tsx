// FILE: RoutineLinkDialog.tsx
// Purpose: "Run from a link" for one routine (spec D14): a warning the person confirms before a
//          secret link is made, the link shown once with Copy, and Turn off / Make a new link.
// Layer: UI component
// Depends on: automation.webhook.status / enable / disable.

import type { AutomationDefinition } from "@djl/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { routineLinkStatusKey, routineLinkUrl } from "~/bots/routineLink";
import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { isElectron } from "~/env";
import { useCopyToClipboard } from "~/hooks/useCopyToClipboard";
import { ensureNativeApi } from "~/nativeApi";

const LABEL_CLASS_NAME =
  "font-system-ui text-[length:var(--app-font-size-ui-sm,11px)] font-medium text-muted-foreground";
const HINT_CLASS_NAME = "text-[12px] leading-[17px] text-muted-foreground";

/** Mounted only while open: a link shown here is gone once the dialog closes. */
function RoutineLinkPanel(props: {
  readonly routine: AutomationDefinition;
  readonly onDone: () => void;
}) {
  const { t } = useTranslation("shell");
  const { t: tCommon } = useTranslation("common");
  const { routine } = props;
  const queryClient = useQueryClient();
  const statusKey = routineLinkStatusKey(routine.id);
  const status = useQuery({
    queryKey: statusKey,
    queryFn: () => ensureNativeApi().automation.webhookStatus({ id: routine.id }),
    gcTime: 0,
  });
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { copyToClipboard, isCopied } = useCopyToClipboard();
  const enabled = status.data?.enabled ?? false;

  const turnOn = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const result = await ensureNativeApi().automation.webhookEnable({
        id: routine.id,
        acknowledgeOutsideInput: true,
      });
      setLink(routineLinkUrl(result.url));
      queryClient.setQueryData(statusKey, { enabled: true });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await ensureNativeApi().automation.webhookDisable({ id: routine.id });
      setLink(null);
      queryClient.setQueryData(statusKey, { enabled: false });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <DialogHeader className="gap-1 px-5 pt-5 pr-12 pb-3">
        <DialogTitle className="text-[15px] font-medium tracking-[-0.01em]">
          {t("bots.routines.link.title")}
        </DialogTitle>
        <DialogDescription className="text-[13px] leading-[18px]">
          {t("bots.routines.link.body")}
        </DialogDescription>
      </DialogHeader>
      <DialogPanel className="flex flex-col gap-4 px-5 pt-1 pb-4">
        {link ? (
          <div className="flex flex-col gap-2">
            <div className="flex items-end gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-2">
                <span className={LABEL_CLASS_NAME}>{t("bots.routines.link.urlLabel")}</span>
                <Input
                  readOnly
                  value={link}
                  onFocus={(event) => event.currentTarget.select()}
                  className="rounded-[10px] font-mono"
                />
              </label>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => copyToClipboard(link, undefined)}
              >
                {isCopied ? t("bots.routines.link.copied") : tCommon("actions.copy")}
              </Button>
            </div>
            <p className={HINT_CLASS_NAME}>{t("bots.routines.link.onceHint")}</p>
          </div>
        ) : enabled ? (
          <p className={HINT_CLASS_NAME}>{t("bots.routines.link.onHint")}</p>
        ) : null}
        {status.isSuccess && !link ? (
          // Shown before a link is made: turning it on with this on screen is the confirmation.
          <p
            role="note"
            className="flex flex-col gap-0.5 rounded-[10px] border border-[color:var(--color-border-light)] px-3 py-2 text-[12px] leading-[17px]"
          >
            <span className="font-medium text-foreground">{t("bots.routines.link.warning")}</span>
            {routine.runtimeMode === "full-access" ? (
              <span className="text-muted-foreground">{t("bots.routines.link.fullAccess")}</span>
            ) : null}
          </p>
        ) : null}
        <p className={HINT_CLASS_NAME}>{t("bots.routines.link.stripeHint")}</p>
        {isElectron ? <p className={HINT_CLASS_NAME}>{t("bots.routines.link.localOnly")}</p> : null}
      </DialogPanel>
      <DialogFooter className="px-5 pb-5">
        {failed || status.isError ? (
          <p role="alert" className="mr-auto self-center text-[13px] text-destructive">
            {t("bots.routines.link.failed")}
          </p>
        ) : null}
        {status.isSuccess && (enabled || link) ? (
          <>
            <Button variant="ghost" disabled={busy} onClick={() => void turnOff()}>
              {t("bots.routines.link.turnOff")}
            </Button>
            {link ? (
              <Button onClick={props.onDone}>{t("bots.routines.link.done")}</Button>
            ) : (
              <Button variant="outline" disabled={busy} onClick={() => void turnOn()}>
                {t("bots.routines.link.makeNew")}
              </Button>
            )}
          </>
        ) : status.isSuccess ? (
          <>
            <Button variant="ghost" onClick={props.onDone}>
              {tCommon("actions.cancel")}
            </Button>
            <Button disabled={busy} onClick={() => void turnOn()}>
              {t("bots.routines.link.turnOn")}
            </Button>
          </>
        ) : null}
      </DialogFooter>
    </>
  );
}

export function RoutineLinkDialog(props: {
  readonly routine: AutomationDefinition | null;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={props.routine !== null} onOpenChange={props.onOpenChange}>
      <DialogPopup className="max-w-lg gap-0 overflow-hidden p-0">
        {props.routine ? (
          <RoutineLinkPanel routine={props.routine} onDone={() => props.onOpenChange(false)} />
        ) : null}
      </DialogPopup>
    </Dialog>
  );
}
