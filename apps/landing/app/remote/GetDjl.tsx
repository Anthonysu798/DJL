"use client";

import {
  AppleIcon,
  CheckmarkCircle02Icon,
  LaptopPhoneSyncIcon,
  WindowsNewIcon,
} from "@hugeicons/core-free-icons";
import { useRef, useState, useSyncExternalStore } from "react";
import { useDownloadTarget } from "../useDownloadTarget";
import { Icon } from "./Hugeicon";

export type GetLabels = { mac: string; windows: string; send: string; sent: string };

const never = () => () => {};

// iPads report a Mac with a touch screen.
export function useOnPhone() {
  return useSyncExternalStore(
    never,
    () =>
      /iPhone|iPod|iPad|Android/.test(navigator.userAgent) ||
      (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1),
    () => false,
  );
}

// The main action. DJL installs on a computer, so a computer gets its installer, and a phone gets a
// way to send this page to the computer: the share sheet, or the link on the clipboard.
export function GetDjl({ labels, tone = "ink" }: { labels: GetLabels; tone?: "ink" | "white" }) {
  const target = useDownloadTarget(labels);
  const onPhone = useOnPhone();
  const [sent, setSent] = useState(false);
  const timer = useRef(0);

  if (!onPhone) {
    return (
      <a className={`rm-btn rm-btn--${tone}`} href={target.href}>
        <Icon icon={target.platform === "windows" ? WindowsNewIcon : AppleIcon} />
        {target.label}
      </a>
    );
  }

  const send = async () => {
    const link = { title: document.title, url: window.location.href.split("#")[0] };
    try {
      if (navigator.share) {
        await navigator.share(link);
        return;
      }
      await navigator.clipboard.writeText(link.url);
      setSent(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setSent(false), 2600);
    } catch {
      // The visitor closed the share sheet, or the browser refused the clipboard: nothing was sent.
    }
  };

  return (
    <button type="button" className={`rm-btn rm-btn--${tone}`} onClick={send}>
      <Icon icon={sent ? CheckmarkCircle02Icon : LaptopPhoneSyncIcon} />
      <span aria-live="polite">{sent ? labels.sent : labels.send}</span>
    </button>
  );
}
