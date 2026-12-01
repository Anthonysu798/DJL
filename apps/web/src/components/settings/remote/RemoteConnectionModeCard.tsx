// FILE: RemoteConnectionModeCard.tsx
// Purpose: Chooses how the phone reaches this computer: through the DJL relay, or straight over
//          Wi-Fi / Tailscale (LAN), and which of this computer's addresses the QR code uses.

import type {
  DesktopRemoteGatewayState,
  DesktopRemoteMode,
  DesktopRemoteNetworkInterface,
} from "@djl/contracts";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import {
  Select,
  SelectItem,
  SelectPopup,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { cn } from "~/lib/utils";
import { settingRowAnchorId } from "~/settingsNavigation";
import { RemoteTailscaleSetup } from "./RemoteTailscaleSetup";

const MODES: readonly DesktopRemoteMode[] = ["relay", "lan"];

function interfaceLabel(entry: DesktopRemoteNetworkInterface, tailscale: string): string {
  return entry.kind === "tailscale"
    ? `${entry.address} (${entry.name}) · ${tailscale}`
    : `${entry.address} (${entry.name})`;
}

export function RemoteConnectionModeCard(props: {
  state: DesktopRemoteGatewayState;
  disabled: boolean;
  onChange: (operation: () => Promise<DesktopRemoteGatewayState>) => void;
}) {
  const { t } = useTranslation("settings");
  const bridge = window.desktopBridge?.remote;
  const mode = props.state.mode ?? "relay";
  const [interfaces, setInterfaces] = useState<DesktopRemoteNetworkInterface[] | null>(null);
  const [scanning, setScanning] = useState(false);

  const scan = useCallback(() => {
    if (!bridge?.listNetworkInterfaces) return;
    setScanning(true);
    void bridge.listNetworkInterfaces().then(
      (next) => {
        setInterfaces(next);
        setScanning(false);
      },
      () => setScanning(false),
    );
  }, [bridge]);

  useEffect(() => {
    if (mode === "lan") scan();
  }, [mode, scan]);

  const { onChange } = props;
  // Tailscale just came up on this computer: point the QR code at the address that works anywhere.
  const switchToTailscale = useCallback(
    (address: string) => {
      scan();
      if (bridge?.setLanAddress) onChange(() => bridge.setLanAddress!(address));
    },
    [bridge, onChange, scan],
  );

  // An older desktop build has only the relay.
  if (!bridge?.setMode) return null;

  const selected = props.state.lanAddress ?? null;
  const selectedEntry = interfaces?.find((entry) => entry.address === selected) ?? null;
  const hasTailscale = interfaces?.some((entry) => entry.kind === "tailscale") ?? false;

  return (
    <section
      className="remote-mode"
      id={settingRowAnchorId("remote-connection-mode")}
      aria-labelledby="remote-mode-heading"
    >
      <div className="remote-reach-head">
        <h2 id="remote-mode-heading">{t("remote.mode.title")}</h2>
        <p>{t("remote.mode.description")}</p>
      </div>
      <div role="radiogroup" aria-labelledby="remote-mode-heading" className="remote-mode-options">
        {MODES.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={mode === option}
            disabled={props.disabled}
            className={cn("remote-mode-option", mode === option && "is-selected")}
            onClick={() => {
              if (mode !== option) props.onChange(() => bridge.setMode!(option));
            }}
          >
            <span className="remote-mode-radio" aria-hidden="true" />
            <span className="remote-mode-copy">
              <span className="remote-mode-label">{t(`remote.mode.${option}.label`)}</span>
              <span className="remote-mode-hint">{t(`remote.mode.${option}.hint`)}</span>
            </span>
          </button>
        ))}
      </div>

      {mode === "lan" ? (
        <div className="remote-lan">
          <h3>{t("remote.lan.addressLabel")}</h3>
          <div className="remote-lan-row">
            <Select<string>
              value={selected ?? ""}
              disabled={props.disabled || !interfaces?.length}
              onValueChange={(value) => {
                if (value && value !== selected && bridge.setLanAddress) {
                  props.onChange(() => bridge.setLanAddress!(value));
                }
              }}
            >
              <SelectTrigger
                size="sm"
                className="w-72 min-w-0"
                aria-label={t("remote.lan.addressLabel")}
              >
                <SelectValue>
                  {selectedEntry
                    ? interfaceLabel(selectedEntry, t("remote.lan.tailscale"))
                    : (selected ?? t("remote.lan.noAddress"))}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup>
                {(interfaces ?? []).map((entry) => (
                  <SelectItem key={entry.address} value={entry.address}>
                    {interfaceLabel(entry, t("remote.lan.tailscale"))}
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            <button
              type="button"
              className="remote-lan-rescan"
              aria-label={t("remote.lan.rescan")}
              title={t("remote.lan.rescan")}
              disabled={scanning}
              onClick={scan}
            >
              <svg
                viewBox="0 0 16 16"
                className={cn("size-4", scanning && "remote-refreshing")}
                aria-hidden="true"
              >
                <path
                  d="M3 6a5 5 0 1 1 0 5M3 2v4h4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
          <p>{t("remote.lan.addressHint")}</p>
          {interfaces && !hasTailscale ? (
            <RemoteTailscaleSetup onConnected={switchToTailscale} />
          ) : null}
          {selectedEntry?.kind === "lan" && hasTailscale ? (
            <p className="remote-lan-tip">{t("remote.lan.wifiOnly")}</p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
