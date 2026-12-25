"use client";

import { PauseIcon, PlayIcon } from "@hugeicons/core-free-icons";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../remote/Hugeicon";

export type ReelLabels = { play: string; pause: string };

// A silent screen recording of the real app with its own play and pause button. It plays only while
// it is on screen and `active`; reduced motion, or a browser that refuses autoplay, leaves the
// poster until the visitor presses play.
export function Reel({
  src,
  label,
  labels,
  width = 1600,
  height = 900,
  active = true,
  className = "",
}: {
  src: string;
  label: string;
  labels: ReelLabels;
  width?: number;
  height?: number;
  active?: boolean;
  className?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  const [stopped, setStopped] = useState(false);
  const running = visible && active && !stopped;

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    // React leaves `muted` out of the server's HTML, and browsers only autoplay muted video.
    el.muted = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setStopped(true);
    const observer = new IntersectionObserver(
      (entries) => setVisible(entries[entries.length - 1].isIntersecting),
      { threshold: 0.25 },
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
    el.play().catch((error: DOMException) => {
      if (error.name === "NotAllowedError") setStopped(true);
    });
  }, [running]);

  return (
    <div className={`fp-reel ${className}`}>
      <video
        ref={video}
        src={`${src}.mp4`}
        poster={`${src}.webp`}
        width={width}
        height={height}
        muted
        loop
        playsInline
        preload="none"
        aria-label={label}
      />
      <button
        type="button"
        aria-label={stopped ? labels.play : labels.pause}
        onClick={() => setStopped((value) => !value)}
      >
        <Icon icon={stopped ? PlayIcon : PauseIcon} size={16} />
      </button>
    </div>
  );
}
