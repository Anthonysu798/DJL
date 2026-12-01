// FILE: RemoteTailscaleSetup.tsx
// Purpose: Walks the user through Tailscale so LAN mode works away from home: install and sign in
//          on this computer, get the app on the phone, and DJL switches to the Tailscale address.

import type { DesktopTailscaleStatus } from "@djl/contracts";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "~/components/ui/button";
import { cn } from "~/lib/utils";

const POLL_INTERVAL_MS = 4_000;

export function RemoteTailscaleSetup(props: {
  /** Called once when this computer gets a Tailscale address. */
  onConnected: (address: string) => void;
}) {
  const { t } = useTranslation("settings");
  const bridge = window.desktopBridge?.remote;
  const onConnected = useRef(props.onConnected);
  useEffect(() => {
    onConnected.current = props.onConnected;
  });
  const [status, setStatus] = useState<DesktopTailscaleStatus | null>(null);
  const [opening, setOpening] = useState(false);

  // Installing and signing in happen in Tailscale's own windows, so keep checking until it is up.
  useEffect(() => {
    if (!bridge?.getTailscaleStatus) return;
    let active = true;
    const check = () => {
      void bridge.getTailscaleStatus?.().then(
        (next) => {
          if (!active) return;
          setStatus(next);
          if (next.address) {
            active = false;
            onConnected.current(next.address);
          }
        },
        () => undefined,
      );
    };
    check();
    const timer = window.setInterval(check, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [bridge]);

  if (!bridge?.getTailscaleStatus || !bridge.openTailscale) return null;

  const open = () => {
    setOpening(true);
    void bridge.openTailscale?.().then(
      (next) => {
        setStatus(next);
        setOpening(false);
      },
      () => setOpening(false),
    );
  };

  return (
    <div className="remote-tailscale" aria-labelledby="remote-tailscale-heading">
      <h3 id="remote-tailscale-heading">{t("remote.tailscale.title")}</h3>
      <p>{t("remote.tailscale.description")}</p>
      <ol className="remote-tailscale-steps">
        <li>
          <span className="remote-tailscale-step-number" aria-hidden="true">
            1
          </span>
          <div className="remote-tailscale-step-copy">
            <h4>{t("remote.tailscale.computerStep")}</h4>
            <p role="status" className="remote-status">
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  status?.installed ? "bg-amber-500" : "bg-muted-foreground/50",
                )}
              />
              {status?.installed
                ? t("remote.tailscale.computerInstalled")
                : t("remote.tailscale.computerMissing")}
            </p>
          </div>
          <Button size="sm" variant="outline" disabled={opening || !status} onClick={open}>
            {status?.installed ? t("remote.tailscale.open") : t("remote.tailscale.install")}
          </Button>
        </li>
        <li>
          <span className="remote-tailscale-step-number" aria-hidden="true">
            2
          </span>
          <div className="remote-tailscale-step-copy">
            <h4>{t("remote.tailscale.phoneStep")}</h4>
            <p>{t("remote.tailscale.phoneHint")}</p>
            <p>{t("remote.tailscale.phoneChina")}</p>
          </div>
        </li>
        <li>
          <span className="remote-tailscale-step-number" aria-hidden="true">
            3
          </span>
          <div className="remote-tailscale-step-copy">
            <h4>{t("remote.tailscale.autoStep")}</h4>
            <p>{t("remote.tailscale.autoHint")}</p>
            <p role="status" className="remote-status">
              <span className="remote-tailscale-waiting size-1.5 rounded-full bg-amber-500" />
              {t("remote.tailscale.waiting")}
            </p>
          </div>
        </li>
      </ol>
    </div>
  );
}
