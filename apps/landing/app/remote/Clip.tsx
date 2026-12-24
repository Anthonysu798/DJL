"use client";

import { PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Hugeicon";
import { Phone } from "./Phone";

type Labels = { play: string; pause: string };

// Whether the visitor stopped the recordings. Reduced motion starts them stopped.
export function useStopped() {
  const [stopped, setStopped] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setStopped(true);
  }, []);
  return [stopped, setStopped] as const;
}

// A silent screen recording that plays only while it is on screen, `active` and not stopped.
export function Clip({
  src,
  label,
  stopped,
  onBlocked,
  active = true,
  eager = false,
}: {
  src: string;
  label: string;
  stopped: boolean;
  onBlocked: () => void;
  active?: boolean;
  eager?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const running = visible && active && !stopped;

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    // React leaves `muted` out of the server's HTML, and browsers only autoplay muted video.
    el.muted = true;
    const observer = new IntersectionObserver((entries) =>
      setVisible(entries[entries.length - 1].isIntersecting),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (!running) {
      el.pause();
      return;
    }
    // A browser that refuses to autoplay (low power mode) leaves the poster and a play button.
    el.play().catch((error: DOMException) => {
      if (error.name === "NotAllowedError") onBlocked();
    });
  }, [running, onBlocked]);

  return (
    <video
      ref={video}
      src={`${src}.mp4`}
      poster={`${src}.webp`}
      width={720}
      height={1566}
      muted
      loop
      playsInline
      preload={eager ? "auto" : "none"}
      aria-label={label}
    />
  );
}

export function ClipToggle({
  stopped,
  labels,
  onToggle,
}: {
  stopped: boolean;
  labels: Labels;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="rm-clip-toggle"
      aria-label={stopped ? labels.play : labels.pause}
      onClick={onToggle}
    >
      <Icon icon={stopped ? PlayIcon : PauseIcon} size={18} />
    </button>
  );
}

// The phone in the hero: one recording and its button.
export function ClipPhone({
  src,
  label,
  labels,
  className,
}: {
  src: string;
  label: string;
  labels: Labels;
  className?: string;
}) {
  const [stopped, setStopped] = useStopped();
  const onBlocked = useCallback(() => setStopped(true), [setStopped]);
  return (
    <Phone
      className={className}
      beside={
        <ClipToggle
          stopped={stopped}
          labels={labels}
          onToggle={() => setStopped((value) => !value)}
        />
      }
    >
      <Clip src={src} label={label} stopped={stopped} onBlocked={onBlocked} eager />
    </Phone>
  );
}
